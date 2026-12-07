'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword, randomPassword } = require('./auth');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_FILE = process.env.DB_FILE || path.join(DATA_DIR, 'site.db');
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  pass_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  csrf TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip_hash TEXT
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  cover TEXT NOT NULL DEFAULT '',
  gallery TEXT NOT NULL DEFAULT '[]',
  sort INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS features (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS steps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  published INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
`);

const DEFAULT_SETTINGS = {
  site_name: 'الراشد للاستشارات الهندسية',
  site_short: 'الراشد',
  site_tagline: 'من أول خطوة في رحلتك الإنشائية... لحد استلام مبناك',
  hero_kicker: 'مكتب هندسي · إشراف على التنفيذ',
  hero_title: 'الراشد للاستشارات الهندسية',
  hero_subtitle: 'من أول خطوة في رحلتك الإنشائية... لحد استلام مبناك',
  hero_image: 'hero.jpg',
  hero_alt: 'موقع تنفيذ تحت إشراف مكتب الراشد للاستشارات الهندسية',
  about_lead: 'مكتب هندسي متخصص في الاستشارات الهندسية والإشراف على تنفيذ المنشآت الخرسانية، نعمل مع ملاك الأراضي من أول خطوة في رحلة البناء حتى تسليم المبنى للجهاز.',
  about_text:
    'جودة التنفيذ عندنا تبدأ من التفاصيل: مراجعة الرسومات قبل الصب، متابعة أعمال النجارة والحدادة، ضبط جودة الأعمال الخرسانية، ثم متابعة أعمال المباني والتشطيبات حتى التسليم.\n\nنرافق المالك في كل مرحلة، ونوافيه بما يجري في الموقع أولًا بأول، حتى تكون القرارات مبنية على صورة واضحة وليس على تقديرات.',
  vision_text:
    'أن يبقى كل مبنى نشرف عليه شاهدًا على الدقة والالتزام: تنفيذ مطابق للرسومات، وتواصل واضح مع المالك في كل مرحلة.',
  owner_name: 'المهندس عبدالرحمن الراشد',
  owner_role: 'صاحب المكتب',
  owner_note: 'يتولى الإشراف المباشر على المشروعات والتواصل مع العملاء.',
  phone1: '01150598327',
  phone2: '01554118168',
  whatsapp: '201150598327',
  email: '',
  address: '',
  map_query: '',
  hours: '',
  meta_description:
    'مكتب الراشد للاستشارات الهندسية — استخراج التراخيص، التصميمات والاستشارات الهندسية، والإشراف الهندسي المتكامل على تنفيذ المباني حتى تسليمها للجهاز.',
  footer_note: 'من أول الرخصة... وحتى استلام الجهاز',
  cta_title: 'جاهز تبدأ رحلتك الإنشائية؟',
  cta_text: 'كلّمنـا واحكيلنا عن الأرض أو المشروع، ونرتب معاك زيارة للموقع واستشارة هندسية.',
  about_image: 'about.jpg',
  about_image_alt: 'مبنى تحت التنفيذ بإشراف مكتب الراشد للاستشارات الهندسية'
};

const DEFAULT_SERVICES = [
  ['استخراج وتجهيز التراخيص الهندسية', 'تجهيز ملف الترخيص ومتابعة إجراءاته الهندسية مع الجهات المختصة حتى صدور الترخيص.'],
  ['التصميمات والاستشارات الهندسية', 'تصميم إنشائي ومعماري ودراسة تفاصيل التنفيذ، مع استشارات هندسية للقرارات التي تخص الأرض والمبنى.'],
  ['الإشراف الهندسي المتكامل على التنفيذ', 'إشراف هندسي على التنفيذ من بداية الأعمال حتى التسليم، بمراجعة مطابقة التنفيذ للرسومات والمواصفات.'],
  ['متابعة جميع مراحل تنفيذ المباني', 'متابعة مراحل التنفيذ خطوة بخطوة، وتوثيق ما يحدث في الموقع أولًا بأول.'],
  ['مراجعة أعمال النجارة والحدادة قبل الصب', 'مراجعة الشدة الخشبية وأعمال حديد التسليح قبل الصب للتأكد من الأبعاد والأقطار والتفاصيل.'],
  ['متابعة جودة الأعمال الخرسانية', 'ضبط جودة الخلطة والصب والمعالجة، ومتابعة نتائج الاختبارات الخاصة بالأعمال الخرسانية.'],
  ['متابعة أعمال المباني', 'متابعة أعمال المباني والفواصل والفتحات والمناسيب بما يطابق الرسومات التنفيذية.'],
  ['تجهيز وتسليم المبنى للجهاز', 'استكمال الأعمال المطلوبة وتجهيز المبنى لتسليمه للجهاز بعد انتهاء الأعمال.']
];

const DEFAULT_FEATURES = [
  ['متابعة هندسية مستمرة', 'إشراف منتظم على الموقع، لا يقتصر على زيارة عابرة أو تقرير نظري.'],
  ['زيارات ميدانية للمواقع', 'زيارات للموقع لمتابعة التنفيذ على الطبيعة واتخاذ القرار في وقته.'],
  ['متابعة دقيقة لجميع مراحل التنفيذ', 'من الأساسات إلى التسليم، كل مرحلة لها نقاط مراجعة محددة.'],
  ['تقارير مصورة عن تقدم الأعمال', 'صور وتوثيق لما تم تنفيذه، حتى يكون المالك على علم دائم بحالة المشروع.'],
  ['الاهتمام بجودة التنفيذ والتفاصيل الهندسية', 'التفاصيل الصغيرة هي التي تفرق بين مبنى سليم ومبنى به ملاحظات.'],
  ['التواصل المستمر مع المالك', 'قناة تواصل مباشرة مع صاحب المشروع، بدون وسطاء ولا معلومات منقولة.']
];

const DEFAULT_STEPS = [
  ['التواصل مع المكتب', 'كلّمنـا واحكيلنا عن الأرض أو المشروع، ونحدد موعد زيارة أولية.'],
  ['الاستشارة الهندسية', 'مراجعة الأرض والرسومات والمتطلبات، وتحديد خطة العمل.'],
  ['استخراج الرخصة', 'تجهيز ملف الترخيص ومتابعة الإجراءات الهندسية حتى صدوره.'],
  ['بدء التنفيذ', 'تحديد نقاط المراجعة مع المقاول والبدء في أعمال الموقع.'],
  ['الإشراف والمتابعة', 'زيارات ومتابعة مستمرة مع تقارير مصورة عن تقدم الأعمال.'],
  ['أعمال المباني', 'متابعة أعمال المباني والمناسيب والفتحات حتى التشطيبات.'],
  ['تسليم المبنى للجهاز', 'استكمال الأعمال المطلوبة وتجهيز المبنى للتسليم للجهاز.']
];

function seed() {
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insertSetting.run(key, value);

  const count = (table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

  if (count('services') === 0) {
    const stmt = db.prepare('INSERT INTO services (title, description, sort, visible) VALUES (?, ?, ?, 1)');
    DEFAULT_SERVICES.forEach(([title, description], i) => stmt.run(title, description, i + 1));
  }
  if (count('features') === 0) {
    const stmt = db.prepare('INSERT INTO features (title, description, sort, visible) VALUES (?, ?, ?, 1)');
    DEFAULT_FEATURES.forEach(([title, description], i) => stmt.run(title, description, i + 1));
  }
  if (count('steps') === 0) {
    const stmt = db.prepare('INSERT INTO steps (title, description, sort, visible) VALUES (?, ?, ?, 1)');
    DEFAULT_STEPS.forEach(([title, description], i) => stmt.run(title, description, i + 1));
  }

  if (count('projects') === 0) {
    const now = new Date().toISOString();
    const stmt = db.prepare(
      `INSERT INTO projects (slug, title, kind, description, location, year, cover, gallery, sort, published, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', '', ?, ?, ?, 1, ?, ?)`
    );
    stmt.run(
      'concrete-works',
      'متابعة تنفيذ — أعمال خرسانية',
      'أعمال خرسانية',
      'أعمال الشدة الخشبية والهيكل الخرساني في أحد المواقع تحت إشراف المكتب.',
      'site-3.jpg',
      JSON.stringify(['site-3.jpg']),
      1,
      now,
      now
    );
    stmt.run(
      'foundation-works',
      'متابعة تنفيذ — أعمال الأساسات',
      'أعمال أساسات',
      'أعمال الأساسات والحوائط الخرسانية وحفر القواعد في أحد المواقع تحت إشراف المكتب.',
      'site-4.jpg',
      JSON.stringify(['site-4.jpg']),
      2,
      now,
      now
    );
  }

  if (count('users') === 0) {
    const password = process.env.ADMIN_PASSWORD || randomPassword();
    db.prepare('INSERT INTO users (username, pass_hash, created_at) VALUES (?, ?, ?)').run(
      'admin',
      hashPassword(password),
      new Date().toISOString()
    );
    const file = path.join(DATA_DIR, 'ADMIN-LOGIN.txt');
    fs.writeFileSync(
      file,
      `لوحة التحكم\nاسم المستخدم: admin\nكلمة المرور: ${password}\n(غيّر كلمة المرور من صفحة الإعدادات بعد أول دخول)\n`,
      { mode: 0o600 }
    );
    console.log(`[seed] admin created — password written to ${file}`);
  }
}

seed();

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const row of rows) out[row.key] = row.value;
  return out;
}

function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    String(key),
    String(value ?? '')
  );
}

module.exports = { db, seed, getSettings, setSetting, ROOT, DATA_DIR, UPLOAD_DIR, DEFAULT_SETTINGS };
