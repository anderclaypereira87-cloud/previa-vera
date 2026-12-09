/* avatar.js — rosto da Vera animado no navegador (canvas), sem custo por uso.
 * Boca/mandíbula pelo volume do áudio (quando há áudio) ou pelo ritmo da fala (palavras do sintetizador), piscar e pequenos movimentos de cabeça.
 * API: VeraAvatar.criar(canvas, { foto }) -> { falar(texto, opts) -> Promise, parar(), nivel(n), tocarAudio(url) -> Promise, falando() } */
(function () {
  'use strict';
  // coordenadas no rosto 768x768 (img/vera-rosto.jpg)
  var CFG = { tam: 768, boca: { cx: 393, y: 384, meia: 56, ang: -0.15 }, olhos: [{ x: 313, y: 263, rx: 25, ry: 11 }, { x: 440, y: 246, rx: 24, ry: 11 }], queixo: 470, pele: null };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function suav(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }

  function curva(x) { var B = CFG.boca, u = (x - B.cx) / B.meia; return B.y - 7 * Math.min(1.6, u * u); }
  function prepararMandibula(img) {
    var B = CFG.boca, x0 = 250, y0 = B.y - 9, w = 290, h = 175;
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
    g.translate(-x0, -y0); g.translate(B.cx, B.y); g.rotate(-B.ang); g.translate(-B.cx, -B.y); g.drawImage(img, 0, 0, 768, 768); g.setTransform(1, 0, 0, 1, 0, 0);
    var d = g.getImageData(0, 0, w, h), px = d.data;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var ax = Math.abs(x0 + x - CFG.boca.cx);
      var fx = 1 - suav(70, 128, ax);
      var fy = 1 - suav(100, 172, y);
      var yc = curva(x0 + x) - y0, dy = y - yc; // distância até a linha dos dentes (curva do sorriso)
      var topo = dy < 0 ? 0 : 1 - (1 - suav(0, 20, dy)) * suav(CFG.boca.meia - 10, CFG.boca.meia + 4, ax); // acima da curva: nada; cantos: entram devagar
      px[(y * w + x) * 4 + 3] = Math.round(255 * fx * fy * topo);
    }
    g.putImageData(d, 0, 0);
    return { c: c, x: x0, y: y0 };
  }
  function corPele(img) {
    var c = document.createElement('canvas'); c.width = c.height = 768; var g = c.getContext('2d'); g.drawImage(img, 0, 0, 768, 768);
    return CFG.olhos.map(function (o) { var p = g.getImageData(o.x - 4, o.y - 22, 8, 4).data, r = 0, gg = 0, b = 0, n = p.length / 4; for (var i = 0; i < p.length; i += 4) { r += p[i]; gg += p[i + 1]; b += p[i + 2]; } return 'rgb(' + Math.round(r / n) + ',' + Math.round(gg / n) + ',' + Math.round(b / n) + ')'; });
  }

  function criar(canvas, opts) {
    opts = opts || {};
    var cx = canvas.getContext('2d');
    var img = new Image(), pronto = false, jaw = null, peles = [];
    img.onload = function () { try { jaw = prepararMandibula(img); peles = corPele(img); } catch (e) { jaw = null; } pronto = true; };
    img.src = opts.foto || 'img/vera-rosto.jpg';
    var st = { nivel: 0, alvo: 0, falando: false, pulso: 0, piscaAte: 0, proxPisca: performance.now() + 2500, rot: 0, alvoRot: 0, tx: 0, ty: 0, alvoTx: 0, alvoTy: 0, proxOlhar: 0, analyser: null, buf: null, usandoAudio: false };
    var vivo = true;

    function ajustar() { var d = Math.min(window.devicePixelRatio || 1, 2); var w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
    function nivelAudio() {
      if (!st.analyser) return 0;
      st.analyser.getByteTimeDomainData(st.buf); var s = 0; for (var i = 0; i < st.buf.length; i++) { var v = (st.buf[i] - 128) / 128; s += v * v; }
      return clamp(Math.sqrt(s / st.buf.length) * 5.5, 0, 1);
    }
    function quadro(ts) {
      if (!vivo) return;
      requestAnimationFrame(quadro);
      ajustar();
      var W = canvas.width, H = canvas.height; if (!W || !H) return;
      // nível da boca
      var alvo = 0;
      if (st.usandoAudio) alvo = nivelAudio();
      else if (st.falando) { st.pulso = Math.max(0, st.pulso - 0.045); var sil = 0.5 + 0.5 * Math.sin(ts / 1000 * 2 * Math.PI * 4.3) * Math.sin(ts / 1000 * 2 * Math.PI * 1.7 + 1); alvo = clamp(0.18 + 0.55 * Math.abs(sil) + 0.35 * st.pulso, 0, 1); }
      st.nivel += (alvo - st.nivel) * (alvo > st.nivel ? 0.55 : 0.3);
      // cabeça
      if (ts > st.proxOlhar) { st.alvoRot = (Math.random() - 0.5) * (st.falando ? 0.035 : 0.02); st.alvoTx = (Math.random() - 0.5) * 10; st.alvoTy = (Math.random() - 0.5) * 6; st.proxOlhar = ts + 1800 + Math.random() * 3500; }
      st.rot += (st.alvoRot - st.rot) * 0.03; st.tx += (st.alvoTx - st.tx) * 0.03; st.ty += (st.alvoTy - st.ty) * 0.03;
      var resp = Math.sin(ts / 1000 * 2 * Math.PI / 4.2);
      var aceno = st.falando ? Math.sin(ts / 1000 * 2 * Math.PI * 0.9) * 2.2 * st.nivel : 0;
      // piscar
      if (ts > st.proxPisca) { st.piscaAte = ts + 140; st.proxPisca = ts + 2600 + Math.random() * 3800; if (Math.random() < 0.15) st.proxPisca = ts + 320; }
      var pisc = ts < st.piscaAte ? Math.sin((1 - (st.piscaAte - ts) / 140) * Math.PI) : 0;

      cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#0a1733'; cx.fillRect(0, 0, W, H);
      if (!pronto) return;
      // "cover" com o rosto um pouco acima do centro
      var esc = Math.max(W / 768, H / 768) * (1.02 + 0.004 * resp), fx = opts.foco || 0.5;
      var ox = (W - 768 * esc) * fx, oy = (H - 768 * esc) / 2 - (H > W ? H * 0.06 : 0);
      cx.setTransform(esc, 0, 0, esc, ox + st.tx * esc, oy + (st.ty + aceno + resp * 1.2) * esc);
      cx.translate(384, 520); cx.rotate(st.rot); cx.translate(-384, -520);
      cx.drawImage(img, 0, 0, 768, 768);
      // boca / mandíbula
      var d = st.nivel * 11, B = CFG.boca;
      if (jaw && d > 0.4) {
        cx.save(); cx.translate(B.cx, B.y); cx.rotate(B.ang); cx.translate(-B.cx, -B.y);
        var gr = cx.createLinearGradient(0, B.y - 4, 0, B.y + d); gr.addColorStop(0, '#1d0709'); gr.addColorStop(1, '#4a1a1e');
        cx.fillStyle = gr; cx.beginPath();
        for (var xx = B.cx - B.meia + 3; xx <= B.cx + B.meia - 3; xx += 3) { var yy = curva(xx) - 0.5; if (xx === B.cx - B.meia + 3) cx.moveTo(xx, yy); else cx.lineTo(xx, yy); }
        for (var xb = B.cx + B.meia - 3; xb >= B.cx - B.meia + 3; xb -= 3) { var u = (xb - B.cx) / B.meia; cx.lineTo(xb, curva(xb) + (d + 1) * Math.max(0, 1 - u * u * 0.85)); }
        cx.closePath(); cx.fill();
        cx.drawImage(jaw.c, jaw.x, jaw.y + d);
        cx.restore();
      }
      // pálpebras
      if (pisc > 0.02) CFG.olhos.forEach(function (o, i) {
        cx.save(); cx.beginPath(); cx.ellipse(o.x, o.y, o.rx + 3, o.ry + 4, 0, 0, Math.PI * 2); cx.clip();
        var hh = (o.ry * 2 + 8) * pisc; cx.fillStyle = peles[i] || '#c99a76'; cx.fillRect(o.x - o.rx - 4, o.y - o.ry - 4, o.rx * 2 + 8, hh);
        cx.fillStyle = 'rgba(40,20,15,.55)'; cx.fillRect(o.x - o.rx - 2, o.y - o.ry - 4 + hh - 1.5, o.rx * 2 + 4, 2);
        cx.restore();
      });
    }
    requestAnimationFrame(quadro);

    // ---- fala pelo sintetizador do aparelho ----
    function vozBR() {
      var SS = window.speechSynthesis; if (!SS) return null; var vs = SS.getVoices() || []; var pt = vs.filter(function (v) { return /^pt[-_]BR/i.test(v.lang); });
      var pref = [/luciana/i, /google\s*portugu[eê]s\s*\(do\s*brasil\)/i, /francisca/i, /female|feminina/i];
      for (var i = 0; i < pref.length; i++) for (var k = 0; k < pt.length; k++) if (pref[i].test(pt[k].name)) return pt[k];
      return pt[0] || vs.filter(function (v) { return /^pt/i.test(v.lang); })[0] || null;
    }
    var atualRes = null;
    // ---- fala: SOMENTE voz Aoede do Gemini (rota /voz do vera-cerebro) ----
    // 09/12/2026: o dono decidiu que a voz da Vera é exclusivamente a Aoede. A voz do aparelho NÃO é mais usada aqui.
    // Se a Aoede falhar, aparece um aviso com botão "Ouvir de novo" (o mesmo áudio Aoede).
    var geracao = 0, cacheAoede = {}, ordemCache = [], pendente = null;
    function buscarAoede(t) {
      if (cacheAoede[t]) return Promise.resolve(cacheAoede[t]);
      return fetch(window.VERA_API + '/voz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: t }) }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.erro || ('http_' + r.status)); });
        return r.blob();
      }).then(function (b) {
        var url = URL.createObjectURL(b); cacheAoede[t] = url; ordemCache.push(t);
        if (ordemCache.length > 30) { var velho = ordemCache.shift(); try { URL.revokeObjectURL(cacheAoede[velho]); } catch (e) {} delete cacheAoede[velho]; }
        return url;
      });
    }
    function avisoVoz(msg, aoTocar) {
      var el = document.getElementById('avisoAoede');
      if (!el) {
        el = document.createElement('div'); el.id = 'avisoAoede';
        el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(100px + env(safe-area-inset-bottom));z-index:400;width:min(90vw,420px);padding:10px 14px;border-radius:14px;background:rgba(20,10,10,.94);color:#ffd9d9;border:1px solid #ff8a8a;font:15px/1.35 system-ui;text-align:center';
        el.innerHTML = '<div class="t"></div><button type="button" style="margin-top:8px;border:0;border-radius:999px;padding:9px 16px;background:#e6c27a;color:#1a1205;font-weight:700">🔊 Ouvir de novo (voz Aoede)</button>';
        document.body.appendChild(el);
      }
      el.querySelector('.t').textContent = msg;
      el.querySelector('button').style.display = aoTocar ? '' : 'none';
      el.querySelector('button').onclick = function () { el.hidden = true; if (aoTocar) aoTocar(); };
      el.hidden = false;
      clearTimeout(el._t); if (!aoTocar) el._t = setTimeout(function () { el.hidden = true; }, 9000);
    }
    var fonteLigada = false;
    function ligarAnalisador(a) {
      var V = window.VeraVoz; var ac = V && V.contexto ? V.contexto() : null;
      if (!ac) return;
      if (!fonteLigada) { try { var src = ac.createMediaElementSource(a); st.analyser = ac.createAnalyser(); st.analyser.fftSize = 1024; st.buf = new Uint8Array(1024); src.connect(st.analyser); st.analyser.connect(ac.destination); fonteLigada = true; } catch (e) { st.analyser = null; } }
      if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    }
    function tocarUrl(url, meu) {
      return new Promise(function (res) {
        var V = window.VeraVoz; var a = V && V.elemento ? V.elemento() : new Audio();
        ligarAnalisador(a);
        var acabou = false;
        var fim = function (ok, motivo) { if (acabou) return; acabou = true; st.usandoAudio = false; st.falando = false; atualRes = null; res({ ok: ok, motivo: motivo }); };
        atualRes = function () { fim(false, 'parado'); };
        a.onended = function () { fim(true); }; a.onerror = function () { fim(false, 'erro_audio'); };
        a.src = url; try { a.currentTime = 0; } catch (e) {}
        st.usandoAudio = !!st.analyser; st.falando = true;
        var p = a.play();
        if (p && p.catch) p.catch(function (e) { fim(false, e && e.name === 'NotAllowedError' ? 'bloqueado' : 'erro_audio'); });
      });
    }
    function falar(texto, o) {
      o = o || {};
      var t = String(texto || '').replace(/[*_#•]/g, '').replace(/\s+/g, ' ').trim();
      parar();
      var meu = ++geracao;
      if (!t || o.mudo) return Promise.resolve(false);
      return buscarAoede(t).then(function (url) {
        if (meu !== geracao) return false;
        return tocarUrl(url, meu).then(function (r) {
          if (r.ok || r.motivo === 'parado' || meu !== geracao) return r.ok;
          if (r.motivo === 'bloqueado') avisoVoz('Toque no botão para ouvir a Vera (o navegador pediu um toque para liberar o som).', function () { geracao++; tocarUrl(url, geracao); });
          else avisoVoz('Não consegui tocar o áudio da voz Aoede.', function () { geracao++; tocarUrl(url, geracao); });
          return false;
        });
      }).catch(function (e) {
        if (meu !== geracao) return false;
        var m = String(e && e.message || '');
        avisoVoz(m === 'limite_diario' ? 'O limite de falas da voz Aoede de hoje acabou. A resposta está escrita na tela.' : m === 'muitas_requisicoes' ? 'Muitas falas seguidas. Espere um minutinho.' : 'A voz Aoede não respondeu agora. A resposta está escrita na tela.', function () { falar(t, o); });
        return false;
      });
    }
    // ---- áudio pronto (mp3) ----
    function tocarAudio(url) {
      parar();
      return new Promise(function (res) {
        try {
          var V = window.VeraVoz; var a = V && V.elemento ? V.elemento() : new Audio(); var ac = V && V.contexto ? V.contexto() : null;
          if (ac && !fonteLigada) { try { var src = ac.createMediaElementSource(a); st.analyser = ac.createAnalyser(); st.analyser.fftSize = 1024; st.buf = new Uint8Array(1024); src.connect(st.analyser); st.analyser.connect(ac.destination); fonteLigada = true; } catch (e) { st.analyser = null; } }
          if (ac && ac.state === 'suspended') ac.resume();
          var acabou = false; var fim = function (ok) { if (acabou) return; acabou = true; st.usandoAudio = false; st.falando = false; atualRes = null; res(ok); };
          atualRes = fim;
          a.onended = function () { fim(true); }; a.onerror = function () { fim(false); };
          a.src = url; a.currentTime = 0; st.usandoAudio = !!st.analyser; st.falando = true;
          var p = a.play(); if (p && p.catch) p.catch(function () { fim(false); });
        } catch (e) { st.usandoAudio = false; res(false); }
      });
    }
    function parar() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} try { var V = window.VeraVoz; if (V && V.elemento) V.elemento().pause(); } catch (e) {} st.falando = false; st.usandoAudio = false; if (atualRes) atualRes(false); }
    return { falar: falar, tocarAudio: tocarAudio, parar: parar, falando: function () { return st.falando; }, nivel: function (n) { if (n === undefined) return st.nivel; st.alvo = n; }, destruir: function () { vivo = false; parar(); }, _st: st };
  }
  window.VeraAvatar = { criar: criar, CFG: CFG };
})();