'use strict';

const { esc, paragraphs } = require('../lib/html');

/* --------------------------------- helpers -------------------------------- */

function telHref(number) {
  return `tel:${String(number || '').replace(/[^\d+]/g, '')}`;
}

function waHref(number, text) {
  const digits = String(number || '').replace(/\D/g, '');
  const message = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${message}`;
}

function stars(count) {
  const n = Math.min(5, Math.max(1, Number(count) || 5));
  return Array.from({ length: n }, () => '<span aria-hidden="true">★</span>').join('');
}

function brandLogo(modifier) {
  return `<img class="brand__logo${modifier ? ` ${modifier}` : ''}" src="/img/logo.jpg" width="939" height="782" alt="" decoding="async">`;
}

function brandMark() {
  return `<svg class="brand__mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 2.5 45.5 24 24 45.5 2.5 24Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M24 13.5v21M13.5 24h21" fill="none" stroke="currentColor" stroke-width="1.1" opacity=".5"/>
      <circle cx="24" cy="24" r="2.2" fill="currentColor"/>
    </svg>`;
}

const ICONS = {
  phone:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5 9 8.2 6.9 10a12 12 0 0 0 7.1 7.1l1.8-2.1 4.7 2.4-.7 3.3c-.2.9-1 1.5-1.9 1.4C10.2 21.2 2.8 13.8 1.9 5.1c-.1-.9.5-1.7 1.4-1.9l3.3-.7Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  whatsapp:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a9.1 9.1 0 0 0-7.8 13.8L3 21.2l4.8-1.2A9.1 9.1 0 1 0 12 2.8Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8.7 7.6c-.3.4-.6 1-.5 1.7.1 1.9 3.1 5.2 5.5 5.9.8.2 1.4.1 1.9-.2l.8-.6-1.4-1.6-1 .6c-.9-.5-2.1-1.7-2.6-2.6l.7-1-1.5-1.5-.9.5Z" fill="currentColor"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6 8 12l6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

/* ---------------------------------- layout -------------------------------- */

function layout(opts) {
  const {
    settings,
    title,
    description,
    canonical,
    ogImage,
    active = '',
    content = '',
    nonce,
    bodyClass = '',
    structuredData = null
  } = opts;

  const fullTitle = title ? `${title} | ${settings.site_name}` : settings.site_name;
  const desc = description || settings.meta_description;
  const og = ogImage ? `${canonical.replace(/\/[^/]*$/, '')}/${ogImage}` : `${canonical.split('/').slice(0, 3).join('/')}/uploads/${settings.hero_image}`;

  const navItems = [
    ['/', 'الرئيسية', 'home'],
    ['/about', 'من نحن', 'about'],
    ['/services', 'خدماتنا', 'services'],
    ['/projects', 'مشروعاتنا', 'projects'],
    ['/contact', 'تواصل معنا', 'contact']
  ];

  const nav = navItems
    .map(
      ([href, label, key]) =>
        `<li><a href="${href}"${active === key ? ' class="is-active" aria-current="page"' : ''}>${label}</a></li>`
    )
    .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="#0b0b0c">
<meta property="og:type" content="website">
<meta property="og:locale" content="ar_EG">
<meta property="og:site_name" content="${esc(settings.site_name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(fullTitle)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(og)}">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="preload" href="/fonts/tajawal-700-arabic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/ibmplexsansarabic-400-arabic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=2">
${structuredData ? `<script type="application/ld+json" nonce="${nonce}">${JSON.stringify(structuredData)}</script>` : ''}
</head>
<body class="${esc(bodyClass)}">
<a class="skip-link" href="#main">تخطَّ إلى المحتوى</a>
<header class="site-header" id="site-header">
  <div class="container header__inner">
    <a class="brand" href="/" aria-label="${esc(settings.site_name)} — الصفحة الرئيسية">
      ${brandLogo()}
      <span class="brand__text">
        <strong>${esc(settings.site_short)}</strong>
        <small>للاستشارات الهندسية</small>
      </span>
    </a>
    <nav class="nav" id="site-nav" aria-label="القائمة الرئيسية">
      <ul>${nav}</ul>
      <div class="nav__mobile-actions">
        <a class="btn btn--gold btn--block" href="/contact">اطلب استشارة هندسية</a>
        <a class="nav__mobile-phone" href="${telHref(settings.phone1)}">${ICONS.phone}<span dir="ltr">${esc(settings.phone1)}</span></a>
      </div>
    </nav>
    <div class="header__actions">
      <a class="header__phone" href="${telHref(settings.phone1)}" dir="ltr">${esc(settings.phone1)}</a>
      <a class="btn btn--gold btn--sm header__cta" href="/contact">اطلب استشارة</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="فتح القائمة">
        <span></span><span></span><span></span>
      </button>
    </div>
  </div>
</header>
<main id="main">
${content}
</main>
<footer class="site-footer">
  <div class="container footer__grid">
    <div class="footer__brand">
      <div class="brand brand--footer">
        ${brandLogo('brand__logo--footer')}
        <span class="brand__text"><strong>${esc(settings.site_short)}</strong><small>للاستشارات الهندسية</small></span>
      </div>
      <p class="footer__note">${esc(settings.footer_note)}</p>
    </div>
    <div class="footer__col">
      <h2 class="footer__title">روابط سريعة</h2>
      <ul>
        <li><a href="/about">من نحن</a></li>
        <li><a href="/services">خدماتنا</a></li>
        <li><a href="/projects">مشروعاتنا</a></li>
        <li><a href="/contact">اطلب استشارة</a></li>
      </ul>
    </div>
    <div class="footer__col">
      <h2 class="footer__title">تواصل معنا</h2>
      <ul class="footer__contact">
        <li><a href="${telHref(settings.phone1)}" dir="ltr">${esc(settings.phone1)}</a></li>
        <li><a href="${telHref(settings.phone2)}" dir="ltr">${esc(settings.phone2)}</a></li>
        ${settings.email ? `<li><a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></li>` : ''}
        ${settings.address ? `<li class="footer__address">${esc(settings.address)}</li>` : ''}
      </ul>
    </div>
  </div>
  <div class="container footer__bottom">
    <p>© ${new Date().getFullYear()} ${esc(settings.site_name)}. جميع الحقوق محفوظة.</p>
    <p class="footer__owner">${esc(settings.owner_name)}</p>
  </div>
</footer>
<a class="wa-fab" href="${waHref(settings.whatsapp, 'السلام عليكم، عايز أستشير في مشروع بناء.')}" target="_blank" rel="noopener" aria-label="تواصل على واتساب">${ICONS.whatsapp}</a>
<script src="/js/site.js" defer></script>
</body>
</html>`;
}

