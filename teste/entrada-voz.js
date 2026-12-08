/* entrada-voz.js — "ouvir" a pessoa, de um jeito que funciona em qualquer celular.
 * 1) Tenta o reconhecimento de voz do navegador (SpeechRecognition: Chrome/Edge no Android).
 * 2) Se ele não existir (iPhone/Safari, navegador dentro de app, Firefox) ou falhar, grava o áudio (getUserMedia + MediaRecorder),
 *    para sozinho depois de ~1,5 s de silêncio (ou em 30 s, ou quando a pessoa toca de novo) e manda para o servidor (POST /ouvir),
 *    que transcreve com o Gemini. O áudio não é guardado em lugar nenhum.
 * Regras: a escuta SÓ começa por um toque da pessoa (getUserMedia é chamado direto no toque) e termina sozinha.
 *   Nunca reinicia sozinha em caso de erro ou silêncio, e nunca escuta enquanto a Vera fala.
 * Também cria uma área pequena de diagnóstico (botão 🩺): erros, passos da escuta e quantas vezes a página carregou.
 * API: VeraOuvir.iniciar({ aoEstado(e), aoParcial(t), aoTexto(t), aoVazio(), aoErro(msg), auto }) -> { parar(), cancelar(), ativo() } ou null */
(function () {
  'use strict';
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var AC = window.AudioContext || window.webkitAudioContext;
  var MAX_MS = 30000, SILENCIO_MS = 1500, SEM_FALA_MS = 7000;
  var LS_MODO = 'vera_voz_modo'; // 'auto' | 'gravar'
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) {} return null; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---------- diagnóstico ---------- */
  var cargas = (parseInt(ss('vera_cargas') || '0', 10) || 0) + 1; ss('vera_cargas', String(cargas));
  var inicioPagina = Date.now(), LOG = [], painel = null, pre = null;
  function hora() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }
  function diag(msg) {
    LOG.push(hora() + ' ' + msg); if (LOG.length > 16) LOG.shift();
    window.__veraDiag = LOG.slice(); if (pre) desenhar();
  }
  function desenhar() {
    var modo = ls(LS_MODO) === 'gravar' ? 'sempre gravar' : 'automático';
    pre.textContent = 'páginas carregadas nesta sessão: ' + cargas + ' · aberta há ' + Math.round((Date.now() - inicioPagina) / 1000) + ' s\n' +
      'reconhecimento do navegador: ' + (SR ? 'existe' : 'não existe') + ' · gravador: ' + (window.MediaRecorder ? 'existe' : 'não existe') + ' · voz: ' + modo + '\n' + LOG.join('\n');
  }
  function criarPainel() {
    if (painel || !document.body) return;
    var b = document.createElement('button'); b.id = 'vdiagBtn'; b.type = 'button'; b.textContent = '🩺'; b.setAttribute('aria-label', 'Diagnóstico do microfone');
    b.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:90;width:30px;height:30px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:15px;opacity:.55;padding:0';
    painel = document.createElement('div'); painel.id = 'vdiag'; painel.hidden = true;
    painel.style.cssText = 'position:fixed;left:6px;right:6px;bottom:42px;z-index:90;max-height:40vh;overflow:auto;background:rgba(10,12,20,.94);color:#cfe;border:1px solid #456;border-radius:10px;padding:8px;font:11px/1.35 monospace';
    pre = document.createElement('pre'); pre.style.cssText = 'margin:0;white-space:pre-wrap;word-break:break-word'; painel.appendChild(pre);
    var m = document.createElement('button'); m.type = 'button'; m.style.cssText = 'margin-top:6px;font-size:12px;padding:6px 10px';
    function rotulo() { m.textContent = ls(LS_MODO) === 'gravar' ? 'Voz: sempre gravar (tocar para voltar ao automático)' : 'Voz: automático (tocar para sempre gravar)'; }
    m.onclick = function () { ls(LS_MODO, ls(LS_MODO) === 'gravar' ? 'auto' : 'gravar'); rotulo(); desenhar(); }; rotulo(); painel.appendChild(m);
    b.onclick = function () { painel.hidden = !painel.hidden; if (!painel.hidden) desenhar(); };
    document.body.appendChild(b); document.body.appendChild(painel);
  }
  if (document.body) criarPainel(); else document.addEventListener('DOMContentLoaded', criarPainel);
  window.addEventListener('error', function (e) { diag('erro de script: ' + String(e.message || '').slice(0, 120)); });
  window.addEventListener('unhandledrejection', function (e) { diag('promessa rejeitada: ' + String((e.reason && e.reason.message) || e.reason || '').slice(0, 120)); });
  diag('página carregada (' + cargas + 'ª nesta sessão)');
  if (cargas >= 6) diag('ATENÇÃO: a página carregou ' + cargas + ' vezes: pode haver um ciclo de recarregamento');

  /* ---------- utilidades ---------- */
  var DENTRO_DE_APP = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|GrokBot|; wv\)/i.test(navigator.userAgent || '');
  function msgPermissao() {
    return 'O microfone está bloqueado para este site. Toque no cadeado 🔒 ao lado do endereço, escolha Permissões e permita o Microfone. Depois toque no 🎙️ de novo.' +
      (DENTRO_DE_APP ? ' Se você abriu por dentro de outro app (WhatsApp, Instagram…), toque nos três pontinhos ⋮ e escolha “Abrir no Chrome” (ou “Abrir no Safari”).' : '');
  }
  function msgDeErroGum(e) {
    var n = (e && e.name) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return msgPermissao();
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'Não achei nenhum microfone neste aparelho.';
    if (n === 'NotReadableError' || n === 'TrackStartError') return 'Outro app está usando o microfone. Feche os outros apps e tente de novo.';
    return 'Não consegui abrir o microfone (' + (n || 'erro') + '). Você pode escrever a mensagem.';
  }
  function urlServidor() { try { return (window.VeraCerebro && window.VeraCerebro.url && window.VeraCerebro.url()) || ''; } catch (e) { return ''; } }
  function assincrono(fn) { setTimeout(fn, 0); }

  var atual = null;

  /* ---------- API ---------- */
  function iniciar(o) {
    o = o || {};
    var nada = function () {};
    var cb = { aoEstado: o.aoEstado || nada, aoParcial: o.aoParcial || nada, aoTexto: o.aoTexto || nada, aoVazio: o.aoVazio || nada, aoErro: o.aoErro || nada };
    if (atual) { diag('pedido ignorado: já está ouvindo'); return null; }
    if (o.auto && window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) { diag('não escuto: a Vera está falando'); return null; }
    var fim = false, ctrl, parar = nada, cancelar = nada;
    function terminar() { if (fim) return false; fim = true; if (atual === ctrl) atual = null; return true; }
    function erro(m) { if (terminar()) assincrono(function () { diag('erro: ' + m.slice(0, 90)); cb.aoErro(m); }); }
    function vazio() { if (terminar()) assincrono(function () { diag('sem fala captada'); cb.aoVazio(); }); }
    function texto(t) { if (terminar()) assincrono(function () { diag('texto recebido (' + t.length + ' letras)'); cb.aoTexto(t); }); }
    ctrl = { parar: function () { parar(); }, cancelar: function () { cancelar(); if (terminar()) diag('escuta cancelada'); }, ativo: function () { return !fim; } };
    atual = ctrl;
    var modo = ls(LS_MODO) === 'gravar' || ss('vera_sr_ruim') === '1' ? 'gravar' : 'auto';

    function viaGravador(motivo) {
      diag('gravador (motivo: ' + motivo + ')');
      var gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
      if (!gum || !window.MediaRecorder) { erro('Este navegador não consegue gravar a voz. Abra no Chrome (Android) ou no Safari (iPhone), ou escreva a mensagem.'); return; }
      var ctx = null, stream = null, mr = null, chunks = [], falou = false, ultimoVoz = 0, t0 = Date.now(), timer = null, descartar = false, parado = false;
      try { if (AC) { ctx = new AC(); if (ctx.resume) ctx.resume(); } } catch (e) { ctx = null; }
      var limpar = function () { clearInterval(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; try { if (ctx && ctx.close) ctx.close(); } catch (e) {} ctx = null; };
      var pararGrav = function () { if (parado) return; parado = true; clearInterval(timer); try { if (mr && mr.state !== 'inactive') mr.stop(); else limpar(); } catch (e) { limpar(); } };
      parar = pararGrav;
      cancelar = function () { descartar = true; pararGrav(); limpar(); };
      // getUserMedia direto no toque (exigência do iPhone)
      var p; try { p = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { erro(msgDeErroGum(e)); return; }
      p.then(function (s) {
        if (fim) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s; diag('microfone aberto');
        var tipos = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'], tipo = '';
        for (var i = 0; i < tipos.length; i++) { if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(tipos[i])) { tipo = tipos[i]; break; } }
        try { mr = tipo ? new MediaRecorder(s, { mimeType: tipo, audioBitsPerSecond: 32000 }) : new MediaRecorder(s); } catch (e) { limpar(); erro('Não consegui gravar neste navegador. Escreva a mensagem.'); return; }
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          limpar(); if (descartar || fim) return;
          var blob = new Blob(chunks, { type: (mr && mr.mimeType) || tipo || 'audio/webm' }); chunks = [];
          if (!falou || blob.size < 1200) { vazio(); return; }
          cb.aoEstado('transcrevendo'); diag('áudio gravado: ' + Math.round(blob.size / 1024) + ' KB, enviando');
          enviar(blob);
        };
        // detector de silêncio
        var analyser = null, buf = null;
        if (ctx) { try { var src = ctx.createMediaStreamSource(s); analyser = ctx.createAnalyser(); analyser.fftSize = 1024; src.connect(analyser); buf = new Uint8Array(analyser.fftSize); } catch (e) { analyser = null; } }
        var piso = 0, n = 0, acima = 0;
        mr.start(500); cb.aoEstado('ouvindo'); diag('gravando'); t0 = Date.now();
        timer = setInterval(function () {
          var agora = Date.now(), dur = agora - t0;
          if (analyser) {
            analyser.getByteTimeDomainData(buf); var soma = 0; for (var k = 0; k < buf.length; k++) { var v = (buf[k] - 128) / 128; soma += v * v; }
            var rms = Math.sqrt(soma / buf.length);
            if (dur < 500) { piso = Math.max(piso, rms); n++; }
            else { var lim = Math.max(0.018, Math.min(piso * 2.5, 0.05)); /* teto: se a pessoa já falava na calibração, isso não conta como ruído de fundo */ if (rms > lim) { acima++; if (acima >= 2) { falou = true; ultimoVoz = agora; } } else acima = 0; }
          } else { falou = true; ultimoVoz = agora; } // sem analisador: só o toque (ou 30 s) encerra
          if (falou && analyser && agora - ultimoVoz > SILENCIO_MS) { diag('silêncio: parei de gravar'); pararGrav(); }
          else if (!falou && dur > SEM_FALA_MS) { diag('ninguém falou: parei'); pararGrav(); }
          else if (dur > MAX_MS) { diag('limite de 30 s'); pararGrav(); }
        }, 80);
      }).catch(function (e) { diag('getUserMedia falhou: ' + ((e && e.name) || e)); limpar(); erro(msgDeErroGum(e)); });
    }

    function enviar(blob) {
      var url = urlServidor();
      if (!url) { erro('A Vera ainda não está ligada ao servidor de voz. Escreva a mensagem.'); return; }
      var fr = new FileReader();
      fr.onerror = function () { erro('Não consegui preparar o áudio. Tente de novo.'); };
      fr.onload = function () {
        var b64 = String(fr.result).split(',')[1] || '', mime = (blob.type || 'audio/webm').split(';')[0];
        var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 20000);
        fetch(url + '/ouvir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: { mime: mime, data: b64 } }), signal: ac.signal })
          .then(function (r) { clearTimeout(to); return r.json().catch(function () { return {}; }).then(function (j) { return { st: r.status, j: j }; }); })
          .then(function (x) {
            if (fim) return;
            if (x.st === 429) { erro('Muitos pedidos de voz em pouco tempo. Espere um minuto e tente de novo.'); return; }
            if (x.st === 503) { erro('A inteligência está sem cota por agora. Escreva a mensagem ou tente mais tarde.'); return; }
            if (x.st !== 200) { erro('Não consegui entender o áudio agora (erro ' + x.st + '). Toque e tente de novo, ou escreva.'); return; }
            var t = String((x.j && x.j.texto) || '').trim();
            if (t.length < 2) vazio(); else texto(t);
          })
          .catch(function (e) { clearTimeout(to); erro(e && e.name === 'AbortError' ? 'A internet demorou demais para entender o áudio. Tente de novo.' : 'Sem conexão com a internet. Confira o sinal e tente de novo.'); });
      };
      fr.readAsDataURL(blob);
    }

    function viaNavegador() {
      var r, final = '', parcial = '', erroSR = null, comecou = false, encerrou = false, tIni = Date.now();
      try { r = new SR(); } catch (e) { diag('SpeechRecognition não abriu'); ss('vera_sr_ruim', '1'); viaGravador('SR indisponível'); return; }
      r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
      var vigia = setTimeout(function () { if (!comecou && !fim) { diag('SR não começou em 4 s'); desistir('sem início'); } }, 4000);
      var teto = setTimeout(function () { try { r.stop(); } catch (e) {} }, MAX_MS);
      function soltar() { clearTimeout(vigia); clearTimeout(teto); r.onstart = r.onresult = r.onerror = r.onend = null; }
      function desistir(motivo) { // o reconhecimento do navegador não está funcionando: grava e transcreve no servidor
        if (encerrou) return; encerrou = true; soltar(); try { r.abort(); } catch (e) {}
        ss('vera_sr_ruim', '1'); viaGravador('SR falhou: ' + motivo);
      }
      parar = function () { try { r.stop(); } catch (e) {} };
      cancelar = function () { encerrou = true; soltar(); try { r.abort(); } catch (e) {} };
      r.onstart = function () { comecou = true; clearTimeout(vigia); cb.aoEstado('ouvindo'); diag('SR ouvindo'); };
      r.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; parcial = t; if (e.results[e.results.length - 1].isFinal) final = t; cb.aoParcial(t); };
      r.onerror = function (e) { erroSR = e.error; diag('SR erro: ' + e.error); };
      r.onend = function () {
        if (encerrou) return; clearTimeout(vigia); clearTimeout(teto);
        var t = (final || parcial).trim();
        if (t) { encerrou = true; texto(t); return; }
        if (erroSR === 'not-allowed') { encerrou = true; erro(msgPermissao()); return; }
        if (erroSR === 'no-speech' || erroSR === 'aborted') { encerrou = true; if (erroSR === 'no-speech'){ ss('vera_sr_ruim', '1'); diag('SR não ouviu nada: da próxima vez uso o gravador'); } vazio(); return; }
        if (erroSR === null && Date.now() - tIni > 2500) { encerrou = true; vazio(); return; }
        desistir(erroSR || 'terminou sem nada'); // network, service-not-allowed, audio-capture, language-not-supported...
      };
      try { r.start(); } catch (e) { desistir('start lançou erro'); }
    }

    if (SR && modo === 'auto') viaNavegador(); else viaGravador(SR ? 'modo gravar' : 'sem SpeechRecognition');
    return ctrl;
  }

  /* ---------- voz: destravar no toque (iPhone/Safari), tocar clipes e falas, botão "Tocar resposta" se falhar ---------- */
  var SS = window.speechSynthesis;
  var SILENCIO = 'data:audio/wav;base64,UklGRkwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSgAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  var ssDestravada = false, audioEl = null, actx = null, ultimo = null, btnTocar = null, avisouSilencioso = false;

  function elementoAudio() { // UM elemento reutilizável, "destravado" dentro do toque
    if (audioEl) return audioEl;
    audioEl = new Audio(); audioEl.preload = 'auto'; audioEl.style.display = 'none'; document.body.appendChild(audioEl); audioEl.setAttribute('playsinline', ''); audioEl.playsInline = true;
    return audioEl;
  }
  function contexto() {
    if (!actx) { try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) { actx = null; } }
    return actx;
  }
  function destravar() { // chamado DENTRO de um gesto do usuário (toque)
    try { var a = elementoAudio(); if (a.paused) { a.src = SILENCIO; var p = a.play(); if (p && p.then) p.then(function () { a.pause(); }).catch(function () {}); } } catch (e) {}
    try { var c = contexto(); if (c && c.state === 'suspended' && c.resume) c.resume(); } catch (e) {}
    try { if (SS && !ssDestravada && !(SS.speaking || SS.pending)) { ssDestravada = true; var u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'pt-BR'; SS.speak(u); } } catch (e) {}
  }
  ['touchend', 'pointerdown', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, destravar, { capture: true, passive: true }); });

  function vozBR() {
    if (!SS) return null; var vs = SS.getVoices() || []; var pt = vs.filter(function (v) { return /^pt[-_]BR/i.test(v.lang); });
    var pref = [/luciana/i, /google\s*portugu[eê]s\s*\(do\s*brasil\)/i, /francisca/i];
    for (var i = 0; i < pref.length; i++) for (var k = 0; k < pt.length; k++) if (pref[i].test(pt[k].name)) return pt[k];
    return pt[0] || vs.filter(function (v) { return /^pt/i.test(v.lang); })[0] || null;
  }
  if (SS) { try { SS.addEventListener('voiceschanged', function () { diag('vozes carregadas: ' + SS.getVoices().length); }); } catch (e) {} }

  /* botão grande "Tocar resposta" */
  function botao() {
    if (btnTocar) return btnTocar;
    btnTocar = document.createElement('button'); btnTocar.id = 'vTocar'; btnTocar.type = 'button'; btnTocar.hidden = true;
    btnTocar.innerHTML = '🔊 Tocar resposta';
    btnTocar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(170px + env(safe-area-inset-bottom));z-index:95;min-width:250px;height:64px;border:0;border-radius:34px;background:#e6c27a;color:#1b1408;font-size:24px;font-weight:700;box-shadow:0 8px 26px rgba(0,0,0,.5)';
    btnTocar.onclick = function () { // toque = gesto: destrava e toca
      destravar(); btnTocar.hidden = true; var u = ultimo; if (!u) return;
      if (u.tipo === 'clip') tocarClip(u.url, true, u.texto).then(function (ok) { if (!ok && u.texto) falarTexto(u.texto, {}, true); }); else falarTexto(u.texto, u.o, true);
    };
    document.body.appendChild(btnTocar); return btnTocar;
  }
  function mostrarBotao(motivo) {
    diag('áudio não tocou (' + motivo + '): mostrando botão');
    botao().hidden = false;
    if (!avisouSilencioso) {
      avisouSilencioso = true;
      var av = document.createElement('div'); av.id = 'vAvisoSom'; av.textContent = 'Se não ouvir: confira o volume de mídia e se o aparelho não está no silencioso (no iPhone, a chave lateral). Depois toque em 🔊 Tocar resposta.';
      av.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(240px + env(safe-area-inset-bottom));z-index:95;width:min(88vw,380px);padding:8px 12px;border-radius:12px;background:rgba(10,12,20,.92);color:#ffe3ac;font-size:14px;text-align:center;border:1px solid rgba(230,194,122,.5)';
      document.body.appendChild(av); btnTocar._aviso = av;
    }
    if (btnTocar._aviso) btnTocar._aviso.hidden = false;
  }
  function esconderBotao() { if (btnTocar) { btnTocar.hidden = true; if (btnTocar._aviso) btnTocar._aviso.hidden = true; } }

  /* fala pelo speechSynthesis */
  function falarTexto(texto, o, manual) {
    o = o || {};
    return new Promise(function (res) {
      if (!SS || !texto) { res(false); return; }
      if (o.mudo) { res(false); return; }
      ultimo = { tipo: 'fala', texto: texto, o: o };
      var feito = false, iniciou = false;
      var fim = function (ok) { if (feito) return; feito = true; clearTimeout(wd1); clearTimeout(wd2); if (!ok && !manual) mostrarBotao('fala'); res(ok); };
      var wd1 = setTimeout(function () { if (!iniciou && SS.speaking) iniciou = true; if (!iniciou) fim(false); }, 2500);
      var wd2 = setTimeout(function () { fim(iniciou); }, Math.min(90000, String(texto).length * 140 + 6000));
      try {
        SS.cancel(); try { SS.resume(); } catch (e) {}
        var u = new SpeechSynthesisUtterance(texto); u.lang = 'pt-BR'; var v = o.voz || vozBR(); if (v) u.voice = v; u.rate = o.rate || 1; u.pitch = o.pitch || 1.05;
        u.onstart = function () { iniciou = true; esconderBotao(); if (o.aoComecar) o.aoComecar(); };
        u.onend = function () { fim(iniciou); };
        u.onerror = function (e) { diag('erro de voz: ' + ((e && e.error) || '?')); fim(false); };
        SS.speak(u);
        setTimeout(function () { try { if (SS.paused) SS.resume(); } catch (e) {} }, 120); // iOS às vezes fica pausado
      } catch (e) { fim(false); }
    });
  }

  /* clipe mp3 (voz original da Vera) no elemento reutilizável */
  function tocarClip(url, manual, texto) {
    return new Promise(function (res) {
      ultimo = { tipo: 'clip', url: url, texto: texto || (ultimo && ultimo.tipo === 'clip' && ultimo.url === url ? ultimo.texto : '') };
      var a = elementoAudio(), feito = false;
      var fim = function (ok) { if (feito) return; feito = true; clearTimeout(wd); a.onended = a.onerror = a.onplaying = null; if (!ok && !manual) mostrarBotao('clipe'); res(ok); };
      var wd = setTimeout(function () { if (a.paused) fim(false); }, 3500);
      try {
        a.onplaying = function () { esconderBotao(); };
        a.onended = function () { fim(true); };
        a.onerror = function () { fim(false); };
        a.src = url; a.currentTime = 0;
        var p = a.play(); if (p && p.catch) p.catch(function () { fim(false); });
      } catch (e) { fim(false); }
    });
  }

  var vozApi = {
    destravar: destravar,
    falar: function (texto, o) { return falarTexto(texto, o, false); },
    clipe: function (url, texto) { return tocarClip(url, false, texto); },
    falhou: function (texto, o) { ultimo = { tipo: 'fala', texto: texto, o: o || {} }; mostrarBotao('chamada'); },
    elemento: elementoAudio,
    contexto: contexto
  };
  window.VeraVoz = vozApi;
  window.VeraOuvir = { iniciar: iniciar, diag: diag, ativo: function () { return !!atual; }, cancelar: function () { if (atual) atual.cancelar(); }, temReconhecimento: !!SR };
})();
