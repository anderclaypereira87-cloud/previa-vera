/* gestora.js — Vera Gestora de Tráfego: chat + chamada de vídeo com rosto animado + painel de resultados + conexões (Meta somente leitura). */
(function () {
  'use strict';
  var $ = VC.$, toast = VC.toast, ls = VC.ls;
  var LS_AP = 'vera_gestora_aparelho', hist = [], av = null, ocupado = false, ctrl = null, ultimoStatus = null;
  // volta do Login do Facebook: #aparelho=...
  (function () { var m = location.hash.match(/aparelho=([A-Za-z0-9_\-]+)/); if (m) { ls(LS_AP, decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search); setTimeout(function () { toast('Meta conectada e este aparelho liberado ✅', 5000); }, 800); } })();
  function aparelho() { return ls(LS_AP) || ''; }

  function bolha(quem, txt) { var d = document.createElement('div'); d.className = 'msg ' + quem; d.textContent = txt; $('#chat').appendChild(d); $('#chat').scrollTop = 1e9; return d; }
  function paineisNoChat(p) { if (!p || !p.length) return; var w = document.createElement('div'); w.style.cssText = 'display:flex;flex-direction:column;gap:6px'; VC.desenharPaineis(w, p); $('#chat').appendChild(w); $('#chat').scrollTop = 1e9; }

  var snapMostrado = false;
  function mostrarSnapshot(p) {
    var d = document.createElement('details'); d.open = true; d.style.cssText = 'align-self:stretch;border:1px solid rgba(230,194,122,.5);border-radius:14px;padding:8px 10px;background:rgba(255,255,255,.05)';
    var sm = document.createElement('summary'); sm.style.cssText = 'font-weight:700;color:#ffe3ac;cursor:pointer'; sm.textContent = '📊 Meta Ads e Google Ads · Leitura validada (snapshot) — Meta: 11/12/2026 · Google Ads: relatório de 05/11/2026 · não é tempo real';
    var w = document.createElement('div'); w.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px'; d.appendChild(sm); d.appendChild(w); VC.desenharPaineis(w, p);
    $('#chat').appendChild(d);
  }
  async function status() {
    var s = await VC.api('/gestora/status', { aparelho: aparelho() });
    ultimoStatus = s;
    var el = $('#status');
    if (s.erro || !s.meta) { el.innerHTML = '<span class="chip-st no">Servidor: Não conectado</span>'; return s; }
    var chips = [[s.meta.texto, s.meta.conectado && s.meta.aparelho_liberado !== false], [s.google_ads.texto, false], [s.loja_updmap.texto.split(' (')[0], /no ar/.test(s.loja_updmap.texto)], [s.pdv.texto.split(' (')[0], /no ar/.test(s.pdv.texto)], [s.agenda.texto, false]];
    el.innerHTML = chips.map(function (c) { return '<span class="chip-st ' + (c[1] ? 'ok' : 'no') + '">' + VC.esc(c[0]) + '</span>'; }).join('');
    $('#conexoes').innerHTML = chips.map(function (c) { return '<div>' + (c[1] ? '🟢 ' : '⚪ ') + VC.esc(c[0]) + '</div>'; }).join('') + '<p class="mini">' + VC.esc(s.acoes) + '</p>';
    if (s.paineis_snapshot && s.paineis_snapshot.length && !snapMostrado) { snapMostrado = true; mostrarSnapshot(s.paineis_snapshot); }
    var fb = $('#btnFb'); fb.disabled = !s.meta.login_facebook_disponivel;
    $('#fbInfo').textContent = s.meta.login_facebook_disponivel ? 'Você vai entrar na Meta numa página segura do Facebook. A Vera pede só a permissão de LEITURA de anúncios (ads_read).' : 'O botão do Facebook ainda não está pronto: falta criar o aplicativo da Meta. O passo a passo está com a Vera no chat.';
    return s;
  }

  async function perguntar(texto, naChamada) {
    if (ocupado || !texto) return null; ocupado = true;
    bolha('eu', texto);
    var pensando = bolha('vera', '…');
    if (naChamada) estado('pensando…');
    var r = await VC.api('/gestora/conversa', { mensagem: texto, historico: hist.slice(-12), chamada: !!naChamada, aparelho: aparelho() }, null, 40000);
    ocupado = false;
    if (r.erro || typeof r.fala !== 'string') {
      var msg = r.erro === 'limite_diario' ? 'O limite de conversas de hoje acabou. Amanhã eu volto.' : r.erro === 'muitas_requisicoes' ? 'Muitas perguntas seguidas. Espere um minutinho.' : 'Não consegui pensar agora (sem conexão com o servidor). Tente de novo.';
      pensando.textContent = msg; if (naChamada) { legenda(undefined, msg); await av.falar(msg); estado('pronta'); } return null;
    }
    hist.push({ role: 'user', text: texto }, { role: 'vera', text: r.fala });
    pensando.textContent = r.fala;
    paineisNoChat(r.painel);
    return r;
  }

  /* ---------- chamada de vídeo ---------- */
  function estado(t) { $('#vcEstado').textContent = t; }
  function legenda(eu, vera) { if (eu !== undefined) $('#vcEu').textContent = eu; if (vera !== undefined) $('#vcVera').textContent = vera; }
  function mostrarRes(p) { var el = $('#vcRes'); if (p && p.length) { VC.desenharPaineis(el, p); el.classList.add('on'); } }
  async function falarNaChamada(t) { estado('falando'); legenda(undefined, t); await av.falar(t, { semVoz: function () { toast('Sem voz em português neste aparelho: a resposta está escrita na tela.', 6000); } }); estado('pronta · toque no 🎙️'); }
  async function abrirChamada() {
    $('#vc').classList.add('on');
    try { if (window.VeraVoz) VeraVoz.destravar(); } catch (e) {}
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {}
    var h = new Date().toLocaleString('en-US', { timeZone: 'America/Recife', hour: 'numeric', hour12: false }) | 0;
    var sd = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    var s = ultimoStatus && ultimoStatus.meta ? ultimoStatus.meta : null;
    var oi = sd + ', Anderclay! Aqui é a Vera, sua gestora de tráfego. ' + (s && s.conectado && s.aparelho_liberado !== false ? 'A Meta está conectada. Quer ver como estão as campanhas?' : 'A Meta ainda não está conectada, mas já posso planejar campanhas com você. O que vamos ver hoje?');
    legenda('', ''); await falarNaChamada(oi);
  }
  function fecharChamada() { if (ctrl) { try { ctrl.cancelar(); } catch (e) {} ctrl = null; } if (av) av.parar(); $('#vc').classList.remove('on'); $('#vcRes').classList.remove('on'); $('#vcMic').classList.remove('ouvindo'); }
  function ouvir(naChamada) {
    var botao = naChamada ? $('#vcMic') : $('#mic');
    if (ctrl && ctrl.ativo()) { ctrl.parar(); return; }
    if (av) av.parar();
    if (!window.VeraOuvir) { toast('Microfone indisponível neste navegador.'); return; }
    ctrl = VeraOuvir.iniciar({
      aoEstado: function (e) { botao.classList.toggle('ouvindo', e === 'ouvindo' || e === 'gravando'); if (naChamada) estado(e === 'transcrevendo' ? 'entendendo…' : e === 'ouvindo' || e === 'gravando' ? 'ouvindo… (toque de novo quando terminar)' : 'pronta'); },
      aoParcial: function (t) { if (naChamada) legenda(t); else $('#entrada').value = t; },
      aoTexto: async function (t) { botao.classList.remove('ouvindo'); ctrl = null; if (naChamada) { legenda(t, ''); var r = await perguntar(t, true); if (r) { mostrarRes(r.painel); await falarNaChamada(r.fala); } } else { $('#entrada').value = ''; enviar(t); } },
      aoVazio: function () { botao.classList.remove('ouvindo'); ctrl = null; if (naChamada) estado('não ouvi · toque no 🎙️'); },
      aoErro: function (m) { botao.classList.remove('ouvindo'); ctrl = null; toast(m || 'Não consegui usar o microfone.'); if (naChamada) estado('pronta'); }
    });
  }
  async function enviar(t) {
    t = (t || $('#entrada').value).trim(); if (!t) return; $('#entrada').value = '';
    var r = await perguntar(t, false);
    if (r && !$('#vc').classList.contains('on')) av.falar(r.fala);
  }

  /* ---------- conexões ---------- */
  function ligarConexoes() {
    $('#btnMeta').onclick = function () { $('#sheetMeta').classList.add('on'); status(); };
    $('#fecharMeta').onclick = function () { $('#sheetMeta').classList.remove('on'); };
    $('#btnFb').onclick = function () { location.href = window.VERA_API + '/gestora/meta/entrar'; };
    $('#btnLiberar').onclick = async function () {
      var c = $('#codDono').value.trim(); $('#codDono').value = ''; if (!c) return;
      var r = await VC.api('/gestora/aparelho', {}, { Authorization: 'Bearer ' + c });
      if (r.aparelho) { ls(LS_AP, r.aparelho); toast('Aparelho liberado ✅'); status(); } else toast('Código não aceito.');
    };
    $('#btnDesconectar').onclick = async function () {
      if (!confirm('Desconectar a Meta da Vera?')) return;
      var r = await VC.api('/gestora/meta/desconectar', { aparelho: aparelho() });
      toast(r.ok ? 'Meta desconectada.' : 'Este aparelho não está liberado.'); status();
    };
  }

  function iniciar() {
    av = VeraAvatar.criar($('#rosto'), { foto: 'img/vera-rosto.jpg' });
    status();
    bolha('vera', 'Oi, Anderclay! Sou a Vera, sua gestora de tráfego e secretária. Posso ler suas campanhas (só leitura), montar planos, públicos e criativos, e te explicar tudo simples. Toque em 📹 para falar comigo por vídeo.');
    $('#enviar').onclick = function () { enviar(); };
    $('#entrada').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });
    $('#mic').onclick = function () { ouvir(false); };
    Array.prototype.forEach.call(document.querySelectorAll('#sug button'), function (b) { b.onclick = function () { enviar(b.dataset.t); }; });
    $('#btnChamada').onclick = abrirChamada;
    $('#vcDesl').onclick = fecharChamada;
    $('#vcMic').onclick = function () { ouvir(true); };
    $('#vcRes2').onclick = function () { $('#vcRes').classList.toggle('on'); };
    $('#rosto').onclick = function () { if (av && av.falando()) { av.parar(); estado('pronta · toque no 🎙️'); } };
    ligarConexoes();
  }
  document.addEventListener('DOMContentLoaded', function () { VC.pinAparelho('vera_gestora_pin', iniciar); });
  window.VeraGestora = { perguntar: perguntar, abrirChamada: abrirChamada, mostrarRes: mostrarRes, av: function () { return av; } };
})();