/* ------------------------------- components ------------------------------- */

function sectionHead(kicker, title, lead) {
  return `<div class="section__head">
    ${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ''}
    <h2 class="section__title">${esc(title)}</h2>
    <span class="rule" aria-hidden="true"></span>
    ${lead ? `<p class="section__lead">${esc(lead)}</p>` : ''}
  </div>`;
}

function projectCard(project) {
  const cover = project.cover
    ? `<img src="/uploads/${esc(project.cover)}" alt="${esc(project.title)}" loading="lazy" decoding="async">`
    : `<div class="card__placeholder" aria-hidden="true">${brandMark()}</div>`;
  const meta = [project.kind, project.location, project.year].filter(Boolean).join(' · ');
  return `<article class="project-card">
    <a class="project-card__media" href="/projects/${esc(project.slug)}" tabindex="-1" aria-hidden="true">${cover}</a>
    <div class="project-card__body">
      ${meta ? `<p class="project-card__meta">${esc(meta)}</p>` : ''}
      <h3 class="project-card__title"><a href="/projects/${esc(project.slug)}">${esc(project.title)}</a></h3>
      ${project.description ? `<p class="project-card__text">${esc(project.description)}</p>` : ''}
      <a class="link-arrow" href="/projects/${esc(project.slug)}">عرض المشروع ${ICONS.arrow}</a>
    </div>
  </article>`;
}

