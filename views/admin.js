'use strict';

const { esc } = require('../lib/html');

const STATUS_LABELS = { new: 'جديد', contacted: 'تم التواصل', done: 'مكتمل' };

function flashBar(flash) {
  if (!flash) return '';
  const messages = {
    saved: 'تم الحفظ.',
    created: 'تمت الإضافة.',
    deleted: 'تم الحذف.',
    uploaded: 'تم رفع الصور.',
    nofiles: 'لم يتم اختيار صور صالحة (JPG أو PNG أو WebP).',
    password: 'تم تغيير كلمة المرور.',
    csrf: 'انتهت صلاحية الجلسة، جرّب تاني.',
    missing: 'العنصر غير موجود.'
  };
  if (flash.ok && messages[flash.ok]) return `<p class="flash flash--ok">${esc(messages[flash.ok])}</p>`;
  if (flash.err === 'password') return `<p class="flash flash--err">كلمة المرور الحالية غير صحيحة أو الجديدة أقل من 10 حروف.</p>`;
  if (flash.err === 'csrf') return `<p class="flash flash--err">انتهت صلاحية الجلسة، جرّب تاني.</p>`;
  if (flash.err) return `<p class="flash flash--err">حدث خطأ، جرّب تاني.</p>`;
  return '';
}

