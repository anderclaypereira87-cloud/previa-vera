/* documento.js — Vera Pessoal: "📄 Ler documento".
 * O dono mostra um documento (RG, receita, recibo...) à câmera de trás do celular; a Vera lê e FALA o que leu.
 * - Câmera traseira (getUserMedia chamado direto no toque). Sem permissão: usa o seletor de foto do celular (input capture).
 * - A foto é reduzida (máx. 1024 px, JPEG ~0,7), vai para o servidor (POST /ler-documento) e é descartada. Nada é guardado:
 *   nem a imagem, nem o conteúdo (no histórico do servidor entra só "[documento lido: tipo]").
 * - Números de documento (CPF, RG...) são falados só pelos últimos dígitos, a menos que o dono toque em "Dizer o número completo".
 * - Funciona na tela normal e dentro da chamada de vídeo. */
(function () {
  'use strict';
  function pronto(fn) { if (window.VeraTeste && window.VeraTeste.pronto) fn(window.VeraTeste); else document.addEventListener('vera-pronta', function () { fn(window.VeraTeste); }, { once: true }); }
  pronto(function (VT) {
    if (!VT.PESSOAL) return;
    var $ = function (s) { return document.querySelector(s); };
    var css = document.createElement('style');
    css.textContent =
      '.xp-doc{display:block;margin:6px 10px;width:calc(100% - 20px);border:0;border-radius:16px;padding:14px 16px;background:#e6c27a;color:#1b1408;font-size:19px;font-weight:700;cursor:pointer}' +
      'body.xp-facil .xp-doc{font-size:26px;padding:20px 16px}' +
      '#docov{position:fixed;inset:0;z-index:85;background:#05070d;color:#f6efe3;display:flex;flex-direction:column}#docov[hidden]{display:none}' +
      '#docov .d-topo{display:flex;align-items:center;justify-content:space-between;padding:calc(10px + env(safe-area-inset-top)) 14px 10px;font-size:19px}' +
      '#docov .d-x{width:46px;height:46px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:22px}' +
      '#docov .d-corpo{flex:1;min-height:0;position:relative;display:flex;flex-direction:column;align-items:center;overflow:auto}' +
      '#docov video{width:100%;flex:1;min-height:0;object-fit:cover;background:#000}' +
      '#docov .d-msg{padding:12px 16px;font-size:18px;line-height:1.4;text-align:center}' +
      '#docov .d-res{width:100%;padding:0 14px 8px;box-sizing:border-box}' +
      '#docov .d-tipo{font-weight:700;color:#e6c27a;font-size:18px;margin:4px 0}' +
      '#docov pre{white-space:pre-wrap;word-break:break-word;font-size:17px;line-height:1.45;font-family:inherit;margin:0;background:rgba(255,255,255,.07);border-radius:12px;padding:10px 12px}' +
      '#docov .d-botoes{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:10px 14px calc(16px + env(safe-area-inset-bottom))}' +
      '#docov .d-b{flex:1 1 140px;border:0;border-radius:16px;padding:16px 12px;font-size:19px;font-weight:700;background:rgba(255,255,255,.16);color:#fff;text-align:center;cursor:pointer;display:block}' +
      '#docov .d-b.pri{background:#e6c27a;color:#1b1408;flex-basis:100%;font-size:22px;padding:20px}' +
      '#docov [hidden]{display:none !important}' ;
    document.head.appendChild(css);

    /* ---------- tela ---------- */
    var ov = document.createElement('div'); ov.id = 'docov'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Ler documento');
    ov.innerHTML = '<div class="d-topo"><b>📄 Ler documento</b><button class="d-x" id="dFechar" aria-label="Fechar">✕</button></div>' +
      '<div class="d-corpo"><video id="dVid" playsinline muted autoplay></video><div class="d-msg" id="dMsg"></div>' +
      '<div class="d-res" id="dRes" hidden><div class="d-tipo" id="dTipo"></div><pre id="dTexto"></pre></div></div>' +
      '<div class="d-botoes">' +
      '<button class="d-b pri" id="dFoto">📸 Fotografar</button>' +
      '<label class="d-b" id="dTirar" hidden>📷 Tirar foto<input type="file" accept="image/*" capture="environment" hidden></label>' +
      '<label class="d-b" id="dGaleria" hidden>🖼️ Escolher da galeria<input type="file" accept="image/*" hidden></label>' +
      '<button class="d-b" id="dOuvir" hidden>🔊 Ouvir de novo</button>' +
      '<button class="d-b" id="dCompleto" hidden>🔢 Dizer o número completo</button>' +
      '<button class="d-b" id="dOutro" hidden>📄 Ler outro</button></div>';
    document.body.appendChild(ov);
    var vid = $('#dVid'), msgEl = $('#dMsg'), resEl = $('#dRes');
    var aberto = false, stream = null, estadoDoc = 'camera', ultimaImg = null, ultimaFala = '', completoJa = false, emChamada = false, camEstava = false, seq = 0;

    function msg(t) { msgEl.textContent = t || ''; }
    function mostrar(estado) {
      estadoDoc = estado;
      var cam = estado === 'camera', semCam = cam && !stream;
      vid.hidden = !(cam && stream); $('#dFoto').hidden = !(cam && stream);
      resEl.hidden = estado !== 'resultado';
      $('#dOuvir').hidden = $('#dOutro').hidden = estado !== 'resultado';
      $('#dCompleto').hidden = estado !== 'resultado' || completoJa;
      $('#dTirar').hidden = $('#dGaleria').hidden = !semCam;
    }
    function pararCamera() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; vid.srcObject = null; }

    function iniciarCamera() {
      var meu = ++seq; msg('Abrindo a câmera…'); mostrar('camera');
      var p;
      try { p = navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
      catch (e) { semCamera(e); return; }
      p.then(function (s) {
        if (!aberto || meu !== seq) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s; vid.srcObject = s; var pl = vid.play(); if (pl && pl.catch) pl.catch(function () {});
        msg('Aponte a câmera para o documento, com boa luz e sem reflexo. Depois toque em Fotografar.'); mostrar('camera');
      }).catch(function (e) { if (aberto && meu === seq) semCamera(e); });
    }
    function semCamera(e) {
      stream = null;
      var n = (e && e.name) || '';
      msg(n === 'NotAllowedError' || n === 'SecurityError'
        ? 'A câmera está bloqueada neste site. Toque em "Tirar foto" para usar a câmera do celular, ou libere a câmera no cadeado 🔒 ao lado do endereço.'
        : 'Não consegui abrir a câmera aqui. Toque em "Tirar foto" para usar a câmera do celular, ou escolha uma foto da galeria.');
      mostrar('camera');
    }

    /* ---------- imagem: reduz e descarta ---------- */
    function reduzir(fonte, w, h) {
      var esc = Math.min(1, 1024 / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * esc)); c.height = Math.max(1, Math.round(h * esc));
      c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height);
      var d = c.toDataURL('image/jpeg', 0.7).split(',')[1]; c.width = c.height = 1; return d;
    }
    function capturar() {
      if (!stream || !vid.videoWidth) { msg('A câmera ainda está abrindo. Espere um instante e toque de novo.'); return; }
      var b64 = reduzir(vid, vid.videoWidth, vid.videoHeight); pararCamera(); enviar(b64, false);
    }
    function doArquivo(f) {
      if (!f) return;
      pararCamera(); msg('Preparando a foto…'); mostrar('lendo');
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () { try { var b64 = reduzir(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(url); enviar(b64, false); } catch (e) { URL.revokeObjectURL(url); msg('Não consegui preparar essa foto. Tente outra.'); mostrar('camera'); } };
      im.onerror = function () { URL.revokeObjectURL(url); msg('Esse formato de foto não abre aqui. Tente tirar a foto de novo.'); mostrar('camera'); };
      im.src = url;
    }

    /* ---------- servidor ---------- */
    function urlServidor() { try { return (window.VeraCerebro && VeraCerebro.url && VeraCerebro.url()) || ''; } catch (e) { return ''; } }
    function enviar(b64, completo) {
      ultimaImg = b64; completoJa = !!completo; resEl.hidden = true; mostrar('lendo'); msg('📄 Lendo o documento… (alguns segundos)');
      var url = urlServidor(); if (!url) { falha('A Vera ainda não está ligada ao servidor. Tente de novo mais tarde.'); return; }
      var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 40000);
      fetch(url + '/ler-documento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ac.signal, body: JSON.stringify({ imagem: { mime: 'image/jpeg', data: b64 }, completo: !!completo }) })
        .then(function (r) { clearTimeout(to); return r.json().catch(function () { return {}; }).then(function (j) { return { st: r.status, j: j }; }); })
        .then(function (x) {
          if (!aberto) return;
          if (x.st === 429 && x.j && x.j.erro === 'limite_diario') { falha('O limite de leituras de hoje acabou. Tente amanhã.'); return; }
          if (x.st === 429) { falha('Muitas leituras em pouco tempo. Espere um minuto e tente de novo.'); return; }
          if (x.st === 503) { falha('A inteligência está sem cota por agora. Tente mais tarde.'); return; }
          if (x.st !== 200 || !x.j || !x.j.fala) { falha('Não consegui ler agora (erro ' + x.st + '). Tente de novo com mais luz.'); return; }
          resultado(x.j);
        })
        .catch(function (e) { clearTimeout(to); if (aberto) falha(e && e.name === 'AbortError' ? 'A leitura demorou demais. Tente de novo.' : 'Sem conexão com a internet. Confira o sinal e tente de novo.'); });
    }
    function falha(t) { ultimaImg = null; msg(t); mostrar('camera'); $('#dOutro').hidden = false; }
    function resultado(j) {
      ultimaFala = j.fala; msg(j.legivel === false ? 'A foto não ficou boa. Veja o que deu para ler e, se precisar, tire outra.' : (j.completo ? 'Leitura com o número completo.' : 'Números de documento aparecem só pelos últimos dígitos.'));
      $('#dTipo').textContent = 'Documento: ' + (j.tipo || 'documento'); $('#dTexto').textContent = (j.fala || '') + (j.texto ? '\n\n— Texto lido —\n' + j.texto : '');
      mostrar('resultado');
      try { if (!j.completo) VT.registrar('vera', '📄 Documento lido: ' + (j.tipo || 'documento') + ' (o conteúdo não fica guardado)'); } catch (e) {}
      falar(j.fala);
    }
    function falar(texto) {
      if (!texto) return;
      if (emChamada && window.VeraChamada && VeraChamada.falar) { VeraChamada.falar(texto, 'neutra'); return; }
      if (VT.somDesligado && VT.somDesligado()) { msg('🔇 O som está desligado. Toque no 🔊 para ouvir. O texto lido está na tela.'); return; }
      try {
        speechSynthesis.cancel(); VT.pararVoz && VT.pararVoz();
        var txt = VT.paraFala ? VT.paraFala(texto) : texto;
        var opts = { voz: VT.escolherVoz && VT.escolherVoz(), rate: VT.ritmoVoz ? VT.ritmoVoz() : 1 };
        if (window.VeraVoz) window.VeraVoz.falar(txt, opts).then(function (ok) { if (!ok && aberto) msg('🔇 A voz não tocou neste aparelho. O texto lido está na tela.'); });
        else { var u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; if (opts.voz) u.voice = opts.voz; speechSynthesis.speak(u); }
      } catch (e) {}
    }

    /* ---------- abrir / fechar ---------- */
    function abrir() {
      if (aberto) return; aberto = true; ultimaImg = null; ultimaFala = ''; completoJa = false;
      emChamada = !!(window.VeraChamada && VeraChamada.ligada && VeraChamada.ligada());
      try { speechSynthesis.cancel(); } catch (e) {}
      if (emChamada){ try { camEstava = VeraChamada.pausarCamera(); VeraChamada.pausarEscuta(); } catch (e) { camEstava = false; } } else camEstava = false;
      ov.hidden = false; resEl.hidden = true; iniciarCamera();   // getUserMedia direto no toque
    }
    function fechar() {
      if (!aberto) return; aberto = false; seq++; pararCamera(); ultimaImg = null; ultimaFala = ''; ov.hidden = true; resEl.hidden = true; $('#dTexto').textContent = '';
      try { speechSynthesis.cancel(); } catch (e) {}
      if (emChamada) { try { VeraChamada.retomar(camEstava); } catch (e) {} }
      emChamada = false;
    }
    $('#dFechar').onclick = fechar;
    $('#dFoto').onclick = capturar;
    $('#dOuvir').onclick = function () { falar(ultimaFala); };
    $('#dCompleto').onclick = function () { if (ultimaImg) enviar(ultimaImg, true); };
    $('#dOutro').onclick = function () { ultimaImg = null; $('#dTexto').textContent = ''; iniciarCamera(); };
    $('#dTirar input').onchange = function () { var f = this.files && this.files[0]; this.value = ''; doArquivo(f); };
    $('#dGaleria input').onchange = function () { var f = this.files && this.files[0]; this.value = ''; doArquivo(f); };

    /* ---------- botão grande na tela principal ---------- */
    var b = document.createElement('button'); b.className = 'xp-doc'; b.id = 'btnDoc'; b.type = 'button'; b.textContent = '📄 Ler documento';
    b.setAttribute('aria-label', 'Ler um documento mostrado à câmera');
    b.onclick = function () { var p = $('#pin'); if (p && p.classList.contains('open')) return; abrir(); };
    var chips = $('.chips'); if (chips && chips.parentNode) chips.parentNode.insertBefore(b, chips); else document.body.appendChild(b);

    window.VeraDocumento = { abrir: abrir, fechar: fechar, aberto: function () { return aberto; }, mascarar: null };
  });
})();