function ctaBand(settings) {
  return `<section class="cta">
    <div class="container cta__inner">
      <div>
        <h2 class="cta__title">${esc(settings.cta_title)}</h2>
        <p class="cta__text">${esc(settings.cta_text)}</p>
      </div>
      <div class="cta__actions">
        <a class="btn btn--gold" href="/contact">اطلب استشارة هندسية</a>
        <a class="btn btn--ghost" href="${waHref(settings.whatsapp, 'السلام عليكم، عايز أستشير في مشروع بناء.')}" target="_blank" rel="noopener">${ICONS.whatsapp}<span>واتساب</span></a>
      </div>
    </div>
  </section>`;
}

function pageHead(kicker, title, lead) {
  return `<section class="page-head">
    <div class="container">
      <p class="kicker">${esc(kicker)}</p>
      <h1 class="page-head__title">${esc(title)}</h1>
      ${lead ? `<p class="page-head__lead">${esc(lead)}</p>` : ''}
    </div>
  </section>`;
}

function emptyState(title, text) {
  return `<div class="empty">
    <div class="empty__mark" aria-hidden="true">${brandMark()}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
  </div>`;
}

/* ----------------------------------- data --------------------------------- */

function organizationJsonLd(settings, base) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: settings.site_name,
    description: settings.meta_description,
    url: base + '/',
    image: `${base}/uploads/${settings.hero_image}`,
    telephone: [settings.phone1, settings.phone2].filter(Boolean),
    founder: { '@type': 'Person', name: settings.owner_name },
    areaServed: { '@type': 'City', name: 'مدينة العاشر من رمضان' },
    knowsLanguage: 'ar'
  };
  if (settings.address) data.address = { '@type': 'PostalAddress', streetAddress: settings.address, addressCountry: 'EG' };
  return data;
}

/* ---------------------------------- pages --------------------------------- */

