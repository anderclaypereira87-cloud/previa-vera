/* recepcao.js — TV da recepção: rosto da Vera, fila, chamada do próximo, conversa de espera e ficha de anamnese com leitura de documento. */
(function () {
  'use strict';
  var $ = VC.$, toast = VC.toast;
  var av = null, fila = { aguardando: [] }, ultimoId = null, primeiraLeitura = true, ultimaInteracao = Date.now(), ultimaConversaEspera = 0, ultimaSaudacaoCam = 0, ctrl = null, hist = [];
  function estado(t) { $('#estado').textContent = t; }
  async function falar(t) { $('#fala').textContent = t; estado('falando'); await av.falar(t, { rate: 0.98 }); estado('pronta'); }
  function mexeu() { ultimaInteracao = Date.now(); }

  /* ---------- fila ---------- */
  function desenharFila() {
    var l = fila.aguardando || [];
    $('#lista').innerHTML = l.length ? l.map(function (p) { return '<li>' + VC.esc(p.nome) + ' <span>· chegou há ' + p.esperando_min + ' min</span></li>'; }).join('') : '<li><span>ninguém na fila agora</span></li>';
    $('#espera').textContent = l.length ? 'Espera estimada para quem chegar agora: cerca de ' + (l.length * 15) + ' minutos (aproximado).' : '';
  }
  async function atualizarFila() {
    var r = await Clinica.api('/recepcao/fila', {});
    if (!r || r.erro) return;
    fila = r; desenharFila();
    var u = r.ultimo_chamado;
    if (u && u.id !== ultimoId) {
      var novo = !primeiraLeitura && Date.now() - u.chamado < 120000;
      ultimoId = u.id;
      if (novo) anunciar(u);
    }
    primeiraLeitura = false;
  }
  async function anunciar(u) {
    var b = $('#chamando'); b.innerHTML = VC.esc(u.nome) + (u.sala ? '<small>' + VC.esc(u.sala) + '</small>' : '<small>pode entrar, por favor</small>'); b.style.display = 'block';
    setTimeout(function () { b.style.display = 'none'; }, 60000);
    try { var ac = VeraVoz.contexto(); if (ac) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); } } catch (e) {}
    await falar(u.nome + ', por favor, pode entrar' + (u.sala ? ', ' + u.sala : '') + '. A profissional está te esperando.');
  }
  function entrarNaFila(nomeInicial) {
    mexeu(); $('#ovNome').classList.add('on'); $('#nome').value = nomeInicial || ''; setTimeout(function () { $('#nome').focus(); }, 100);
  }
  async function confirmarNome() {
    var n = $('#nome').value.trim(); if (!n) return;
    var r = await Clinica.api('/recepcao/fila/entrar', { nome: n });
    $('#ovNome').classList.remove('on');
    if (r.erro) { toast('Não consegui colocar na fila (' + r.erro + ').'); return; }
    fila = r; desenharFila();
    var primeiro = n.split(/\s+/)[0];
    await falar('Pronto, ' + primeiro + '! Você está na fila. Quando for a sua vez, eu chamo você pelo nome aqui na tela. Fique à vontade.');
  }

  /* ---------- microfone ---------- */
  function ouvir(aoTexto) {
    mexeu(); if (ctrl && ctrl.ativo()) { ctrl.parar(); return; }
    av.parar();
    ctrl = VeraOuvir.iniciar({
      aoEstado: function (e) { estado(e === 'transcrevendo' ? 'entendendo…' : e === 'ouvindo' || e === 'gravando' ? 'ouvindo…' : 'pronta'); },
      aoParcial: function () {},
      aoTexto: function (t) { ctrl = null; aoTexto(t); },
      aoVazio: function () { ctrl = null; estado('não ouvi'); },
      aoErro: function (m) { ctrl = null; toast(m || 'Microfone indisponível.'); estado('pronta'); }
    });
  }
  async function conversar(texto, extra) {
    mexeu(); estado('pensando…');
    var corpo = { mensagem: texto, historico: hist.slice(-8), objetivo: 'acolher' };
    if (extra) for (var k in extra) corpo[k] = extra[k];
    var r = await Clinica.api('/recepcao/conversa', corpo, 30000);
    if (!r || typeof r.fala !== 'string') { estado('pronta'); if (!extra || !extra.silencioso) await falar('Desculpe, não consegui responder agora. A equipe da recepção pode te ajudar.'); return null; }
    if (!corpo.objetivo || corpo.objetivo === 'acolher') hist.push({ role: 'user', text: texto }, { role: 'vera', text: r.fala });
    await falar(r.fala); return r;
  }

  /* ---------- câmera e espera ---------- */
  var camOn = false, prev = null, movimentoEm = 0;
  async function alternarCamera() {
    mexeu(); var v = $('#cam');
    if (camOn) { try { v.srcObject.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} camOn = false; v.style.display = 'none'; $('#bCam').textContent = '📷 Ligar câmera'; return; }
    try { v.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); await v.play(); camOn = true; v.style.display = 'block'; $('#bCam').textContent = '📷 Desligar câmera'; }
    catch (e) { toast('Não consegui abrir a câmera.'); }
  }
  var mini = document.createElement('canvas'); mini.width = 64; mini.height = 36; var mcx = mini.getContext('2d', { willReadFrequently: true });
  function detectarMovimento() {
    if (!camOn) return false; var v = $('#cam'); if (!v.videoWidth) return false;
    mcx.drawImage(v, 0, 0, 64, 36); var d = mcx.getImageData(0, 0, 64, 36).data, soma = 0;
    if (prev) for (var i = 0; i < d.length; i += 4) soma += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]);
    prev = new Uint8ClampedArray(d);
    return soma / (64 * 36) > 14;
  }
  var SAUDACOES = ['Olá! Seja bem-vinda à Clínica D\'Moura. Se quiser, toque em Entrar na fila, que eu chamo você pelo nome.', 'Oi! Que bom ter você aqui. Se ainda não preencheu sua ficha, eu te ajudo: é só tocar em Ficha de anamnese.', 'Olá! Fique à vontade. Se tiver alguma dúvida sobre a clínica, toque em Falar com a Vera.'];
  function vigiar() {
    var agora = Date.now();
    if (detectarMovimento()) movimentoEm = agora;
    if (av.falando() || $('.ov.on') || (ctrl && ctrl.ativo())) return;
    var parada = agora - ultimaInteracao;
    // alguém apareceu na câmera e não tocou em nada há 1 min: saudação local (sem custo)
    if (camOn && agora - movimentoEm < 5000 && parada > 60000 && agora - ultimaSaudacaoCam > 5 * 60000) { ultimaSaudacaoCam = agora; ultimaInteracao = agora; falar(SAUDACOES[Math.floor(Math.random() * SAUDACOES.length)]); return; }
    // há gente na fila e ninguém interage há 3 min: puxa uma conversa curta (no máximo a cada 8 min)
    if ((fila.aguardando || []).length && parada > 180000 && agora - ultimaConversaEspera > 8 * 60000) { ultimaConversaEspera = agora; ultimaInteracao = agora; conversar('(A recepção está em silêncio e há pessoas aguardando. Puxe uma conversa curta e simpática: dê as boas-vindas, diga que a espera é aproximada e fale de forma geral dos cuidados da clínica. Não chame ninguém pelo nome.)', { silencioso: true }); }
  }

  /* ---------- ficha de anamnese ---------- */
  var PERGUNTAS = [
    { k: 'nome', p: 'Seu nome completo', e: 'Escreva seu nome completo, como está no documento.' },
    { k: 'data_nascimento', p: 'Data de nascimento', e: 'O dia, o mês e o ano em que você nasceu. Por exemplo: 05/03/1990.' },
    { k: 'telefone', p: 'Telefone (WhatsApp)', e: 'O número em que a clínica pode falar com você.' },
    { k: 'email', p: 'E-mail (opcional)', e: 'Se tiver, seu e-mail. Pode pular.' },
    { k: 'interesse', p: 'O que você veio fazer hoje?', e: 'Conte com suas palavras o motivo da visita. Por exemplo: avaliação de pele, Toxina Botulínica, limpeza de pele.' },
    { k: 'doencas', p: 'Você tem algum problema de saúde?', e: 'Por exemplo: pressão alta, diabetes, problema no coração, na tireoide ou doença autoimune. Se não tiver, diga "nenhum".' },
    { k: 'alergias', p: 'Você tem alguma alergia?', e: 'A remédios, cosméticos, anestesia, látex ou alimentos. Se não tiver, diga "nenhuma".' },
    { k: 'medicamentos', p: 'Você usa algum remédio?', e: 'Inclusive anticoncepcional, vitaminas, remédio para afinar o sangue ou ácidos na pele. Se não usa, diga "nenhum".' },
    { k: 'cirurgias', p: 'Já fez alguma cirurgia ou procedimento estético?', e: 'Diga qual e mais ou menos quando. Se não fez, diga "nenhum".' },
    { k: 'gestante_ou_amamentando', p: 'Está grávida ou amamentando?', e: 'Responda sim ou não. Se não se aplica, diga "não se aplica".' },
    { k: 'fumante', p: 'Você fuma?', e: 'Responda sim ou não.' },
    { k: 'observacoes', p: 'Mais alguma coisa que a profissional deva saber?', e: 'Qualquer informação que você ache importante. Pode pular.' }
  ];
  var ficha = null;
  function abrirFicha() { mexeu(); $('#ovLgpd').classList.add('on'); falar('Antes de começar a ficha, leia sobre os seus dados na tela e diga se concorda.'); }
  function passoDocumento() {
    $('#ovFicha').classList.add('on');
    $('#fProg').textContent = 'Passo 1 · documento';
    $('#fPerg').textContent = 'Mostre seu documento (RG ou CNH) para a câmera';
    $('#fExpl').textContent = 'Segure o documento aberto, perto da câmera, sem reflexo. A Vera só lê o nome e a data de nascimento. A foto não é guardada.';
    $('#fCampo').innerHTML = '';
    $('#fBot').innerHTML = '<button class="btn pri" id="fLer">📸 Ler documento</button><button class="btn" id="fPular">Pular (vou digitar)</button><button class="btn" id="fSair">Cancelar</button>';
    $('#fLer').onclick = lerDocumento; $('#fPular').onclick = function () { pergunta(0); }; $('#fSair').onclick = fecharFicha;
    if (!camOn) alternarCamera();
    document.body.classList.add('doc');
    falar('Mostre seu documento para a câmera e toque em Ler documento. Se preferir, pode pular e digitar.');
  }
  async function lerDocumento() {
    mexeu(); var v = $('#cam'); if (!camOn || !v.videoWidth) { toast('Ligue a câmera primeiro.'); return; }
    var c = document.createElement('canvas'), w = Math.min(1024, v.videoWidth); c.width = w; c.height = Math.round(v.videoHeight * w / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    var b64 = c.toDataURL('image/jpeg', 0.75).split(',')[1]; c.width = c.height = 0;
    estado('lendo o documento…'); $('#fExpl').textContent = 'Lendo… um instante.';
    var r = await VC.api('/ler-documento', { imagem: { mime: 'image/jpeg', data: b64 } }, null, 40000); b64 = null;
    if (!r || r.erro || r.legivel === false || !r.texto) { await falar('Não consegui ler bem. Tente de novo com mais luz e sem reflexo, ou toque em pular.'); $('#fExpl').textContent = 'Não deu para ler. Tente de novo ou pule.'; return; }
    var x = await Clinica.api('/recepcao/conversa', { objetivo: 'anamnese', mensagem: 'Preencha nome e data_nascimento a partir do documento lido e peça para a pessoa conferir.', texto_documento: r.texto, pergunta_atual: 'nome e data de nascimento', campos: {} }, 30000);
    r = null;
    if (x && x.campos) { if (x.campos.nome) ficha.nome = x.campos.nome; if (x.campos.data_nascimento) ficha.data_nascimento = x.campos.data_nascimento; }
    pergunta(0); if (x && x.fala) falar(x.fala);
  }
  function pergunta(i) {
    document.body.classList.remove('doc'); mexeu(); var q = PERGUNTAS[i]; if (!q) { revisar(); return; }
    $('#fProg').textContent = 'Pergunta ' + (i + 1) + ' de ' + PERGUNTAS.length;
    $('#fPerg').textContent = q.p; $('#fExpl').textContent = q.e;
    $('#fCampo').innerHTML = '<textarea id="fIn" rows="2"></textarea>'; $('#fIn').value = ficha[q.k] || '';
    $('#fBot').innerHTML = '<button class="btn pri" id="fProx">Próxima ›</button><button class="btn" id="fMic">🎙️ Responder falando</button><button class="btn" id="fExplicar">🔊 Explicar</button>' + (i ? '<button class="btn" id="fVolta">‹ Voltar</button>' : '') + '<button class="btn" id="fSair">Cancelar</button>';
    var salvar = function () { var v = $('#fIn').value.trim(); if (v) ficha[q.k] = v; else delete ficha[q.k]; };
    $('#fProx').onclick = function () { salvar(); pergunta(i + 1); };
    if (i) $('#fVolta').onclick = function () { salvar(); pergunta(i - 1); };
    $('#fExplicar').onclick = function () { falar(q.p + '. ' + q.e); };
    $('#fMic').onclick = function () { ouvir(function (t) { $('#fIn').value = t; salvar(); falar('Anotei. Confira na tela e toque em próxima.'); }); };
    $('#fSair').onclick = fecharFicha;
    if (!av.falando()) falar(q.p + '. ' + q.e);
  }
  function revisar() {
    $('#fProg').textContent = 'Revisão'; $('#fPerg').textContent = 'Confira sua ficha';
    $('#fExpl').innerHTML = PERGUNTAS.map(function (q) { return '<b>' + VC.esc(q.p) + ':</b> ' + VC.esc(ficha[q.k] || '—'); }).join('<br>');
    $('#fCampo').innerHTML = '';
    $('#fBot').innerHTML = '<button class="btn pri" id="fSalvar">✅ Salvar ficha e entrar na fila</button><button class="btn" id="fVolta">‹ Corrigir</button><button class="btn" id="fSair">Cancelar</button>';
    $('#fVolta').onclick = function () { pergunta(0); }; $('#fSair').onclick = fecharFicha;
    $('#fSalvar').onclick = async function () {
      var dados = ficha; var r = await Clinica.api('/recepcao/anamnese/salvar', { consentimento: { aceito: true, versao: 'v1' }, dados: dados, teste: true });
      if (!r.ok) { toast('Não consegui salvar (' + (r.erro || 'erro') + ').'); return; }
      var nome = (dados.nome || '').split(/\s+/)[0];
      fecharFicha();
      if (nome) { var f = await Clinica.api('/recepcao/fila/entrar', { nome: nome }); if (!f.erro) { fila = f; desenharFila(); } }
      falar('Obrigada' + (nome ? ', ' + nome : '') + '! Sua ficha foi salva com segurança e você já está na fila. Eu chamo você pelo nome.');
    };
    falar('Confira sua ficha na tela. Se estiver tudo certo, toque em salvar.');
  }
  function fecharFicha() { document.body.classList.remove('doc'); ficha = null; $('#ovFicha').classList.remove('on'); $('#ovLgpd').classList.remove('on'); mexeu(); }

  function iniciar() {
    av = VeraAvatar.criar($('#rosto'), { foto: 'img/vera-rosto.jpg' });
    $('#bFila').onclick = function () { entrarNaFila(''); };
    $('#nomeOk').onclick = confirmarNome; $('#nome').onkeydown = function (e) { if (e.key === 'Enter') confirmarNome(); };
    $('#nomeSair').onclick = function () { $('#ovNome').classList.remove('on'); };
    $('#nomeFalar').onclick = function () { ouvir(function (t) { $('#nome').value = (t.match(/[A-Za-zÀ-ÿ]{2,}/g) || []).filter(function (w) { return !/^(meu|nome|eu|sou|me|chamo|é|e)$/i.test(w); })[0] || ''; }); };
    $('#bFicha').onclick = abrirFicha;
    $('#lgpdSim').onclick = function () { $('#ovLgpd').classList.remove('on'); ficha = {}; passoDocumento(); };
    $('#lgpdNao').onclick = function () { fecharFicha(); falar('Tudo bem! Sem problema. A equipe da recepção faz a ficha com você no papel.'); };
    $('#bFalar').onclick = function () { ouvir(function (t) { conversar(t); }); };
    $('#bCam').onclick = alternarCamera;
    $('#rosto').onclick = function () { mexeu(); if (av.falando()) av.parar(); };
    document.addEventListener('pointerdown', mexeu, { passive: true });
    atualizarFila(); setInterval(atualizarFila, 6000); setInterval(vigiar, 1000);
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {}
    setTimeout(function () { falar('Olá! Eu sou a Vera, da recepção da Clínica D\'Moura. Toque em Entrar na fila, ou em Ficha de anamnese, que eu te ajudo.'); }, 600);
  }
  document.addEventListener('DOMContentLoaded', function () { Clinica.garantir(iniciar); });
  window.VeraRecepcao = { anunciar: anunciar, falar: falar, abrirFicha: abrirFicha, pergunta: function (i) { ficha = ficha || {}; $('#ovFicha').classList.add('on'); pergunta(i); } };
})();