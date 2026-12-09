/* sw.js — guarda a "casca" do app para abrir rápido. Nunca guarda respostas do servidor (dados). */
var V = 'vera-app-v3';
var CASCA = ['./', 'gestora', 'recepcao', 'chamar', 'base.css', 'config.js', 'voz.js', 'comum.js', 'avatar.js', 'gestora.js', 'recepcao.js', 'clinica.js', 'img/vera-rosto.jpg', 'img/icone-192.png', 'manifest.webmanifest'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(CASCA); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API e outros sites: direto na rede
  e.respondWith(fetch(e.request).then(function (r) { var cp = r.clone(); caches.open(V).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request); }));
});