function home({ settings, services, features, steps, projects, testimonials, nonce, base }) {
  const topProjects = projects.slice(0, 3);
  const serviceCards = services
    .map(
      (service, index) => `<article class="service-card">
        <span class="service-card__num">${String(index + 1).padStart(2, '0')}</span>
        <h3 class="service-card__title">${esc(service.title)}</h3>
        ${service.description ? `<p class="service-card__text">${esc(service.description)}</p>` : ''}
      </article>`
    )
    .join('');

  const featureItems = features
    .map(
      (feature) => `<li class="feature">
        <span class="feature__icon">${ICONS.check}</span>
        <div>
          <h3>${esc(feature.title)}</h3>
          ${feature.description ? `<p>${esc(feature.description)}</p>` : ''}
        </div>
      </li>`
    )
    .join('');

  const stepItems = steps
    .map(
      (step, index) => `<li class="step">
        <span class="step__num">${index + 1}</span>
        <div class="step__body">
          <h3>${esc(step.title)}</h3>
          ${step.description ? `<p>${esc(step.description)}</p>` : ''}
        </div>
      </li>`
    )
    .join('');

  const testimonialsBlock = testimonials.length
    ? `<section class="section section--muted" id="testimonials">
        <div class="container">
          ${sectionHead('آراء العملاء', 'كلام من أصحاب المشروعات', '')}
          <div class="quotes">
            ${testimonials
              .map(
                (item) => `<figure class="quote">
                  <div class="quote__stars" aria-label="تقييم ${Number(item.rating) || 5} من 5">${stars(item.rating)}</div>
                  <blockquote>${esc(item.body)}</blockquote>
                  <figcaption>
                    <strong>${esc(item.name)}</strong>
                    ${item.role ? `<span>${esc(item.role)}</span>` : ''}
                  </figcaption>
                </figure>`
              )
              .join('')}
          </div>
        </div>
      </section>`
    : '';

  const content = `
  <section class="hero">
    <div class="hero__media">
      <img src="/uploads/${esc(settings.hero_image)}" alt="${esc(settings.hero_alt)}" fetchpriority="high" decoding="async">
      <span class="hero__veil" aria-hidden="true"></span>
    </div>
    <div class="container hero__inner">
      <p class="hero__kicker">${esc(settings.hero_kicker)}</p>
      <h1 class="hero__title">${esc(settings.hero_title)}</h1>
      <p class="hero__sub">${esc(settings.hero_subtitle)}</p>
      <div class="hero__actions">
        <a class="btn btn--gold btn--lg" href="/contact">اطلب استشارة هندسية</a>
        <a class="btn btn--outline btn--lg" href="/projects">شاهد مشروعاتنا</a>
      </div>
    </div>
  </section>

  <section class="strip" aria-label="أبرز ما نقدمه">
    <div class="container strip__inner">
      <div class="strip__item"><span class="strip__label">إشراف هندسي على التنفيذ</span></div>
      <div class="strip__item"><span class="strip__label">تقارير مصورة للمالك</span></div>
      <div class="strip__item"><span class="strip__label">من الرخصة حتى تسليم الجهاز</span></div>
    </div>
  </section>

  <section class="section" id="about">
    <div class="container about">
      <div class="about__media">
        <img src="/uploads/${esc(settings.about_image)}" alt="${esc(settings.about_image_alt)}" loading="lazy" decoding="async">
        <div class="about__badge">
          <span class="about__badge-name">${esc(settings.owner_name)}</span>
          <span class="about__badge-role">${esc(settings.owner_role)}</span>
        </div>
      </div>
      <div class="about__body">
        ${sectionHead('من نحن', 'مكتب هندسي يرافقك في كل خطوة', '')}
        <p class="about__lead">${esc(settings.about_lead)}</p>
        <div class="about__text">${paragraphs(settings.about_text)}</div>
        <ul class="about__points">
          <li>${ICONS.check}<span>متابعة مطابقة التنفيذ للرسومات والمواصفات</span></li>
          <li>${ICONS.check}<span>مراجعة الأعمال قبل الصب وليس بعده</span></li>
          <li>${ICONS.check}<span>تواصل مباشر مع المالك بدون وسيط</span></li>
        </ul>
        <a class="btn btn--dark" href="/about">اعرف المزيد عن المكتب</a>
      </div>
    </div>
  </section>

  <section class="section section--muted" id="services">
    <div class="container">
      ${sectionHead('خدماتنا', 'خدمات هندسية من أول خطوة لحد التسليم', 'نغطي رحلة المشروع كاملة: التراخيص، التصميم والاستشارات، والإشراف على التنفيذ حتى تسليم المبنى للجهاز.')}
      <div class="services-grid">${serviceCards}</div>
      <div class="section__foot"><a class="btn btn--dark" href="/services">كل الخدمات بالتفصيل</a></div>
    </div>
  </section>

  <section class="section section--dark" id="why">
    <div class="container">
      ${sectionHead('لماذا الراشد', 'لأن التنفيذ لا يحتمل الاجتهاد', '')}
      <ul class="features">${featureItems}</ul>
    </div>
  </section>

  <section class="section" id="process">
    <div class="container">
      ${sectionHead('مراحل العمل', 'رحلة المشروع مع المكتب', 'خطوات واضحة من أول تواصل لحد استلام المبنى.')}
      <ol class="steps">${stepItems}</ol>
    </div>
  </section>

  <section class="section section--muted" id="projects">
    <div class="container">
      ${sectionHead('مشروعاتنا', 'صور من مواقع تحت إشراف المكتب', '')}
      ${topProjects.length ? `<div class="projects-grid">${topProjects.map(projectCard).join('')}</div>` : emptyState('المعرض قيد التجهيز', 'سيتم إضافة صور المشروعات من مواقع التنفيذ هنا.')}
      <div class="section__foot"><a class="btn btn--dark" href="/projects">كل المشروعات</a></div>
    </div>
  </section>

  ${testimonialsBlock}

  ${ctaBand(settings)}
  `;

  return layout({
    settings,
    title: '',
    description: settings.meta_description,
    canonical: base + '/',
    active: 'home',
    content,
    nonce,
    structuredData: organizationJsonLd(settings, base)
  });
}

