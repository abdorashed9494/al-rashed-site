'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const { db, getSettings, setSetting, ROOT, UPLOAD_DIR, DEFAULT_SETTINGS } = require('./lib/db');
const { hashPassword, verifyPassword, safeEqual, randomToken } = require('./lib/auth');
const { parseMultipart } = require('./lib/multipart');
const site = require('./views/site');
const adminViews = require('./views/admin');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(ROOT, 'public');
const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');
const SESSION_HOURS = 12;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const IP_SALT = process.env.IP_SALT || 'al-rashed-site';

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

const gzipCache = new Map();
const rateBuckets = new Map();

/* ---------------------------------- utils --------------------------------- */

const nowIso = () => new Date().toISOString();
const unixNow = () => Math.floor(Date.now() / 1000);

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const raw = forwarded || req.socket.remoteAddress || '';
  return raw.replace(/^::ffff:/, '');
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`${IP_SALT}|${ip}`).digest('hex').slice(0, 32);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (!key) continue;
    out[key] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

function readBody(req, limit = 1024 * 1024) {
  if (req._rawBody) return Promise.resolve(req._rawBody);
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('payload_too_large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      req._rawBody = Buffer.concat(chunks);
      resolve(req._rawBody);
    });
    req.on('error', reject);
  });
}

function parseForm(buffer) {
  const out = {};
  const params = new URLSearchParams(buffer.toString('utf8'));
  for (const [key, value] of params) out[key] = value;
  return out;
}

function rateLimit(key, max, windowSeconds) {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || [];
  const fresh = bucket.filter((ts) => now - ts < windowSeconds * 1000);
  if (fresh.length >= max) {
    rateBuckets.set(key, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(key, fresh);
  return true;
}

function gzip(buffer) {
  return zlib.gzipSync(buffer, { level: 6 });
}

function wantsGzip(req) {
  return /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
}

function send(req, res, status, body, headers = {}) {
  const isBuffer = Buffer.isBuffer(body);
  let payload = isBuffer ? body : Buffer.from(String(body), 'utf8');
  const type = headers['Content-Type'] || 'text/html; charset=utf-8';
  const head = { ...headers, 'Content-Type': type };

  if (!isBuffer || /^(text\/|application\/(json|xml|manifest))/.test(type)) {
    if (wantsGzip(req) && payload.length > 512) {
      payload = gzip(payload);
      head['Content-Encoding'] = 'gzip';
      head.Vary = 'Accept-Encoding';
    }
  }

  head['Content-Length'] = payload.length;
  res.writeHead(status, head);
  if (req.method === 'HEAD') res.end();
  else res.end(payload);
}

function sendHtml(req, res, status, html, headers = {}) {
  send(req, res, status, html, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers
  });
}

function redirect(res, location, headers = {}) {
  res.writeHead(303, { Location: location, 'Cache-Control': 'no-store', ...headers });
  res.end();
}

function notFound(req, res, nonce) {
  const data = pageData();
  sendHtml(req, res, 404, site.notFound({ ...data, nonce, path: req.url }));
}

/* ---------------------------------- static -------------------------------- */

function serveStatic(req, res, urlPath, baseDir) {
  const relative = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (!relative || relative.includes('..') || relative.includes('\0')) return false;
  const filePath = path.join(baseDir, relative);
  if (!filePath.startsWith(baseDir)) return false;

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;

  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const cacheControl = baseDir === UPLOAD_DIR ? 'public, max-age=604800' : 'public, max-age=3600';

  const headers = { ETag: etag, 'Cache-Control': cacheControl, 'Last-Modified': stat.mtime.toUTCString() };

  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers);
    res.end();
    return true;
  }

  const compressible = /^(text\/|image\/svg|application\/(json|manifest))/.test(type);
  if (compressible && wantsGzip(req) && stat.size > 1024) {
    const cacheKey = `${filePath}:${etag}`;
    let payload = gzipCache.get(cacheKey);
    if (!payload) {
      payload = gzip(fs.readFileSync(filePath));
      if (gzipCache.size > 80) gzipCache.clear();
      gzipCache.set(cacheKey, payload);
    }
    res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    if (req.method === 'HEAD') res.end();
    else res.end(payload);
    return true;
  }

  res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': stat.size });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

