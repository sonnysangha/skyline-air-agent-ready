/* Promo banner, injected after load */
window.addEventListener('load', function () {
  setTimeout(function () {
    var b = document.createElement('div');
    b.className = 'promo';
    b.textContent = 'Winter sale: up to 30% off flights to Europe. Book by 31 December.';
    var main = document.querySelector('main');
    main.parentNode.insertBefore(b, document.querySelector('.hero'));
  }, 1200);
});
