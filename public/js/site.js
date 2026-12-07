(function () {
  'use strict';

  var header = document.getElementById('site-header');
  var toggle = document.querySelector('.nav-toggle');
  var body = document.body;

  // Sticky header shadow
  if (header) {
    var onScroll = function () {
      if (window.scrollY > 8) header.classList.add('is-scrolled');
      else header.classList.remove('is-scrolled');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Mobile navigation
  if (toggle) {
    toggle.addEventListener('click', function () {
      var open = body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    });

    document.addEventListener('click', function (event) {
      if (!body.classList.contains('nav-open')) return;
      var nav = document.getElementById('site-nav');
      if (nav && (nav.contains(event.target) || toggle.contains(event.target))) return;
      body.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
    });

    window.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && body.classList.contains('nav-open')) {
        body.classList.remove('nav-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // Reveal on scroll
  var targets = document.querySelectorAll('.section__head, .service-card, .project-card, .step, .feature, .quote, .about__media, .about__body, .contact-card, .service-row');
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  targets.forEach(function (node) {
    node.classList.add('reveal');
  });
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  targets.forEach(function (node) {
    observer.observe(node);
  });

  // Safety net: never leave content invisible if the observer misses an element.
  window.setTimeout(function () {
    targets.forEach(function (node) {
      node.classList.add('is-in');
    });
  }, 2200);
})();