function about({ settings, features, steps, nonce, base }) {
  const content = `
  ${pageHead('من نحن', 'الراشد للاستشارات الهندسية', 'مكتب هندسي متخصص في الاستشارات والإشراف على تنفيذ المنشآت الخرسانية.')}

  <section class="section">
    <div class="container about about--page">
      <div class="about__media">
        <img src="/uploads/${esc(settings.about_image)}" alt="${esc(settings.about_image_alt)}" loading="lazy" decoding="async">
        <div class="about__badge">
          <span class="about__badge-name">${esc(settings.owner_name)}</span>
          <span class="about__badge-role">${esc(settings.owner_role)}</span>
        </div>
      </div>
      <div class="about__body">
        <p class="about__lead">${esc(settings.about_lead)}</p>
        <div class="about__text">${paragraphs(settings.about_text)}</div>
        <div class="owner-card">
          <h2>${esc(settings.owner_name)}</h2>
          <p class="owner-card__role">${esc(settings.owner_role)}</p>
          <p>${esc(settings.owner_note)}</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section section--dark">
    <div class="container">
      ${sectionHead('رؤيتنا', 'مبنى يُبنى مرة واحدة، ويُحاسب عليه مرة واحدة', '')}
      <p class="vision">${esc(settings.vision_text)}</p>
    </div>
  </section>

  <section class="section">
    <div class="container">
      ${sectionHead('لماذا الراشد', 'ما نلتزم به في كل مشروع', '')}
      <ul class="features features--light">${features
        .map(
          (feature) => `<li class="feature">
            <span class="feature__icon">${ICONS.check}</span>
            <div><h3>${esc(feature.title)}</h3>${feature.description ? `<p>${esc(feature.description)}</p>` : ''}</div>
          </li>`
        )
        .join('')}</ul>
    </div>
  </section>

  <section class="section section--muted">
    <div class="container">
      ${sectionHead('مراحل العمل', 'كيف نسير في المشروع', '')}
      <ol class="steps">${steps
        .map(
          (step, index) => `<li class="step">
            <span class="step__num">${index + 1}</span>
            <div class="step__body"><h3>${esc(step.title)}</h3>${step.description ? `<p>${esc(step.description)}</p>` : ''}</div>
          </li>`
        )
        .join('')}</ol>
    </div>
  </section>

  ${ctaBand(settings)}`;

  return layout({
    settings,
    title: 'من نحن',
    description: settings.about_lead,
    canonical: base + '/about',
    active: 'about',
    content,
    nonce,
    structuredData: organizationJsonLd(settings, base)
  });
}

function services({ settings, services: rows, steps, nonce, base }) {
  const content = `
  ${pageHead('خدماتنا', 'خدمات هندسية متكاملة', 'من استخراج الترخيص حتى تسليم المبنى للجهاز — كل ما يحتاجه مشروعك في مكان واحد.')}

  <section class="section">
    <div class="container">
      <div class="service-list">
        ${rows
          .map(
            (service, index) => `<article class="service-row">
              <span class="service-row__num">${String(index + 1).padStart(2, '0')}</span>
              <div class="service-row__body">
                <h2>${esc(service.title)}</h2>
                ${service.description ? `<p>${esc(service.description)}</p>` : ''}
              </div>
            </article>`
          )
          .join('')}
      </div>
    </div>
  </section>

  <section class="section section--muted">
    <div class="container">
      ${sectionHead('مراحل العمل', 'من أول تواصل لحد التسليم', '')}
      <ol class="steps">${steps
        .map(
          (step, index) => `<li class="step">
            <span class="step__num">${index + 1}</span>
            <div class="step__body"><h3>${esc(step.title)}</h3>${step.description ? `<p>${esc(step.description)}</p>` : ''}</div>
          </li>`
        )
        .join('')}</ol>
    </div>
  </section>

  ${ctaBand(settings)}`;

  return layout({
    settings,
    title: 'خدماتنا',
    description: 'استخراج التراخيص، التصميمات والاستشارات الهندسية، الإشراف الهندسي المتكامل على التنفيذ حتى تسليم المبنى للجهاز.',
    canonical: base + '/services',
    active: 'services',
    content,
    nonce,
    structuredData: organizationJsonLd(settings, base)
  });
}

