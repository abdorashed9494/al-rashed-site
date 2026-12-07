(function () {
  'use strict';

  // Confirmation dialogs for destructive admin actions (CSP-safe: no inline handlers).
  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-confirm]');
    if (!trigger) return;
    if (!window.confirm(trigger.getAttribute('data-confirm'))) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
})();