/* --------------------------------- sessions ------------------------------- */

function getSession(req) {
  const sid = parseCookies(req.headers.cookie).sid;
  if (!sid) return null;
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sid);
  if (!row || row.expires_at < unixNow()) {
    if (row) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
    return null;
  }
  return row;
}

function createSession(res, req, userId) {
  const id = randomToken(32);
  const csrf = randomToken(24);
  db.prepare('INSERT INTO sessions (id, user_id, csrf, created_at, expires_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    userId,
    csrf,
    unixNow(),
    unixNow() + SESSION_HOURS * 3600,
    hashIp(clientIp(req))
  );
  const secure = req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `sid=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_HOURS * 3600}${secure}`
  );
  return { id, csrf };
}

function destroySession(req, res) {
  const sid = parseCookies(req.headers.cookie).sid;
  if (sid) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function csrfValid(session, token) {
  return Boolean(session && token) && safeEqual(session.csrf, token);
}

/* --------------------------------- data ----------------------------------- */

function pageData() {
  const settings = getSettings();
  return {
    settings,
    services: db.prepare('SELECT * FROM services WHERE visible = 1 ORDER BY sort, id').all(),
    features: db.prepare('SELECT * FROM features WHERE visible = 1 ORDER BY sort, id').all(),
    steps: db.prepare('SELECT * FROM steps WHERE visible = 1 ORDER BY sort, id').all(),
    projects: db.prepare('SELECT * FROM projects WHERE published = 1 ORDER BY sort, id').all(),
    testimonials: db.prepare('SELECT * FROM testimonials WHERE published = 1 ORDER BY id DESC').all()
  };
}

function parseGallery(value) {
  try {
    const list = JSON.parse(value || '[]');
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function slugify(value) {
  const base = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return base || `project-${Date.now().toString(36)}`;
}

function uniqueSlug(candidate, excludeId = 0) {
  let slug = candidate;
  let i = 2;
  while (db.prepare('SELECT id FROM projects WHERE slug = ? AND id != ?').get(slug, excludeId)) {
    slug = `${candidate}-${i++}`;
  }
  return slug;
}

function baseUrl(req) {
  if (SITE_URL) return SITE_URL;
  const proto = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  return `${proto}://${req.headers.host || `localhost:${PORT}`}`;
}

/* ---------------------------------- main ---------------------------------- */

async function handle(req, res) {
  const nonce = crypto.randomBytes(16).toString('base64');
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname.replace(/\/{2,}/g, '/');
  const method = req.method || 'GET';
  const https = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket.encrypted);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src https://www.google.com https://maps.google.com",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'"
  ];
  if (https) {
    csp.push('upgrade-insecure-requests');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader('Content-Security-Policy', csp.join('; '));

  // ---- static ----
  if (pathname.startsWith('/uploads/')) {
    if (serveStatic(req, res, pathname.slice('/uploads/'.length), UPLOAD_DIR)) return;
    return notFound(req, res, nonce);
  }
  for (const dir of ['css', 'js', 'fonts', 'img']) {
    if (pathname.startsWith(`/${dir}/`)) {
      if (serveStatic(req, res, pathname.slice(dir.length + 2), path.join(PUBLIC_DIR, dir))) return;
      return notFound(req, res, nonce);
    }
  }
  if (pathname === '/favicon.ico') {
    if (serveStatic(req, res, 'favicon-64.png', path.join(PUBLIC_DIR, 'img'))) return;
    res.writeHead(204);
    return res.end();
  }

  // ---- meta ----
  if (pathname === '/robots.txt') {
    const base = baseUrl(req);
    return send(req, res, 200, `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${base}/sitemap.xml\n`, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    });
  }
  if (pathname === '/sitemap.xml') {
    const base = baseUrl(req);
    const projects = db.prepare('SELECT slug, updated_at FROM projects WHERE published = 1 ORDER BY sort, id').all();
    const urls = ['/', '/about', '/services', '/projects', '/contact']
      .map((p) => `<url><loc>${base}${p}</loc><changefreq>monthly</changefreq></url>`)
      .concat(
        projects.map(
          (p) =>
            `<url><loc>${base}/projects/${p.slug}</loc><lastmod>${String(p.updated_at).slice(0, 10)}</lastmod></url>`
        )
      );
    return send(
      req,
      res,
      200,
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
      { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' }
    );
  }
  if (pathname === '/health') {
    return send(req, res, 200, JSON.stringify({ ok: true, time: nowIso() }), {
      'Content-Type': 'application/json; charset=utf-8'
    });
  }

  // ---- virtual office (single-file app, served as-is) ----
  if (pathname === '/virtual-office' || pathname === '/virtual-office/') {
    let officeHtml;
    try {
      officeHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'virtual-office.html'));
    } catch {
      return notFound(req, res, nonce);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'none'",
        "script-src 'unsafe-inline'",
        "style-src 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "form-action 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'"
      ].join('; ')
    );
    res.statusCode = 200;
    if (method === 'HEAD') return res.end();
    return res.end(officeHtml);
  }

  // ---- public pages ----
  const data = pageData();
  const base = baseUrl(req);
  const common = { ...data, nonce, base };

  if (method === 'GET' || method === 'HEAD') {
    if (pathname === '/') return sendHtml(req, res, 200, site.home(common));
    if (pathname === '/about') return sendHtml(req, res, 200, site.about(common));
    if (pathname === '/services') return sendHtml(req, res, 200, site.services(common));
    if (pathname === '/projects') return sendHtml(req, res, 200, site.projectsPage(common));
    if (pathname === '/contact') {
      return sendHtml(
        req,
        res,
        200,
        site.contactPage({
          ...common,
          sent: url.searchParams.get('sent') === '1',
          values: { name: '', phone: '', service: '', message: '' },
          error: url.searchParams.get('error') || ''
        })
      );
    }
    if (pathname.startsWith('/projects/')) {
      const slug = decodeURIComponent(pathname.slice('/projects/'.length));
      const project = db.prepare('SELECT * FROM projects WHERE slug = ? AND published = 1').get(slug);
      if (project) {
        const others = db
          .prepare('SELECT * FROM projects WHERE published = 1 AND id != ? ORDER BY sort, id LIMIT 3')
          .all(project.id);
        return sendHtml(req, res, 200, site.projectPage({ ...common, project, gallery: parseGallery(project.gallery), others }));
      }
      return notFound(req, res, nonce);
    }
  }

  if (method === 'POST' && pathname === '/contact') {
    const ip = clientIp(req);
    if (!rateLimit(`contact:${ip}`, 6, 15 * 60)) {
      return sendHtml(
        req,
        res,
        429,
        site.contactPage({ ...common, sent: false, values: { name: '', phone: '', service: '', message: '' }, error: 'too_many' })
      );
    }
    const form = parseForm(await readBody(req, 64 * 1024));
    const name = String(form.name || '').trim().slice(0, 80);
    const phone = String(form.phone || '').trim().slice(0, 24);
    const service = String(form.service || '').trim().slice(0, 80);
    const message = String(form.message || '').trim().slice(0, 2000);
    const honey = String(form.website || '').trim();

    if (honey) return redirect(res, '/contact?sent=1');

    const phoneOk = /^[+()\-\s\d]{7,24}$/.test(phone) && phone.replace(/\D/g, '').length >= 7;
    if (name.length < 2 || !phoneOk) {
      return sendHtml(
        req,
        res,
        400,
        site.contactPage({ ...common, sent: false, values: { name, phone, service, message }, error: 'invalid' })
      );
    }

    db.prepare(
      'INSERT INTO requests (name, phone, service, message, status, ip_hash, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(name, phone, service, message, 'new', hashIp(ip), String(req.headers['user-agent'] || '').slice(0, 200), nowIso());

    return redirect(res, '/contact?sent=1');
  }

  // ---- admin ----
  if (pathname.startsWith('/admin')) return handleAdmin(req, res, { pathname, method, url, nonce, https });

  return notFound(req, res, nonce);
}