function projectsPage({ settings, projects, nonce, base }) {
  const content = `
  ${pageHead('مشروعاتنا', 'صور من مواقع التنفيذ', 'لقطات حقيقية من مواقع تحت إشراف المكتب، بدون تعديل على المشهد.')}

  <section class="section">
    <div class="container">
      ${projects.length ? `<div class="projects-grid projects-grid--full">${projects.map(projectCard).join('')}</div>` : emptyState('المعرض قيد التجهيز', 'سيتم إضافة صور المشروعات من مواقع التنفيذ هنا.')}
    </div>
  </section>

  ${ctaBand(settings)}`;

  return layout({
    settings,
    title: 'مشروعاتنا',
    description: 'صور من مواقع التنفيذ التي يشرف عليها مكتب الراشد للاستشارات الهندسية.',
    canonical: base + '/projects',
    active: 'projects',
    content,
    nonce,
    structuredData: organizationJsonLd(settings, base)
  });
}

function projectPage({ settings, project, gallery, others, nonce, base }) {
  const meta = [project.kind, project.location, project.year].filter(Boolean);
  const images = gallery.length ? gallery : project.cover ? [project.cover] : [];

  const content = `
  <section class="project-hero">
    <div class="container">
      <a class="back-link" href="/projects">${ICONS.arrow}<span>كل المشروعات</span></a>
      ${project.kind ? `<p class="kicker">${esc(project.kind)}</p>` : ''}
      <h1 class="project-hero__title">${esc(project.title)}</h1>
      ${meta.length ? `<p class="project-hero__meta">${esc(meta.join(' · '))}</p>` : ''}
    </div>
  </section>

  <section class="section section--tight">
    <div class="container">
      ${project.description ? `<div class="project-body">${paragraphs(project.description)}</div>` : ''}
      ${
        images.length
          ? `<div class="gallery">${images
              .map(
                (name, index) => `<figure class="gallery__item">
                  <img src="/uploads/${esc(name)}" alt="${esc(project.title)} — صورة ${index + 1}" loading="${index === 0 ? 'eager' : 'lazy'}" decoding="async">
                </figure>`
              )
              .join('')}</div>`
          : emptyState('لا توجد صور لهذا المشروع بعد', 'سيتم إضافة صور الموقع من لوحة التحكم.')
      }
    </div>
  </section>

  ${
    others.length
      ? `<section class="section section--muted">
          <div class="container">
            ${sectionHead('مشروعات أخرى', 'من نفس المواقع', '')}
            <div class="projects-grid">${others.map(projectCard).join('')}</div>
          </div>
        </section>`
      : ''
  }

  ${ctaBand(settings)}`;

  return layout({
    settings,
    title: project.title,
    description: project.description || settings.meta_description,
    canonical: `${base}/projects/${project.slug}`,
    active: 'projects',
    content,
    nonce,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: project.title,
      description: project.description || undefined,
      image: project.cover ? `${base}/uploads/${project.cover}` : undefined,
      creator: { '@type': 'Organization', name: settings.site_name }
    }
  });
}

