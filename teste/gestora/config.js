/* config.js — endereço do cérebro da Vera. Em produção e no teste: o vera-cerebro. ?api= só vale em localhost (teste no computador). */
(function () {
  var PROD = 'https://vera-cerebro.aps-audio.workers.dev';
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var q = new URLSearchParams(location.search).get('api');
  window.VERA_API = (local && q) ? q.replace(/\/+$/, '') : PROD;
  window.VeraCerebro = { url: function () { return window.VERA_API; }, configurado: true, pessoal: true };
  if ('serviceWorker' in navigator && !local) { window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); }); }
})();