function login({ settings, csrf, error }) {
  const messages = {
    invalid: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    locked: 'محاولات كثيرة. استنى ربع ساعة وجرّب تاني.'
  };
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>دخول لوحة التحكم | ${esc(settings.site_name)}</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="stylesheet" href="/css/admin.css?v=2">
</head>
<body class="admin-login">
<main class="login-card">
  <div class="login-card__brand">
    <img class="login-card__mark" src="/img/logo.jpg" width="939" height="782" alt="" aria-hidden="true" decoding="async">
    <h1>${esc(settings.site_name)}</h1>
    <p>لوحة التحكم</p>
  </div>
  ${error && messages[error] ? `<p class="flash flash--err">${esc(messages[error])}</p>` : ''}
  <form method="post" action="/admin/login" class="form">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <label>اسم المستخدم
      <input type="text" name="username" autocomplete="username" required autofocus>
    </label>
    <label>كلمة المرور
      <input type="password" name="password" autocomplete="current-password" required>
    </label>
    <button class="btn btn--gold btn--block" type="submit">دخول</button>
  </form>
  <p class="login-card__back"><a href="/">← رجوع للموقع</a></p>
</main>
<script src="/js/admin.js" defer></script>
</body>
</html>`;
}

function layout({ settings, title, active, content, user }) {
  const items = [
    ['/admin', 'نظرة عامة', 'dashboard'],
    ['/admin/requests', 'طلبات العملاء', 'requests'],
    ['/admin/projects', 'المشروعات', 'projects'],
    ['/admin/content', 'الخدمات والمراحل', 'content'],
    ['/admin/testimonials', 'آراء العملاء', 'testimonials'],
    ['/admin/settings', 'إعدادات الموقع', 'settings']
  ];
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | لوحة التحكم</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="/img/favicon-64.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="stylesheet" href="/css/admin.css?v=2">
</head>
<body class="admin">
<header class="admin-bar">
  <div class="admin-bar__inner">
    <a class="admin-bar__brand" href="/admin">
      <img class="admin-bar__mark" src="/img/logo.jpg" width="939" height="782" alt="" aria-hidden="true" decoding="async">
      <span>${esc(settings.site_name)}</span>
    </a>
    <nav class="admin-nav" aria-label="قائمة اللوحة">
      ${items.map(([href, label, key]) => `<a href="${href}"${active === key ? ' class="is-active" aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <div class="admin-bar__actions">
      <a href="/" target="_blank" rel="noopener">الموقع ↗</a>
      <form method="post" action="/admin/logout" class="inline">
        <input type="hidden" name="csrf" value="${esc(user.csrf || '')}">
        <button type="submit" class="link-btn">خروج</button>
      </form>
    </div>
  </div>
</header>
<main class="admin-main">
${content}
</main>
<script src="/js/admin.js" defer></script>
</body>
</html>`;
}

function dashboard({ settings, csrf, user, counts, latest, flash }) {
  const content = `
<div class="page">
  <div class="page__head">
    <h1>نظرة عامة</h1>
    <p>أهلًا ${esc(user.username)} — ملخص حالة الموقع.</p>
  </div>
  ${flashBar(flash)}
  <div class="stats">
    <a class="stat" href="/admin/requests"><span class="stat__num">${counts.newRequests}</span><span class="stat__label">طلبات جديدة</span></a>
    <a class="stat" href="/admin/requests"><span class="stat__num">${counts.requests}</span><span class="stat__label">إجمالي الطلبات</span></a>
    <a class="stat" href="/admin/projects"><span class="stat__num">${counts.projects}</span><span class="stat__label">المشروعات</span></a>
    <a class="stat" href="/admin/testimonials"><span class="stat__num">${counts.testimonials}</span><span class="stat__label">الآراء</span></a>
  </div>

  <section class="panel">
    <div class="panel__head">
      <h2>آخر الطلبات</h2>
      <a class="btn btn--sm" href="/admin/requests">كل الطلبات</a>
    </div>
    ${
      latest.length
        ? `<table class="table">
            <thead><tr><th>الاسم</th><th>الهاتف</th><th>الخدمة</th><th>الحالة</th><th>التاريخ</th></tr></thead>
            <tbody>${latest
              .map(
                (row) => `<tr>
                  <td>${esc(row.name)}</td>
                  <td dir="ltr">${esc(row.phone)}</td>
                  <td>${esc(row.service || '—')}</td>
                  <td><span class="pill pill--${esc(row.status)}">${esc(STATUS_LABELS[row.status] || row.status)}</span></td>
                  <td>${esc(String(row.created_at).slice(0, 16).replace('T', ' '))}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table>`
        : `<p class="muted">لا توجد طلبات بعد. الطلبات الجديدة من نموذج الموقع هتظهر هنا.</p>`
    }
  </section>

  <section class="panel">
    <h2>مهام سريعة</h2>
    <div class="quick">
      <a class="quick__item" href="/admin/projects/new">+ إضافة مشروع</a>
      <a class="quick__item" href="/admin/settings">تعديل بيانات التواصل</a>
      <a class="quick__item" href="/admin/content">تعديل الخدمات</a>
      <a class="quick__item" href="/admin/testimonials">إضافة رأي عميل</a>
    </div>
  </section>
</div>`;
  return layout({ settings, title: 'نظرة عامة', active: 'dashboard', content, user: { ...user, csrf } });
}

function requestsPage({ settings, csrf, user, rows, flash }) {
  const content = `
<div class="page">
  <div class="page__head"><h1>طلبات العملاء</h1><p>كل طلب جاي من نموذج الموقع، محفوظ هنا.</p></div>
  ${flashBar(flash)}
  ${
    rows.length
      ? `<div class="requests">
          ${rows
            .map(
              (row) => `<article class="request">
                <div class="request__head">
                  <div>
                    <h2>${esc(row.name)}</h2>
                    <p class="muted" dir="ltr">${esc(row.phone)}</p>
                  </div>
                  <span class="pill pill--${esc(row.status)}">${esc(STATUS_LABELS[row.status] || row.status)}</span>
                </div>
                <dl class="request__meta">
                  <div><dt>الخدمة</dt><dd>${esc(row.service || '—')}</dd></div>
                  <div><dt>التاريخ</dt><dd>${esc(String(row.created_at).slice(0, 16).replace('T', ' '))}</dd></div>
                </dl>
                ${row.message ? `<p class="request__msg">${esc(row.message)}</p>` : ''}
                <div class="request__actions">
                  <a class="btn btn--sm" href="tel:${esc(row.phone.replace(/[^\d+]/g, ''))}">اتصال</a>
                  <a class="btn btn--sm" href="https://wa.me/${esc(row.phone.replace(/\D/g, ''))}" target="_blank" rel="noopener">واتساب</a>
                  <form method="post" action="/admin/requests/${row.id}/status" class="inline">
                    <input type="hidden" name="csrf" value="${esc(csrf)}">
                    <select name="status" aria-label="حالة الطلب">
                      ${Object.entries(STATUS_LABELS)
                        .map(([value, label]) => `<option value="${value}"${row.status === value ? ' selected' : ''}>${label}</option>`)
                        .join('')}
                    </select>
                    <button class="btn btn--sm" type="submit">حفظ الحالة</button>
                  </form>
                  <form method="post" action="/admin/requests/${row.id}/delete" class="inline" data-confirm="حذف الطلب نهائيًا؟">
                    <input type="hidden" name="csrf" value="${esc(csrf)}">
                    <button class="btn btn--sm btn--danger" type="submit">حذف</button>
                  </form>
                </div>
              </article>`
            )
            .join('')}
        </div>`
      : `<p class="muted">لا توجد طلبات بعد.</p>`
  }
</div>`;
  return layout({ settings, title: 'طلبات العملاء', active: 'requests', content, user: { ...user, csrf } });
}

function projectsPage({ settings, csrf, user, rows, flash }) {
  const content = `
<div class="page">
  <div class="page__head">
    <h1>المشروعات</h1>
    <p>أضف مشروعًا، ارفع صور الموقع، وحدد صورة الغلاف.</p>
    <a class="btn btn--gold" href="/admin/projects/new">+ مشروع جديد</a>
  </div>
  ${flashBar(flash)}
  ${
    rows.length
      ? `<table class="table table--projects">
          <thead><tr><th>الغلاف</th><th>الاسم</th><th>النوع</th><th>الرابط</th><th>منشور</th><th></th></tr></thead>
          <tbody>${rows
            .map(
              (row) => `<tr>
                <td>${row.cover ? `<img class="thumb" src="/uploads/${esc(row.cover)}" alt="">` : '<span class="muted">—</span>'}</td>
                <td><a href="/admin/projects/${row.id}">${esc(row.title)}</a></td>
                <td>${esc(row.kind || '—')}</td>
                <td class="muted" dir="ltr">/projects/${esc(row.slug)}</td>
                <td>${row.published ? '<span class="pill pill--done">نعم</span>' : '<span class="pill">لا</span>'}</td>
                <td class="actions">
                  <a class="btn btn--sm" href="/admin/projects/${row.id}">تعديل</a>
                  <a class="btn btn--sm" href="/projects/${esc(row.slug)}" target="_blank" rel="noopener">عرض</a>
                </td>
              </tr>`
            )
            .join('')}</tbody>
        </table>`
      : `<p class="muted">لا توجد مشروعات. ابدأ بإضافة مشروع.</p>`
  }
</div>`;
  return layout({ settings, title: 'المشروعات', active: 'projects', content, user: { ...user, csrf } });
}

function projectForm({ settings, csrf, user, project, gallery, flash }) {
  const isNew = !project;
  const p = project || { id: '', slug: '', title: '', kind: '', description: '', location: '', year: '', sort: 0, published: 1, cover: '' };
  const content = `
<div class="page">
  <div class="page__head">
    <h1>${isNew ? 'مشروع جديد' : 'تعديل المشروع'}</h1>
    <a class="back" href="/admin/projects">← كل المشروعات</a>
  </div>
  ${flashBar(flash)}

  <form class="panel form" method="post" action="${isNew ? '/admin/projects/new' : `/admin/projects/${p.id}`}">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <div class="grid-2">
      <label>اسم المشروع
        <input type="text" name="title" value="${esc(p.title)}" maxlength="120" required placeholder="مثال: فيلا سكنية — غرب 28">
      </label>
      <label>النوع
        <input type="text" name="kind" value="${esc(p.kind)}" maxlength="60" placeholder="أعمال خرسانية / أعمال مباني">
      </label>
      <label>الموقع
        <input type="text" name="location" value="${esc(p.location)}" maxlength="120" placeholder="اتركه فارغًا لو مش محدد">
      </label>
      <label>السنة
        <input type="text" name="year" value="${esc(p.year)}" maxlength="12" placeholder="مثال: 2026">
      </label>
      <label>الرابط (slug)
        <input type="text" name="slug" value="${esc(p.slug)}" maxlength="120" dir="ltr" placeholder="يُولَّد تلقائيًا">
      </label>
      <label>الترتيب
        <input type="number" name="sort" value="${Number(p.sort) || 0}" min="0" step="1">
      </label>
    </div>
    <label>الوصف
      <textarea name="description" rows="5" maxlength="3000" placeholder="وصف مختصر وصادق لمرحلة المشروع">${esc(p.description)}</textarea>
    </label>
    <label class="check">
      <input type="checkbox" name="published" value="1"${p.published ? ' checked' : ''}>
      <span>منشور على الموقع</span>
    </label>
    <button class="btn btn--gold" type="submit">${isNew ? 'إنشاء المشروع' : 'حفظ التعديلات'}</button>
  </form>

  ${
    isNew
      ? ''
      : `<section class="panel">
          <h2>صور المشروع</h2>
          <form class="form form--row" method="post" action="/admin/projects/${p.id}/upload" enctype="multipart/form-data">
            <input type="hidden" name="csrf" value="${esc(csrf)}">
            <label class="file">اختر صور (JPG / PNG / WebP، حتى 8 ميجا للصورة)
              <input type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple required>
            </label>
            <button class="btn btn--gold" type="submit">رفع الصور</button>
          </form>
          ${
            gallery.length
              ? `<div class="thumbs">${gallery
                  .map(
                    (name) => `<figure class="thumb-card${p.cover === name ? ' is-cover' : ''}">
                      <img src="/uploads/${esc(name)}" alt="">
                      ${p.cover === name ? '<figcaption class="thumb-card__tag">صورة الغلاف</figcaption>' : ''}
                      <div class="thumb-card__actions">
                        <form method="post" action="/admin/projects/${p.id}/cover" class="inline">
                          <input type="hidden" name="csrf" value="${esc(csrf)}">
                          <input type="hidden" name="filename" value="${esc(name)}">
                          <button class="btn btn--xs" type="submit">غلاف</button>
                        </form>
                        <form method="post" action="/admin/projects/${p.id}/image-delete" class="inline" data-confirm="حذف الصورة؟">
                          <input type="hidden" name="csrf" value="${esc(csrf)}">
                          <input type="hidden" name="filename" value="${esc(name)}">
                          <button class="btn btn--xs btn--danger" type="submit">حذف</button>
                        </form>
                      </div>
                    </figure>`
                  )
                  .join('')}</div>`
              : `<p class="muted">لا توجد صور بعد. ارفع صور من الموقع الحقيقي.</p>`
          }
        </section>

        <section class="panel panel--danger">
          <h2>حذف المشروع</h2>
          <p class="muted">حذف المشروع يمسح صوره أيضًا. لا يمكن الرجوع.</p>
          <form method="post" action="/admin/projects/${p.id}/delete" data-confirm="حذف المشروع نهائيًا؟">
            <input type="hidden" name="csrf" value="${esc(csrf)}">
            <button class="btn btn--danger" type="submit">حذف المشروع</button>
          </form>
        </section>`
  }
</div>`;
  return layout({ settings, title: isNew ? 'مشروع جديد' : p.title, active: 'projects', content, user: { ...user, csrf } });
}

function contentPage({ settings, csrf, user, services, features, steps, flash }) {
  const listEditor = (table, label, rows) => `
    <section class="panel" id="${table}">
      <h2>${label}</h2>
      ${rows
        .map(
          (row) => `<form class="item-row" method="post" action="/admin/content/${table}/${row.id}">
            <input type="hidden" name="csrf" value="${esc(csrf)}">
            <div class="item-row__fields">
              <input type="text" name="title" value="${esc(row.title)}" maxlength="140" aria-label="العنوان">
              <textarea name="description" rows="2" maxlength="600" aria-label="الوصف">${esc(row.description)}</textarea>
            </div>
            <div class="item-row__side">
              <input type="number" name="sort" value="${Number(row.sort) || 0}" min="0" aria-label="الترتيب">
              <label class="check check--sm"><input type="checkbox" name="visible" value="1"${row.visible ? ' checked' : ''}><span>ظاهر</span></label>
              <button class="btn btn--sm" type="submit">حفظ</button>
            </div>
            <button class="btn btn--xs btn--danger" type="submit" formaction="/admin/content/${table}/${row.id}/delete" onclick="return confirm('حذف العنصر؟')">حذف</button>
          </form>`
        )
        .join('')}
      <form class="item-row item-row--new" method="post" action="/admin/content/${table}/new">
        <input type="hidden" name="csrf" value="${esc(csrf)}">
        <div class="item-row__fields">
          <input type="text" name="title" maxlength="140" placeholder="عنوان جديد" required>
          <textarea name="description" rows="2" maxlength="600" placeholder="وصف مختصر"></textarea>
        </div>
        <div class="item-row__side">
          <input type="number" name="sort" value="0" min="0" aria-label="الترتيب">
          <label class="check check--sm"><input type="checkbox" name="visible" value="1" checked><span>ظاهر</span></label>
          <button class="btn btn--gold btn--sm" type="submit">إضافة</button>
        </div>
      </form>
    </section>`;

  const content = `
<div class="page">
  <div class="page__head"><h1>الخدمات والمراحل</h1><p>عدّل نصوص الخدمات ومميزات المكتب ومراحل العمل.</p></div>
  ${flashBar(flash)}
  ${listEditor('services', 'الخدمات', services)}
  ${listEditor('features', 'لماذا الراشد', features)}
  ${listEditor('steps', 'مراحل العمل', steps)}
</div>`;
  return layout({ settings, title: 'الخدمات والمراحل', active: 'content', content, user: { ...user, csrf } });
}

function settingsPage({ settings, csrf, user, flash }) {
  const field = (name, label, hint = '', type = 'text', rows = 3) => {
    const value = esc(settings[name] || '');
    if (type === 'textarea') {
      return `<label class="field-wide">${label}${hint ? `<span class="hint">${hint}</span>` : ''}
        <textarea name="${name}" rows="${rows}">${value}</textarea></label>`;
    }
    return `<label>${label}${hint ? `<span class="hint">${hint}</span>` : ''}
      <input type="${type}" name="${name}" value="${value}"></label>`;
  };

  const content = `
<div class="page">
  <div class="page__head"><h1>إعدادات الموقع</h1><p>النصوص وبيانات التواصل المستخدمة في كل صفحات الموقع.</p></div>
  ${flashBar(flash)}

  <form class="panel form" method="post" action="/admin/settings">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <h2>الهوية والنصوص</h2>
    <div class="grid-2">
      ${field('site_name', 'اسم المكتب')}
      ${field('site_short', 'الاسم المختصر (اللوجو)')}
      ${field('hero_kicker', 'سطر فوق العنوان الرئيسي')}
      ${field('hero_title', 'العنوان الرئيسي')}
      ${field('hero_subtitle', 'العبارة تحت العنوان')}
      ${field('hero_alt', 'وصف صورة الواجهة (alt)')}
    </div>
    ${field('meta_description', 'وصف الموقع لمحركات البحث', 'يظهر في نتائج جوجل، 150–160 حرف.', 'textarea', 2)}
    <h2>من نحن</h2>
    ${field('about_lead', 'الجملة التعريفية', '', 'textarea', 2)}
    ${field('about_text', 'نص التعريف', 'اترك سطرًا فاضيًا بين الفقرات.', 'textarea', 5)}
    ${field('vision_text', 'الرؤية', '', 'textarea', 2)}
    <div class="grid-2">
      ${field('owner_name', 'اسم صاحب المكتب')}
      ${field('owner_role', 'الصفة')}
    </div>
    ${field('owner_note', 'سطر عن صاحب المكتب', '', 'textarea', 2)}
    ${field('footer_note', 'عبارة الفوتر')}
    <h2>بيانات التواصل</h2>
    <div class="grid-2">
      ${field('phone1', 'رقم الهاتف الأول')}
      ${field('phone2', 'رقم الهاتف الثاني')}
      ${field('whatsapp', 'رقم واتساب (بصيغة دولية بدون +)', 'مثال: 201150598327')}
      ${field('email', 'البريد الإلكتروني (اختياري)')}
    </div>
    ${field('address', 'عنوان المكتب (اختياري)', 'لو فاضي، قسم الخريطة يعرض «العنوان هيُضاف قريبًا».', 'textarea', 2)}
    ${field('map_query', 'نص البحث في الخريطة (اختياري)', 'مثال: 10th of Ramadan City, Egypt')}
    ${field('hours', 'مواعيد العمل (اختياري)')}
    <h2>قسم الدعوة للتواصل</h2>
    <div class="grid-2">
      ${field('cta_title', 'عنوان القسم')}
      ${field('cta_text', 'نص القسم')}
    </div>
    <button class="btn btn--gold" type="submit">حفظ الإعدادات</button>
  </form>

  <form class="panel form" method="post" action="/admin/password">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <h2>تغيير كلمة المرور</h2>
    <div class="grid-2">
      <label>كلمة المرور الحالية<input type="password" name="current" autocomplete="current-password" required></label>
      <label>كلمة المرور الجديدة<span class="hint">10 حروف على الأقل</span><input type="password" name="next" autocomplete="new-password" minlength="10" required></label>
    </div>
    <button class="btn btn--dark" type="submit">تغيير كلمة المرور</button>
  </form>
</div>`;
  return layout({ settings, title: 'إعدادات الموقع', active: 'settings', content, user: { ...user, csrf } });
}

function testimonialsPage({ settings, csrf, user, rows, flash }) {
  const content = `
<div class="page">
  <div class="page__head">
    <h1>آراء العملاء</h1>
    <p>أضف رأي عميل حقيقي فقط. القسم يظهر على الموقع لما يكون فيه رأي منشور واحد على الأقل.</p>
  </div>
  ${flashBar(flash)}

  <form class="panel form" method="post" action="/admin/testimonials">
    <input type="hidden" name="csrf" value="${esc(csrf)}">
    <h2>إضافة رأي</h2>
    <div class="grid-2">
      <label>اسم العميل<input type="text" name="name" maxlength="80" required></label>
      <label>الصفة / المشروع<input type="text" name="role" maxlength="80" placeholder="مثال: مالك فيلا — غرب 28"></label>
    </div>
    <label>نص الرأي<textarea name="body" rows="3" maxlength="1200" required></textarea></label>
    <div class="grid-2">
      <label>التقييم
        <select name="rating">
          ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} نجوم</option>`).join('')}
        </select>
      </label>
      <label class="check check--inline"><input type="checkbox" name="published" value="1"><span>منشور على الموقع</span></label>
    </div>
    <button class="btn btn--gold" type="submit">إضافة الرأي</button>
  </form>

  ${
    rows.length
      ? rows
          .map(
            (row) => `<form class="panel form" method="post" action="/admin/testimonials/${row.id}">
              <input type="hidden" name="csrf" value="${esc(csrf)}">
              <div class="grid-2">
                <label>الاسم<input type="text" name="name" value="${esc(row.name)}" maxlength="80"></label>
                <label>الصفة<input type="text" name="role" value="${esc(row.role)}" maxlength="80"></label>
              </div>
              <label>النص<textarea name="body" rows="2" maxlength="1200">${esc(row.body)}</textarea></label>
              <div class="grid-2">
                <label>التقييم
                  <select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}"${Number(row.rating) === n ? ' selected' : ''}>${n} نجوم</option>`).join('')}</select>
                </label>
                <label class="check check--inline"><input type="checkbox" name="published" value="1"${row.published ? ' checked' : ''}><span>منشور</span></label>
              </div>
              <div class="row-actions">
                <button class="btn btn--sm" type="submit">حفظ</button>
                <button class="btn btn--sm btn--danger" type="submit" formaction="/admin/testimonials/${row.id}/delete" onclick="return confirm('حذف الرأي؟')">حذف</button>
              </div>
            </form>`
          )
          .join('')
      : `<p class="muted">لا توجد آراء. القسم مخفي من الموقع لحد ما تضيف رأي حقيقي.</p>`
  }
</div>`;
  return layout({ settings, title: 'آراء العملاء', active: 'testimonials', content, user: { ...user, csrf } });
}

module.exports = { login, dashboard, requestsPage, projectsPage, projectForm, contentPage, settingsPage, testimonialsPage };