function contactPage({ settings, services, sent, values, error, nonce, base }) {
  const errors = {
    invalid: 'من فضلك اكتب الاسم ورقم هاتف صحيح.',
    too_many: 'تم إرسال عدد كبير من الطلبات. جرّب تاني بعد شوية أو كلّمنا على الواتساب.'
  };

  const content = `
  ${pageHead('تواصل معنا', 'اطلب استشارة هندسية', 'ابعت بياناتك ونرجعلك في أقرب وقت لمناقشة مشروعك.')}

  <section class="section">
    <div class="container contact">
      <div class="contact__form-wrap">
        ${
          sent
            ? `<div class="alert alert--ok" role="status">
                <h2>وصلنا طلبك</h2>
                <p>شكرًا لك، تم تسجيل الطلب وهنتواصل معاك على الرقم اللي كتبته.</p>
                <a class="btn btn--dark" href="/">رجوع للرئيسية</a>
              </div>`
            : `<form class="form" method="post" action="/contact" novalidate>
                ${error && errors[error] ? `<p class="alert alert--err" role="alert">${esc(errors[error])}</p>` : ''}
                <div class="field">
                  <label for="name">الاسم <span class="req">*</span></label>
                  <input id="name" name="name" type="text" required maxlength="80" autocomplete="name" value="${esc(values.name)}" placeholder="اسمك بالكامل">
                </div>
                <div class="field">
                  <label for="phone">رقم الهاتف <span class="req">*</span></label>
                  <input id="phone" name="phone" type="tel" required maxlength="24" inputmode="tel" autocomplete="tel" dir="ltr" value="${esc(values.phone)}" placeholder="01xxxxxxxxx">
                </div>
                <div class="field">
                  <label for="service">نوع الخدمة المطلوبة</label>
                  <select id="service" name="service">
                    <option value="">اختر الخدمة</option>
                    ${services.map((service) => `<option value="${esc(service.title)}"${values.service === service.title ? ' selected' : ''}>${esc(service.title)}</option>`).join('')}
                    <option value="استشارة عامة"${values.service === 'استشارة عامة' ? ' selected' : ''}>استشارة عامة</option>
                  </select>
                </div>
                <div class="field">
                  <label for="message">تفاصيل المشروع</label>
                  <textarea id="message" name="message" rows="5" maxlength="2000" placeholder="اكتب باختصار عن الأرض أو المشروع والمرحلة الحالية">${esc(values.message)}</textarea>
                </div>
                <div class="field field--honey" aria-hidden="true">
                  <label for="website">لا تملأ هذا الحقل</label>
                  <input id="website" name="website" type="text" tabindex="-1" autocomplete="off">
                </div>
                <button class="btn btn--gold btn--lg btn--block" type="submit">إرسال الطلب</button>
                <p class="form__hint">بياناتك تُستخدم للتواصل بخصوص طلبك فقط.</p>
              </form>`
        }
      </div>

      <aside class="contact__side">
        <div class="contact-card">
          <h2>اتصال مباشر</h2>
          <a class="contact-card__line" href="${telHref(settings.phone1)}" dir="ltr">${ICONS.phone}<span>${esc(settings.phone1)}</span></a>
          <a class="contact-card__line" href="${telHref(settings.phone2)}" dir="ltr">${ICONS.phone}<span>${esc(settings.phone2)}</span></a>
          <a class="btn btn--gold btn--block" href="${waHref(settings.whatsapp, 'السلام عليكم، عايز أستشير في مشروع بناء.')}" target="_blank" rel="noopener">${ICONS.whatsapp}<span>تواصل على واتساب</span></a>
          ${settings.hours ? `<p class="contact-card__hours">${esc(settings.hours)}</p>` : ''}
        </div>

        <div class="contact-card contact-card--map">
          <h2>موقع المكتب</h2>
          ${
            settings.map_query || settings.address
              ? `<div class="map"><iframe src="https://www.google.com/maps?q=${encodeURIComponent(settings.map_query || settings.address)}&output=embed" title="خريطة موقع المكتب" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
                 ${settings.address ? `<p class="contact-card__address">${esc(settings.address)}</p>` : ''}`
              : `<div class="map map--empty">
                   <p>العنوان هيُضاف قريبًا.</p>
                   <span>لأي استفسار عن الموقع، كلّمنا على الأرقام فوق.</span>
                 </div>`
          }
        </div>
      </aside>
    </div>
  </section>

  ${ctaBand(settings)}`;

  return layout({
    settings,
    title: 'تواصل معنا',
    description: 'اطلب استشارة هندسية من مكتب الراشد للاستشارات الهندسية — اتصل أو راسلنا على واتساب أو ابعت طلبك من الموقع.',
    canonical: base + '/contact',
    active: 'contact',
    content,
    nonce,
    structuredData: organizationJsonLd(settings, base)
  });
}

function notFound({ settings, nonce, base }) {
  const content = `
  <section class="section section--center">
    <div class="container">
      <p class="kicker">404</p>
      <h1 class="page-head__title">الصفحة غير موجودة</h1>
      <p class="section__lead">يمكن الرابط قديم أو اتكتب غلط.</p>
      <div class="hero__actions">
        <a class="btn btn--gold" href="/">الرئيسية</a>
        <a class="btn btn--dark" href="/contact">تواصل معنا</a>
      </div>
    </div>
  </section>`;

  return layout({
    settings,
    title: 'الصفحة غير موجودة',
    description: settings.meta_description,
    canonical: base + '/404',
    content,
    nonce
  });
}

module.exports = { home, about, services, projectsPage, projectPage, contactPage, notFound };
