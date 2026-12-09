/* comum.js — PIN do aparelho, chamadas ao servidor, painel de resultados, avisos. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  function toast(t, ms) { var e = $('#toast'); if (!e) return; e.textContent = t; e.classList.add('show'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('show'); }, ms || 3600); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  async function api(caminho, corpo, extraHeaders, ms) {
    var ac = new AbortController(); var t = setTimeout(function () { ac.abort(); }, ms || 30000);
    try {
      var h = { 'Content-Type': 'application/json' }; if (extraHeaders) for (var k in extraHeaders) h[k] = extraHeaders[k];
      var r = await fetch(window.VERA_API + caminho, { method: 'POST', headers: h, body: JSON.stringify(corpo || {}), signal: ac.signal });
      var j = await r.json().catch(function () { return {}; }); j.__status = r.status; return j;
    } catch (e) { return { erro: 'sem_conexao', __status: 0 }; } finally { clearTimeout(t); }
  }
  async function sha256(t) { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  /** PIN local do aparelho (4 a 6 números), igual ao da Vera Pessoal. */
  function pinAparelho(chave, aoEntrar) {
    var tela = $('#pin'); var p = null; try { p = JSON.parse(ls(chave) || 'null'); } catch (e) {}
    var desbloqueado = sessionStorage.getItem(chave + '_ok') === '1';
    if (p && desbloqueado) { aoEntrar(); return; }
    tela.classList.add('open');
    var criar = !p, i1 = $('#pin1'), i2 = $('#pin2'), err = $('#pinErr'), bt = $('#pinOk'), erros = 0;
    $('#pinTitulo').textContent = criar ? 'Crie seu PIN' : 'Digite seu PIN';
    $('#pinTxt').textContent = criar ? 'Primeiro acesso: escolha um PIN de 4 a 6 números. Ele fica só neste aparelho.' : 'Digite o PIN deste aparelho.';
    i2.hidden = !criar; bt.textContent = criar ? 'Salvar PIN e entrar' : 'Entrar';
    var ok = async function () {
      var a = i1.value.trim(); err.textContent = '';
      if (!/^\d{4,6}$/.test(a)) { err.textContent = 'Use de 4 a 6 números.'; return; }
      if (criar) { if (a !== i2.value.trim()) { err.textContent = 'Os dois PINs não são iguais.'; return; } var salt = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); ls(chave, JSON.stringify({ salt: salt, hash: await sha256(salt + ':' + a) })); }
      else { if (erros >= 5) { err.textContent = 'Muitas tentativas. Feche e abra de novo.'; return; } if (await sha256(p.salt + ':' + a) !== p.hash) { erros++; err.textContent = 'PIN incorreto.'; i1.value = ''; return; } }
      i1.value = ''; i2.value = ''; try { sessionStorage.setItem(chave + '_ok', '1'); } catch (e) {}
      tela.classList.remove('open'); aoEntrar();
    };
    bt.onclick = ok; [i1, i2].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); }); });
    setTimeout(function () { i1.focus(); }, 200);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /** Desenha os painéis vindos do servidor (números só de fonte real). */
  function desenharPaineis(el, paineis) {
    el.innerHTML = '';
    (paineis || []).forEach(function (p) {
      var d = document.createElement('div'); d.className = 'painel'; var h = '<h4>' + esc(p.titulo) + '</h4>';
      if (p.cartoes) h += '<div class="cartoes">' + p.cartoes.map(function (c) { return '<div class="cartao"><small>' + esc(c.rotulo) + '</small><b>' + esc(c.valor) + '</b></div>'; }).join('') + '</div>';
      if (p.tabela) h += '<table><tr>' + p.tabela.colunas.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' + p.tabela.linhas.map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
      if (p.grafico && p.grafico.barras && p.grafico.barras.length) { var mx = Math.max.apply(null, p.grafico.barras.map(function (b) { return b.valor; })) || 1; h += '<div style="margin-top:6px"><small class="mini">' + esc(p.grafico.titulo) + '</small>' + p.grafico.barras.map(function (b) { return '<div class="barra"><span style="width:38%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + esc(b.rotulo) + '</span><i style="width:' + Math.max(2, Math.round(50 * b.valor / mx)) + '%"></i><span>' + esc(b.texto) + '</span></div>'; }).join('') + '</div>'; }
      if (p.lista) h += '<ul>' + p.lista.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (p.aviso) h += '<div class="aviso">' + esc(p.aviso) + '</div>';
      if (p.fonte) h += '<div class="fonte">Fonte: ' + esc(p.fonte) + '</div>';
      d.innerHTML = h; el.appendChild(d);
    });
  }
  window.VC = { $: $, toast: toast, ls: ls, api: api, pinAparelho: pinAparelho, desenharPaineis: desenharPaineis, esc: esc };
})();