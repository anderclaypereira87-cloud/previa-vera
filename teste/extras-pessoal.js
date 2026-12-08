/* extras-pessoal.js — Vera Pessoal: guarda-roupa com os 5 looks novos + "Modo fácil" (letra grande, botão grande de falar, voz mais lenta).
 * Arquivo separado: não altera app.js nem chamada.js. Carregado depois deles em pessoal/index.html.
 * Looks: academia, pijama de cetim, praia, vestido de festa, vestido de verão (só na Pessoal).
 * Caminho para os clipes realistas: quando existirem, basta pôr em LOOKS o campo "video" (ex.: looks/look-pessoal-praia.mp4).
 */
(function () {
  'use strict';
  if (!document.body || document.body.dataset.mode !== 'pessoal') return;
  var LOOKS = [
    { id: 'padrao', nome: 'Padrão', img: 'vera.jpg' },
    { id: 'academia', nome: 'Academia', img: 'looks/look-pessoal-academia.webp' },
    { id: 'pijama-cetim', nome: 'Pijama de cetim', img: 'looks/look-pessoal-pijama-cetim.webp' },
    { id: 'praia', nome: 'Praia', img: 'looks/look-pessoal-praia.webp' },
    { id: 'vestido-festa', nome: 'Vestido de festa', img: 'looks/look-pessoal-vestido-festa.webp' },
    { id: 'vestido-verao', nome: 'Vestido de verão', img: 'looks/look-pessoal-vestido-verao.webp' }
  ];
  var LS_LOOK = 'vera_pessoal_look', LS_FACIL = 'vera_pessoal_modo_facil';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var css = document.createElement('style');
  css.textContent =
    '.xp-barra{display:flex;gap:8px;padding:6px 10px;overflow-x:auto;-webkit-overflow-scrolling:touch;border-bottom:1px solid rgba(255,255,255,.08)}' +
    '.xp-look{flex:none;width:58px;border:2px solid transparent;border-radius:12px;background:none;padding:0;color:#f4e9d8;font-size:11px;cursor:pointer}' +
    '.xp-look img{width:54px;height:72px;object-fit:cover;border-radius:10px;display:block}' +
    '.xp-look.on{border-color:#e6c27a}' +
    '.xp-facil-btn{flex:none;align-self:center;border:1px solid #e6c27a;border-radius:999px;background:rgba(230,194,122,.12);color:#ffe3ac;font-size:14px;padding:10px 14px;cursor:pointer}' +
    'body.xp-facil .msg{font-size:22px !important;line-height:1.45}' +
    'body.xp-facil .chip{font-size:19px !important;padding:12px 16px !important}' +
    'body.xp-facil textarea{font-size:22px !important}' +
    'body.xp-facil .xp-look{width:70px}body.xp-facil .xp-look img{width:66px;height:88px}' +
    'body.xp-facil #xpFalar{display:flex}' +
    '#xpFalar{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:150px;z-index:60;width:min(86vw,420px);height:78px;border-radius:42px;border:0;background:#e6c27a;color:#1b1408;font-size:28px;font-weight:700;align-items:center;justify-content:center;gap:12px;box-shadow:0 8px 30px rgba(0,0,0,.45)}' +
    '#xpFalar.ouvindo{background:#ff7a7a;color:#fff}';
  document.head.appendChild(css);

  // ---------- barra de looks ----------
  var barra = document.createElement('div'); barra.className = 'xp-barra'; barra.setAttribute('aria-label', 'Guarda-roupa da Vera');
  LOOKS.forEach(function (l) {
    var b = document.createElement('button'); b.className = 'xp-look'; b.dataset.look = l.id; b.title = l.nome;
    b.innerHTML = '<img class="xp-look-mini" src="../' + l.img + '" alt="' + l.nome + '"><span>' + l.nome + '</span>';
    b.onclick = function () { escolher(l.id); };
    barra.appendChild(b);
  });
  var facilBtn = document.createElement('button'); facilBtn.className = 'xp-facil-btn'; facilBtn.id = 'xpFacilBtn';
  barra.appendChild(facilBtn);
  var topo = document.querySelector('.top');
  if (topo && topo.parentNode) topo.parentNode.insertBefore(barra, topo.nextSibling);

  function lookAtual() { var id = get(LS_LOOK) || 'padrao'; return LOOKS.filter(function (l) { return l.id === id; })[0] || LOOKS[0]; }
  function aplicarLook() {
    var l = lookAtual();
    var f = document.getElementById('foto'); if (f) f.src = '../' + l.img;
    Array.prototype.forEach.call(barra.querySelectorAll('.xp-look'), function (b) { b.classList.toggle('on', b.dataset.look === l.id); });
  }
  function escolher(id) { set(LS_LOOK, id); aplicarLook(); }
  // o app troca a foto no início; reaplica o look escolhido depois
  setTimeout(aplicarLook, 300); setTimeout(aplicarLook, 1500);

  // A chamada de vídeo desenha ../vera.jpg. Troca a imagem carregada pela do look escolhido (sem mexer no chamada.js).
  var SrcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    get: function () { return SrcDesc.get.call(this); },
    set: function (v) {
      var l = lookAtual();
      if (l.id !== 'padrao' && /(^|\/)vera\.jpg(\?|$)/.test(String(v)) && !this.classList.contains('xp-look-mini')) v = String(v).replace(/vera\.jpg/, l.img);
      SrcDesc.set.call(this, v);
    }
  });

  // ---------- modo fácil ----------
  var falar = document.createElement('button'); falar.id = 'xpFalar'; falar.innerHTML = '🎙️ <span>Toque para falar</span>';
  document.body.appendChild(falar);
  falar.onclick = function () {
    var mic = document.getElementById('mic');
    if (mic) mic.click(); // o estado do botão acompanha o do microfone (observador abaixo)
  };
  (function () {
    var mic = document.getElementById('mic'); if (!mic) return;
    function sync() { var on = mic.classList.contains('ouvindo'); falar.classList.toggle('ouvindo', on); falar.querySelector('span').textContent = on ? 'Pode falar… (toque para parar)' : 'Toque para falar'; }
    new MutationObserver(sync).observe(mic, { attributes: true, attributeFilter: ['class'] }); sync();
  })();
  function facilLigado() { return get(LS_FACIL) === '1'; }
  function aplicarFacil() {
    document.body.classList.toggle('xp-facil', facilLigado());
    facilBtn.textContent = facilLigado() ? '🔠 Modo fácil: ligado' : '🔠 Modo fácil';
    facilBtn.setAttribute('aria-pressed', facilLigado() ? 'true' : 'false');
  }
  facilBtn.onclick = function () { set(LS_FACIL, facilLigado() ? '0' : '1'); aplicarFacil(); };
  aplicarFacil();

  // voz mais lenta no modo fácil
  function embrulhar() {
    var VT = window.VeraTeste;
    if (!VT || VT.__xpFacil || typeof VT.ritmoVoz !== 'function') return;
    var orig = VT.ritmoVoz;
    VT.ritmoVoz = function () { var r = orig.apply(this, arguments); return facilLigado() ? Math.min(r, 0.8) : r; };
    VT.__xpFacil = true;
  }
  embrulhar(); document.addEventListener('vera-pronta', embrulhar); setTimeout(embrulhar, 1000);
})();