/* ---------------------------------- admin --------------------------------- */

function adminFlash(url) {
  const ok = url.searchParams.get('ok');
  const err = url.searchParams.get('err');
  return { ok: ok || '', err: err || '' };
}

async function handleAdmin(req, res, ctx) {
  const { pathname, method, url, nonce } = ctx;
  const settings = getSettings();
  const session = getSession(req);
  const user = session ? db.prepare('SELECT id, username FROM users WHERE id = ?').get(session.user_id) : null;

  if (pathname === '/admin/login' && method === 'GET') {
    if (user) return redirect(res, '/admin');
    const fresh = createSession(res, req, 0); // pre-auth session, holds the CSRF token only
    return sendHtml(req, res, 200, adminViews.login({ settings, csrf: fresh.csrf, error: url.searchParams.get('err') || '' }));
  }

  if (pathname === '/admin/login' && method === 'POST') {
    const ip = clientIp(req);
    const form = parseForm(await readBody(req, 32 * 1024));
    if (!rateLimit(`login:${ip}`, 8, 15 * 60)) return redirect(res, '/admin/login?err=locked');
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(String(form.username || '').trim());
    const ok = row && verifyPassword(String(form.password || ''), row.pass_hash);
    if (!ok) return redirect(res, '/admin/login?err=invalid');
    if (session) db.prepare('DELETE FROM sessions WHERE id = ?').run(session.id);
    createSession(res, req, row.id);
    return redirect(res, '/admin');
  }

  if (!user) return redirect(res, '/admin/login');

  if (method === 'POST' && !csrfValid(session, String((await peekCsrf(req)) || ''))) {
    return redirect(res, '/admin?err=csrf');
  }

  if (pathname === '/admin/logout' && method === 'POST') {
    destroySession(req, res);
    return redirect(res, '/admin/login');
  }

  if (method === 'GET' && pathname === '/admin') {
    const counts = {
      newRequests: db.prepare("SELECT COUNT(*) AS n FROM requests WHERE status = 'new'").get().n,
      requests: db.prepare('SELECT COUNT(*) AS n FROM requests').get().n,
      projects: db.prepare('SELECT COUNT(*) AS n FROM projects').get().n,
      testimonials: db.prepare('SELECT COUNT(*) AS n FROM testimonials').get().n
    };
    const latest = db.prepare('SELECT * FROM requests ORDER BY id DESC LIMIT 5').all();
    return sendHtml(
      req,
      res,
      200,
      adminViews.dashboard({ settings, csrf: session.csrf, user, counts, latest, flash: adminFlash(url) })
    );
  }

  if (pathname === '/admin/requests' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM requests ORDER BY id DESC LIMIT 300').all();
    return sendHtml(req, res, 200, adminViews.requestsPage({ settings, csrf: session.csrf, user, rows, flash: adminFlash(url) }));
  }

  if (method === 'POST' && /^\/admin\/requests\/\d+\/(status|delete)$/.test(pathname)) {
    const [, , , id, action] = pathname.split('/');
    const requestId = Number(id);
    const form = parseForm(await readBody(req, 16 * 1024));
    if (action === 'delete') db.prepare('DELETE FROM requests WHERE id = ?').run(requestId);
    else {
      const status = ['new', 'contacted', 'done'].includes(form.status) ? form.status : 'new';
      db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(status, requestId);
    }
    return redirect(res, '/admin/requests?ok=saved');
  }

  if (pathname === '/admin/projects' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM projects ORDER BY sort, id').all();
    return sendHtml(req, res, 200, adminViews.projectsPage({ settings, csrf: session.csrf, user, rows, flash: adminFlash(url) }));
  }

  if (pathname === '/admin/projects/new' && method === 'GET') {
    return sendHtml(
      req,
      res,
      200,
      adminViews.projectForm({ settings, csrf: session.csrf, user, project: null, gallery: [], flash: adminFlash(url) })
    );
  }

  if (pathname === '/admin/projects/new' && method === 'POST') {
    const form = parseForm(await readBody(req, 64 * 1024));
    const title = String(form.title || '').trim().slice(0, 120) || 'مشروع جديد';
    const slug = uniqueSlug(slugify(String(form.slug || title)));
    const now = nowIso();
    const info = db
      .prepare(
        `INSERT INTO projects (slug, title, kind, description, location, year, cover, gallery, sort, published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, '', '[]', ?, ?, ?, ?)`
      )
      .run(
        slug,
        title,
        String(form.kind || '').trim().slice(0, 60),
        String(form.description || '').trim().slice(0, 3000),
        String(form.location || '').trim().slice(0, 120),
        String(form.year || '').trim().slice(0, 12),
        Number(form.sort || 0) || 0,
        form.published ? 1 : 0,
        now,
        now
      );
    return redirect(res, `/admin/projects/${info.lastInsertRowid}?ok=created`);
  }

  const projectMatch = /^\/admin\/projects\/(\d+)(\/[a-z-]+)?$/.exec(pathname);
  if (projectMatch) {
    const projectId = Number(projectMatch[1]);
    const action = projectMatch[2] || '';
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
    if (!project) return redirect(res, '/admin/projects?err=missing');

    if (method === 'GET' && action === '') {
      return sendHtml(
        req,
        res,
        200,
        adminViews.projectForm({
          settings,
          csrf: session.csrf,
          user,
          project,
          gallery: parseGallery(project.gallery),
          flash: adminFlash(url)
        })
      );
    }

    if (method === 'POST' && action === '') {
      const form = parseForm(await readBody(req, 64 * 1024));
      const title = String(form.title || '').trim().slice(0, 120) || project.title;
      const slug = uniqueSlug(slugify(String(form.slug || title)), projectId);
      db.prepare(
        `UPDATE projects SET slug = ?, title = ?, kind = ?, description = ?, location = ?, year = ?, sort = ?, published = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        slug,
        title,
        String(form.kind || '').trim().slice(0, 60),
        String(form.description || '').trim().slice(0, 3000),
        String(form.location || '').trim().slice(0, 120),
        String(form.year || '').trim().slice(0, 12),
        Number(form.sort || 0) || 0,
        form.published ? 1 : 0,
        nowIso(),
        projectId
      );
      return redirect(res, `/admin/projects/${projectId}?ok=saved`);
    }

    if (method === 'POST' && action === '/delete') {
      for (const name of [project.cover, ...parseGallery(project.gallery)]) {
        if (name) fs.rmSync(path.join(UPLOAD_DIR, path.basename(name)), { force: true });
      }
      db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
      return redirect(res, '/admin/projects?ok=deleted');
    }

    if (method === 'POST' && action === '/upload') {
      const contentType = String(req.headers['content-type'] || '');
      const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
      if (!boundary) return redirect(res, `/admin/projects/${projectId}?err=upload`);
      const body = await readBody(req, MAX_UPLOAD_BYTES * 3);
      const parts = parseMultipart(body, boundary[1] || boundary[2]);
      const gallery = parseGallery(project.gallery);
      let cover = project.cover;
      let saved = 0;

      for (const part of parts) {
        if (!part.filename || !part.data || !part.data.length) continue;
        const ext = detectImageExt(part.data);
        if (!ext) continue;
        const filename = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
        fs.writeFileSync(path.join(UPLOAD_DIR, filename), part.data);
        gallery.push(filename);
        if (!cover) cover = filename;
        saved += 1;
      }

      db.prepare('UPDATE projects SET gallery = ?, cover = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(gallery),
        cover,
        nowIso(),
        projectId
      );
      return redirect(res, `/admin/projects/${projectId}?ok=${saved ? 'uploaded' : 'nofiles'}`);
    }

    if (method === 'POST' && action === '/image-delete') {
      const form = parseForm(await readBody(req, 16 * 1024));
      const name = path.basename(String(form.filename || ''));
      const gallery = parseGallery(project.gallery).filter((item) => item !== name);
      const cover = project.cover === name ? gallery[0] || '' : project.cover;
      fs.rmSync(path.join(UPLOAD_DIR, name), { force: true });
      db.prepare('UPDATE projects SET gallery = ?, cover = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(gallery),
        cover,
        nowIso(),
        projectId
      );
      return redirect(res, `/admin/projects/${projectId}?ok=deleted`);
    }

    if (method === 'POST' && action === '/cover') {
      const form = parseForm(await readBody(req, 16 * 1024));
      const name = path.basename(String(form.filename || ''));
      if (parseGallery(project.gallery).includes(name)) {
        db.prepare('UPDATE projects SET cover = ?, updated_at = ? WHERE id = ?').run(name, nowIso(), projectId);
      }
      return redirect(res, `/admin/projects/${projectId}?ok=saved`);
    }
  }

  if (pathname === '/admin/content' && method === 'GET') {
    return sendHtml(
      req,
      res,
      200,
      adminViews.contentPage({
        settings,
        csrf: session.csrf,
        user,
        services: db.prepare('SELECT * FROM services ORDER BY sort, id').all(),
        features: db.prepare('SELECT * FROM features ORDER BY sort, id').all(),
        steps: db.prepare('SELECT * FROM steps ORDER BY sort, id').all(),
        flash: adminFlash(url)
      })
    );
  }

  const contentMatch = /^\/admin\/content\/(services|features|steps)(?:\/(new|\d+)(?:\/(delete))?)?$/.exec(pathname);
  if (contentMatch && method === 'POST') {
    const table = contentMatch[1];
    const idPart = contentMatch[2];
    const isDelete = contentMatch[3] === 'delete';
    const form = parseForm(await readBody(req, 64 * 1024));

    if (idPart === 'new') {
      db.prepare(`INSERT INTO ${table} (title, description, sort, visible) VALUES (?, ?, ?, ?)`).run(
        String(form.title || '').trim().slice(0, 140) || 'عنصر جديد',
        String(form.description || '').trim().slice(0, 600),
        Number(form.sort || 0) || 0,
        form.visible ? 1 : 0
      );
      return redirect(res, `/admin/content?ok=created#${table}`);
    }
    if (idPart && isDelete) {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(Number(idPart));
      return redirect(res, `/admin/content?ok=deleted#${table}`);
    }
    if (idPart) {
      db.prepare(`UPDATE ${table} SET title = ?, description = ?, sort = ?, visible = ? WHERE id = ?`).run(
        String(form.title || '').trim().slice(0, 140),
        String(form.description || '').trim().slice(0, 600),
        Number(form.sort || 0) || 0,
        form.visible ? 1 : 0,
        Number(idPart)
      );
      return redirect(res, `/admin/content?ok=saved#${table}`);
    }
  }

  if (pathname === '/admin/settings' && method === 'GET') {
    return sendHtml(req, res, 200, adminViews.settingsPage({ settings, csrf: session.csrf, user, flash: adminFlash(url) }));
  }

  if (pathname === '/admin/settings' && method === 'POST') {
    const form = parseForm(await readBody(req, 128 * 1024));
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (key in form) setSetting(key, String(form[key]).slice(0, 6000));
    }
    return redirect(res, '/admin/settings?ok=saved');
  }

  if (pathname === '/admin/password' && method === 'POST') {
    const form = parseForm(await readBody(req, 16 * 1024));
    const current = String(form.current || '');
    const next = String(form.next || '');
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    if (!verifyPassword(current, row.pass_hash) || next.length < 10) return redirect(res, '/admin/settings?err=password');
    db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(hashPassword(next), user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(user.id, session.id);
    return redirect(res, '/admin/settings?ok=password');
  }

  if (pathname === '/admin/testimonials' && method === 'GET') {
    const rows = db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all();
    return sendHtml(
      req,
      res,
      200,
      adminViews.testimonialsPage({ settings, csrf: session.csrf, user, rows, flash: adminFlash(url) })
    );
  }

  if (pathname === '/admin/testimonials' && method === 'POST') {
    const form = parseForm(await readBody(req, 32 * 1024));
    db.prepare('INSERT INTO testimonials (name, role, body, rating, published, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      String(form.name || '').trim().slice(0, 80),
      String(form.role || '').trim().slice(0, 80),
      String(form.body || '').trim().slice(0, 1200),
      Math.min(5, Math.max(1, Number(form.rating || 5) || 5)),
      form.published ? 1 : 0,
      nowIso()
    );
    return redirect(res, '/admin/testimonials?ok=created');
  }

  const testimonialMatch = /^\/admin\/testimonials\/(\d+)(?:\/(delete|toggle))?$/.exec(pathname);
  if (testimonialMatch && method === 'POST') {
    const id = Number(testimonialMatch[1]);
    const action = testimonialMatch[2] || '';
    if (action === 'delete') {
      db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
      return redirect(res, '/admin/testimonials?ok=deleted');
    }
    if (action === 'toggle') {
      db.prepare('UPDATE testimonials SET published = 1 - published WHERE id = ?').run(id);
      return redirect(res, '/admin/testimonials?ok=saved');
    }
    const form = parseForm(await readBody(req, 32 * 1024));
    db.prepare('UPDATE testimonials SET name = ?, role = ?, body = ?, rating = ?, published = ? WHERE id = ?').run(
      String(form.name || '').trim().slice(0, 80),
      String(form.role || '').trim().slice(0, 80),
      String(form.body || '').trim().slice(0, 1200),
      Math.min(5, Math.max(1, Number(form.rating || 5) || 5)),
      form.published ? 1 : 0,
      id
    );
    return redirect(res, '/admin/testimonials?ok=saved');
  }

  return notFound(req, res, nonce);
}

// Reads the CSRF field out of a body; the body stays cached on the request for the handler.
async function peekCsrf(req) {
  const body = await readBody(req, MAX_UPLOAD_BYTES * 3);
  const contentType = String(req.headers['content-type'] || '');
  if (contentType.includes('multipart/form-data')) {
    const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
    if (!boundary) return '';
    const parts = parseMultipart(body, boundary[1] || boundary[2]);
    const field = parts.find((part) => part.name === 'csrf');
    return field ? field.data.toString('utf8') : '';
  }
  return parseForm(body).csrf || '';
}

function detectImageExt(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error('[error]', req.method, req.url, error && error.message);
    if (!res.headersSent) {
      res.writeHead(error && error.status === 413 ? 413 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('حدث خطأ غير متوقع. جرّب تحديث الصفحة.');
    } else {
      res.end();
    }
  });
});

// Housekeeping: drop expired sessions and stale rate-limit buckets.
setInterval(() => {
  try {
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(unixNow());
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const [key, bucket] of rateBuckets) {
      const fresh = bucket.filter((ts) => ts > cutoff);
      if (fresh.length) rateBuckets.set(key, fresh);
      else rateBuckets.delete(key);
    }
  } catch (error) {
    console.error('[housekeeping]', error && error.message);
  }
}, 15 * 60 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log(`Al-Rashed site running on http://localhost:${PORT}`);
});
