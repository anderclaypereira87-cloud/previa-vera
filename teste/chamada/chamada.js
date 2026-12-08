/* Vera Pessoal · chamada de vídeo (teste). Roda só no navegador.
   - Avatar: foto da Vera (../vera.jpg) animada num canvas: respiração, leves movimentos de cabeça, piscar e boca (bocas pré-calculadas em boca0..5.webp) acompanhando a fala.
   - Microfone contínuo (SpeechRecognition pt-BR): ouve -> pensa -> fala -> volta a ouvir, sem apertar botão.
   - Câmera do dono opcional (miniatura, só com permissão): 1 quadro de vez em quando vai para a IA. Nada é gravado nem guardado.
   - Inteligência: via window.VeraTeste.pensar (chave Gemini do aparelho ou, no futuro, o servidor vera-cerebro). */
(function(){
'use strict';
const BASEURL = document.currentScript.src.replace(/[^/]*$/, '');
function pronto(fn){ if (window.VeraTeste && window.VeraTeste.pronto) fn(window.VeraTeste); else document.addEventListener('vera-pronta', () => fn(window.VeraTeste), { once: true }); }
pronto(function(VT){
const $ = s => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EXTRA_PESSOAL = 'CHAMADA DE VÍDEO: você está numa chamada de vídeo falada com o Anderclay; ele te ouve pela voz. Responda como se fala numa ligação: 1 a 2 frases curtas (no máximo 35 palavras), sem listas, sem markdown, sem emojis e sem endereços de internet. ' +
  'Você só o enxerga quando vier uma imagem da câmera dele (um quadro de vez em quando): se vier, comente de forma natural e gentil, sem descrever tudo toda vez, e nunca comente corpo, idade ou saúde. Não identifique outras pessoas pelo rosto. ' +
  'Se não entendeu, peça com jeitinho para ele repetir. Preencha "emocao" conforme o clima da conversa. Nada de conteúdo sexual explícito.';
const EXTRA_CLIENTE = 'CHAMADA DE VÍDEO: você está numa chamada de vídeo falada com um cliente interessado nos serviços da APS Development, e representa a empresa. Ele te ouve pela voz. Responda como se fala numa ligação: 1 a 2 frases curtas (no máximo 35 palavras), sem listas, sem markdown, sem emojis e sem endereços de internet. Seja simpática, educada e profissional. ' +
  'Você só enxerga quando vier uma imagem da câmera dele (um quadro por fala): se vier, comente com naturalidade e educação, só se ajudar a conversa, sem descrever tudo toda vez; nunca comente corpo, aparência, idade ou saúde e nunca identifique ninguém pelo rosto. ' +
  'Nunca invente preços (use "valor a confirmar com a equipe"). Se não entendeu, peça com educação para repetir. Preencha "emocao" conforme o clima da conversa. Nada de conteúdo sexual.';
const PEDIDO_OLHAR = '(A pessoa tocou no botão "Olha pra mim".) Olhe a imagem da câmera agora e diga, com naturalidade e educação, o que você vê no ambiente e no que ela está mostrando. Não identifique ninguém e não comente aparência física.';


/* ---------- interface ---------- */
const el = document.createElement('div'); el.id = 'chamada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Chamada de vídeo com a Vera');
el.innerHTML = '<canvas id="cAv"></canvas><div class="c-toque" id="cToque"></div>' +
  '<div class="c-topo"><div class="c-nome">Vera<small id="cTempo">00:00</small></div><div class="c-estado" id="cEstado">Conectando…</div></div>' +
  '<div class="c-aviso" id="cAviso"></div>' +
  '<div class="c-mini" id="cMini"><video id="cCam" muted playsinline></video><b>● Câmera ligada · 1 imagem por fala, nada é gravado</b></div>' +
  '<div class="c-legenda"><span class="eu" id="cEu"></span><span class="vera" id="cVera"></span></div>' +
  '<div class="c-barra"><button class="c-btn" id="cMudo" aria-pressed="false" aria-label="Falar com a Vera" title="Toque para falar">🎙️</button>' +
  '<button class="c-btn peq" id="cMaos" aria-pressed="false" aria-label="Mãos livres: ouvir sozinha depois que a Vera falar" title="Mãos livres">🔁</button>' +
  '<button class="c-btn" id="cCamBtn" aria-pressed="false" aria-label="Ligar ou desligar a câmera" title="Câmera">📷</button>' +
  '<button class="c-btn desligar" id="cDesligar" aria-label="Desligar a chamada" title="Desligar">📞</button></div>' +
  '<div class="c-extras"><button class="c-pill" id="cOlhar" type="button">👀 Olha pra mim</button>' + (VT.PESSOAL ? '<button class="c-pill" id="cDoc" type="button">📄 Ler documento</button>' : '') + '</div>' +
  '<div class="c-conectando" id="cConectando"><i></i><span>Ligando para a Vera…</span></div>';
document.body.appendChild(el);

/* ---------- avatar (canvas) ---------- */
const AV = { cfg: null, img: null, bocas: [], pele: ['#c99a76', '#c99a76'], ok: false };
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + src)); i.src = src; });
async function carregarAvatar(){
  if (AV.ok) return;
  AV.cfg = await (await fetch(BASEURL + 'avatar.json')).json();
  AV.img = await loadImg(BASEURL + '../vera.jpg');
  AV.bocas = await Promise.all([0,1,2,3,4,5].map(i => loadImg(BASEURL + 'boca' + i + '.webp')));
  // cor da pele acima de cada olho (para a pálpebra)
  const c = document.createElement('canvas'); c.width = AV.cfg.w; c.height = AV.cfg.h; const x = c.getContext('2d'); x.drawImage(AV.img, 0, 0);
  AV.pele = [AV.cfg.olhoE, AV.cfg.olhoD].map(o => {
    const cx = (o[1][0] + o[2][0]) / 2, alt = Math.abs(o[4][1] - o[2][1]) + 4, cy = (o[1][1] + o[2][1]) / 2 - alt * 0.9;
    const d = x.getImageData(Math.round(cx - 6), Math.round(cy - 2), 12, 4).data; let r = 0, g = 0, b = 0, n = d.length / 4;
    for (let i = 0; i < d.length; i += 4){ r += d[i]; g += d[i+1]; b += d[i+2]; }
    return 'rgb(' + Math.round(r / n) + ',' + Math.round(g / n) + ',' + Math.round(b / n) + ')';
  });
  AV.ok = true;
}
const ORD = [0, 1, 5, 2, 3];   // do fechado ao bem aberto
const M = { nivel: 0, alvo: 0, mostra: 0, redondo: 0, redondoAlvo: 0, falando: false, prox: 0, pausaAte: 0, amp: 0 };
const P = { rot: 0, tx: 0, ty: 0, alvoRot: 0, alvoTx: 0, alvoTy: 0, prox: 0, viesRot: 0, viesTx: 0, viesTy: 0 };
const B = { ini: 0, prox: 2500, dupla: false };
let analyser = null, anaBuf = null, usandoAudio = false;

function sorteiaOlhar(t){ P.alvoRot = rnd(-0.9, 0.9); P.alvoTx = rnd(-5, 5); P.alvoTy = rnd(-3, 3); P.prox = t + rnd(2500, 6000); }
function pisca(t){ // 1 piscar a cada 3–6 s (as vezes duplo)
  if (!B.ini && t >= B.prox){ B.ini = t; B.dupla = Math.random() < 0.16; }
  if (!B.ini) return 0;
  const d = t - B.ini, T = 150; // ms
  if (d > T){ if (B.dupla){ B.dupla = false; B.ini = t; } else { B.ini = 0; B.prox = t + rnd(3000, 6000); } return 0; }
  const p = d < T * 0.4 ? d / (T * 0.4) : 1 - (d - T * 0.4) / (T * 0.6); return clamp(p, 0, 1);
}
function nivelFala(dt, t){
  if (usandoAudio && analyser){
    analyser.getByteTimeDomainData(anaBuf); let s = 0; for (let i = 0; i < anaBuf.length; i++){ const v = (anaBuf[i] - 128) / 128; s += v * v; }
    const rms = Math.sqrt(s / anaBuf.length); M.alvo = clamp((rms - 0.02) * 7, 0, 1); M.redondoAlvo = M.alvo > 0.55 && Math.sin(t / 90) > 0.6 ? 1 : 0;
  } else if (M.falando){ // sílabas simuladas (voz do aparelho não expõe o áudio)
    if (t >= M.prox){
      if (t < M.pausaAte){ M.alvo = 0; M.prox = M.pausaAte; }
      else if (Math.random() < 0.1){ M.alvo = 0; M.pausaAte = t + rnd(120, 260); M.prox = M.pausaAte; }
      else { M.amp = 0.35 + 0.65 * Math.pow(Math.random(), 0.7); M.alvo = M.amp; M.redondoAlvo = Math.random() < 0.22 && M.amp > 0.5 ? 1 : 0; M.prox = t + rnd(110, 190); }
    }
  } else { M.alvo = 0; M.redondoAlvo = 0; }
  const k = M.alvo > M.nivel ? 1 - Math.exp(-dt / 38) : 1 - Math.exp(-dt / 75); M.nivel += (M.alvo - M.nivel) * k;
  M.redondo += (M.redondoAlvo - M.redondo) * (1 - Math.exp(-dt / 90));
  const falaAtiva = usandoAudio || M.falando; M.mostra += ((falaAtiva ? 1 : 0) - M.mostra) * (1 - Math.exp(-dt / 70));
}
const cv = $('#cAv'), cx = cv.getContext('2d');
function ajustarCanvas(){ const d = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d); }
window.addEventListener('resize', () => { if (el.classList.contains('aberta')) ajustarCanvas(); });
function pele(o, idx, p){ // pálpebra: preenche entre a linha de cima e a de baixo
  const a = AV.cfg[o], P0 = a[0], P1 = a[1], P2 = a[2], P3 = a[3], P4 = a[4], P5 = a[5];
  const m1 = [P1[0], P1[1] + (P5[1] - P1[1]) * p], m2 = [P2[0], P2[1] + (P4[1] - P2[1]) * p];
  cx.beginPath(); cx.moveTo(P0[0], P0[1]); cx.lineTo(P1[0], P1[1] - 1.2); cx.lineTo(P2[0], P2[1] - 1.2); cx.lineTo(P3[0], P3[1]); cx.lineTo(m2[0], m2[1] + 0.6); cx.lineTo(m1[0], m1[1] + 0.6); cx.closePath();
  cx.fillStyle = AV.pele[idx]; cx.shadowColor = AV.pele[idx]; cx.shadowBlur = 3; cx.fill(); cx.shadowBlur = 0;
  cx.beginPath(); cx.moveTo(P0[0], P0[1]); cx.lineTo(m1[0], m1[1]); cx.lineTo(m2[0], m2[1]); cx.lineTo(P3[0], P3[1]);
  cx.strokeStyle = 'rgba(38,22,18,' + (0.25 + 0.6 * p) + ')'; cx.lineWidth = 1.7; cx.lineJoin = 'round'; cx.stroke();
}
let tAnt = 0;
function quadro(ts){
  if (!el.classList.contains('aberta')) return;
  requestAnimationFrame(quadro);
  if (ts - tAnt < 31) return; const dt = Math.min(100, ts - tAnt); tAnt = ts;
  if (!AV.ok) return;
  const W = cv.width, H = cv.height, iw = AV.cfg.w, ih = AV.cfg.h;
  nivelFala(dt, ts);
  if (ts >= P.prox) sorteiaOlhar(ts);
  const kk = 1 - Math.exp(-dt / 420);
  P.rot += (P.alvoRot + P.viesRot - P.rot) * kk; P.tx += (P.alvoTx + P.viesTx - P.tx) * kk; P.ty += (P.alvoTy + P.viesTy - P.ty) * kk;
  const resp = 1 + 0.0055 * Math.sin(ts / 4600 * 2 * Math.PI), nod = M.nivel * 1.6;
  const S = Math.max(W / iw, H / ih) * 1.07, vis = H / S, cy0 = vis >= ih ? ih / 2 : clamp(340 + 0.1 * vis, vis / 2, ih - vis / 2);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#05070d'; cx.fillRect(0, 0, W, H);
  cx.translate(W / 2, H / 2); cx.scale(S, S); cx.translate(-iw / 2, -cy0);
  cx.translate(360 + P.tx, 790 + P.ty + nod); cx.rotate(P.rot * Math.PI / 180); cx.scale(resp, resp); cx.translate(-360, -790);
  cx.drawImage(AV.img, 0, 0);
  const p = pisca(ts); if (p > 0.02){ pele('olhoE', 0, p); pele('olhoD', 1, p); }
  if (M.mostra > 0.02){
    const b = AV.cfg.boca, pos = clamp(M.nivel, 0, 1) * (ORD.length - 1), i = Math.floor(pos), f = pos - i, g = M.mostra;
    cx.globalAlpha = g; cx.drawImage(AV.bocas[ORD[i]], b.x, b.y, b.w, b.h);
    if (f > 0.03 && i + 1 < ORD.length){ cx.globalAlpha = g * f; cx.drawImage(AV.bocas[ORD[i + 1]], b.x, b.y, b.w, b.h); }
    if (M.redondo > 0.05){ cx.globalAlpha = g * M.redondo * 0.85; cx.drawImage(AV.bocas[4], b.x, b.y, b.w, b.h); }
    cx.globalAlpha = 1;
  }
}

/* ---------- estado da chamada ---------- */
let ativa = false, estado = 'parada', camOn = false, camStream = null, t0 = 0, timerT = null, wake = null;
let interino = '', turnos = 0, ultimoQuadro = 0, hist = [], gen = 0;
let audioCtx = null, audioAtual = null, interromper = null;
const ESTADOS = { conectando: 'Conectando…', ouvindo: 'Ouvindo… fale agora', transcrevendo: 'Entendendo…', pensando: 'Pensando…', falando: 'Falando', espera: 'Toque no 🎙️ para falar', encerrada: 'Encerrada' };
function setEstado(e){ estado = e; const x = $('#cEstado'); x.textContent = ESTADOS[e] || e; x.className = 'c-estado ' + e; window.VeraChamada.estado = e; }
let avisoT; function aviso(t){ const a = $('#cAviso'); a.textContent = t || ''; a.classList.toggle('on', !!t); clearTimeout(avisoT); if (t) avisoT = setTimeout(() => a.classList.remove('on'), 9000); }
function legenda(eu, vera){ if (eu !== undefined) $('#cEu').textContent = eu; if (vera !== undefined) $('#cVera').textContent = vera; }
function vies(emocao){
  const e = emocao || 'neutra';
  P.viesRot = { alegre: -1.2, seria: 0.8, preocupada: 1.6, pensativa: -1.0, neutra: 0 }[e] || 0;
  P.viesTy = { alegre: -3, pensativa: -3, preocupada: 2 }[e] || 0; P.viesTx = { pensativa: -5 }[e] || 0;
}

/* ---------- voz da Vera ---------- */
function dividir(t){ const f = String(t).replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*/g) || [t]; const out = []; let atual = '';
  for (const s of f){ if ((atual + s).length > 150 && atual){ out.push(atual.trim()); atual = s; } else atual += s; } if (atual.trim()) out.push(atual.trim()); return out; }
function frase(f, meuGen){
  return new Promise(res => {
    let feito = false; const fim = () => { if (feito) return; feito = true; clearTimeout(wd); clearTimeout(semVoz); M.falando = false; interromper = null; res(); };
    interromper = () => { try { speechSynthesis.cancel(); } catch(e){} fim(); };
    const rate = VT.ritmoVoz(); const est = f.length * 70 / rate + 1800;
    let wd = setTimeout(fim, est * 1.7 + 2000), iniciou = false;
    const semVoz = setTimeout(() => { if (!iniciou){ M.falando = true; setTimeout(fim, est); } }, 1800); // sem voz no aparelho: boca mexe em silêncio e segue
    if (!('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(VT.paraFala(f)); u.lang = 'pt-BR'; const v = VT.escolherVoz(); if (v) u.voice = v; u.rate = rate; u.pitch = 1.05;
      u.onstart = () => { iniciou = true; M.falando = true; M.prox = 0; };
      u.onboundary = () => { M.prox = 0; };
      const t0 = performance.now();
      const semVozAgora = () => { if (feito || iniciou) return false; if (!M.falando){ M.falando = true; try { if (window.VeraVoz && VeraVoz.falhou) VeraVoz.falhou(f, { voz: VT.escolherVoz(), rate: rate }); } catch(e){} if (!window.__avisoSemVoz){ window.__avisoSemVoz = 1; aviso('Seu aparelho está sem voz em português. Instale uma em Configurações > Idioma > Saída de texto para fala.'); } setTimeout(fim, est); } return true; };
      u.onerror = () => { if (!semVozAgora()) fim(); };
      u.onend = () => { if (performance.now() - t0 < 250 && !iniciou){ semVozAgora(); } else fim(); };
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch(e){}
  });
}
function voltarAOuvir(meu){ if (!ativa || meu !== gen) return; setEstado('espera'); if (maosLivres) setTimeout(() => { if (ativa && meu === gen && estado === 'espera') escutar(true); }, 900); }
async function falarTexto(texto, emocao){
  const meu = gen; setEstado('falando'); pararOuvir(); vies(emocao); legenda(undefined, texto);
  for (const f of dividir(texto)){ if (!ativa || meu !== gen) break; await frase(f, meu); }
  M.falando = false; if (meu === gen) { vies('neutra'); setTimeout(() => { if (estado === 'ouvindo') legenda('', ''); }, 4000); }
}
async function falarClip(nome){
  const meu = gen; setEstado('falando'); pararOuvir();
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') await audioCtx.resume();
    const a = new Audio(BASEURL + '../audio/' + nome + '.mp3'); a.crossOrigin = 'anonymous'; audioAtual = a;
    const src = audioCtx.createMediaElementSource(a); analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024; anaBuf = new Uint8Array(analyser.fftSize); src.connect(analyser); analyser.connect(audioCtx.destination);
    await new Promise((res, rej) => { a.onended = res; a.onerror = rej; interromper = () => { try { a.pause(); } catch(e){} res(); }; usandoAudio = true; a.play().catch(rej); });
  } catch(e){ /* sem áudio: cai para a voz do aparelho */ usandoAudio = false; return false; }
  usandoAudio = false; interromper = null; audioAtual = null; return meu === gen;
}

/* ---------- ouvir: só quando a pessoa toca no 🎙️, para sozinho e NUNCA reinicia sozinho ---------- */
let ctrlOuvir = null, vaziosAuto = 0;
let maosLivres = false; try { maosLivres = localStorage.getItem('vera_maos_livres') === '1'; } catch(e){}
function pararOuvir(){ if (ctrlOuvir){ const c = ctrlOuvir; ctrlOuvir = null; try { c.cancelar(); } catch(e){} } }
function salvarMaos(){ try { localStorage.setItem('vera_maos_livres', maosLivres ? '1' : '0'); } catch(e){} $('#cMaos').setAttribute('aria-pressed', maosLivres ? 'true' : 'false'); }
function escutar(auto){
  if (!ativa || estado === 'pensando' || estado === 'transcrevendo' || ctrlOuvir) return;
  if (!window.VeraOuvir){ aviso('A entrada de voz não carregou. Recarregue a página.'); setEstado('espera'); return; }
  if (!auto){ try { speechSynthesis.cancel(); } catch(e){} } // toque explícito: ela se cala. No automático, VeraOuvir recusa se ela estiver falando
  const meu = gen; interino = ''; aviso('');
  const c = VeraOuvir.iniciar({ auto: !!auto,
    aoEstado: e => { if (!ativa || meu !== gen) return; setEstado(e === 'ouvindo' ? 'ouvindo' : 'transcrevendo'); atualizaMudo(); },
    aoParcial: t => { if (ativa && meu === gen) legenda(t); },
    aoTexto: t => { ctrlOuvir = null; vaziosAuto = 0; atualizaMudo(); if (ativa && meu === gen) turno(t); },
    aoVazio: () => { ctrlOuvir = null; atualizaMudo(); if (!ativa || meu !== gen) return; setEstado('espera'); legenda('', '');
      if (auto && ++vaziosAuto >= 2){ maosLivres = false; salvarMaos(); aviso('Mãos livres desligado porque não ouvi nada. Toque no 🎙️ para falar.'); } else aviso('Não ouvi nada. Toque no 🎙️ e fale perto do aparelho.'); },
    aoErro: m => { ctrlOuvir = null; atualizaMudo(); if (!ativa || meu !== gen) return; setEstado('espera'); maosLivres = false; salvarMaos(); aviso(m); }
  });
  if (c){ ctrlOuvir = c; setEstado('ouvindo'); atualizaMudo(); } else if (!auto) setEstado('espera');
}

/* ---------- um turno: você fala -> ela pensa -> responde -> volta a ouvir ---------- */
function quadroCamera(){
  if (!camOn) return null; const v = $('#cCam'); if (!v.videoWidth) return null;
  const c = document.createElement('canvas'); const w = 384; c.width = w; c.height = Math.round(v.videoHeight * w / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  const d = c.toDataURL('image/jpeg', 0.6).split(',')[1]; ultimoQuadro = Date.now(); return { mime: 'image/jpeg', data: d }; // fica só na memória, vai para a IA e é descartado
}
async function turno(texto, exibir){
  if (!ativa) return; const meu = gen; pararOuvir(); setEstado('pensando'); legenda(exibir || texto, ''); vies('pensativa');
  const midia = camOn ? quadroCamera() : null; turnos++;   // no máximo 1 quadro por fala; vai só para a IA e é descartado
  const antes = hist.slice(-14); hist.push({ role: 'user', text: exibir || texto });
  let r; try { r = await VT.pensar(texto, midia, antes, VT.PESSOAL ? EXTRA_PESSOAL : EXTRA_CLIENTE); } catch(e){ r = { fala: 'Opa, deu um tropeço aqui. Pode repetir, por favor?', emocao: 'preocupada', fonte: 'erro' }; }
  if (!ativa || meu !== gen) return;
  hist.push({ role: 'vera', text: r.fala }); VT.registrar('user', exibir || texto); VT.registrar('vera', r.fala, 'chamada de vídeo · ' + r.fonte);
  window.VeraChamada.fonte = r.fonte; window.VeraChamada.ultimaFala = r.fala;
  await falarTexto(r.fala, r.emocao || 'neutra'); voltarAOuvir(meu);
}

/* ---------- câmera do dono ---------- */
async function alternarCamera(){
  if (camOn){ if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; camOn = false; $('#cCam').srcObject = null; }
  else {
    try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }); $('#cCam').srcObject = camStream; await $('#cCam').play(); camOn = true; aviso('Câmera ligada. A Vera olha 1 imagem a cada fala, só para conversar melhor. Nada é gravado nem guardado. Para desligar, toque no 📷.'); }
    catch(e){ aviso('Sem permissão da câmera. Tudo bem: a chamada segue só com voz.'); setTimeout(() => aviso(''), 4500); camOn = false; }
  }
  $('#cMini').classList.toggle('on', camOn); $('#cCamBtn').setAttribute('aria-pressed', camOn ? 'true' : 'false');
}
function atualizaMudo(){ const ou = !!ctrlOuvir; $('#cMudo').setAttribute('aria-pressed', ou ? 'true' : 'false'); $('#cMudo').textContent = ou ? '■' : '🎙️'; $('#cMudo').setAttribute('aria-label', ou ? 'Parar de falar (terminei)' : 'Falar com a Vera'); }
function tocouMic(){
  if (!ativa) return;
  if (ctrlOuvir){ ctrlOuvir.parar(); return; }   // terminei de falar
  if (estado === 'falando'){ gen++; if (interromper) interromper(); M.falando = false; usandoAudio = false; setEstado('espera'); } // interrompe a Vera e já ouve
  if (estado === 'pensando' || estado === 'transcrevendo' || estado === 'conectando') return;
  escutar(false);
}
function alternarMaos(){ maosLivres = !maosLivres; vaziosAuto = 0; salvarMaos(); aviso(maosLivres ? 'Mãos livres ligado: depois que eu falar, eu ouço uma vez sozinha.' : 'Mãos livres desligado: toque no 🎙️ para falar.'); }


/* ---------- câmera: ajudas para "Olha pra mim" e "Ler documento" ---------- */
function pausarCamera(){ // devolve true se a câmera da frente estava ligada
  const estava = camOn; if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; camOn = false; $('#cCam').srcObject = null;
  $('#cMini').classList.remove('on'); $('#cCamBtn').setAttribute('aria-pressed', 'false'); return estava;
}
function pausarEscuta(){ pararOuvir(); atualizaMudo(); try { speechSynthesis.cancel(); } catch(e){} if (estado === 'ouvindo' || estado === 'falando') setEstado('espera'); }
function retomar(religarCamera){ if (ativa && estado !== 'pensando') setEstado('espera'); if (religarCamera && ativa && !camOn) alternarCamera(); } // chamado direto num toque (iPhone)
async function falarFora(texto, emocao){ if (!ativa) return; const m = gen; await falarTexto(texto, emocao || 'neutra'); voltarAOuvir(m); }
async function olharAgora(){
  if (!ativa || estado === 'pensando' || estado === 'transcrevendo' || estado === 'conectando') return;
  pararOuvir(); atualizaMudo();
  if (estado === 'falando'){ gen++; if (interromper) interromper(); M.falando = false; usandoAudio = false; }
  if (!camOn){ const p = alternarCamera(); await p; if (!camOn) { setEstado('espera'); return; } await new Promise(r => setTimeout(r, 450)); }
  turno(PEDIDO_OLHAR, 'Olha pra mim 👀');
}

/* ---------- ligar / desligar ---------- */
async function wakeLock(){ try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch(e){} }
async function ligar(){
  if (ativa) return; ativa = true; gen++; hist = []; turnos = 0; vaziosAuto = 0; ctrlOuvir = null; atualizaMudo(); salvarMaos(); aviso(''); legenda('', '');
  el.classList.add('aberta'); $('#cConectando').classList.remove('off'); setEstado('conectando'); ajustarCanvas(); wakeLock();
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch(e){}
  try { await carregarAvatar(); } catch(e){ aviso('Não consegui carregar o rosto da Vera (' + e.message + ').'); }
  sorteiaOlhar(performance.now()); B.prox = performance.now() + 1800; requestAnimationFrame(quadro);
  t0 = Date.now(); clearInterval(timerT); timerT = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); $('#cTempo').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  await new Promise(r => setTimeout(r, 900)); $('#cConectando').classList.add('off');
  const meu = gen; const g = VT.saudacaoLocal(); legenda('', g.texto); vies('alegre'); hist.push({ role: 'vera', text: g.texto });
  const ok = await falarClip(g.clip);   // voz original da Vera (Francisca), boca pelo volume real do áudio
  if (!ativa || meu !== gen) return;
  if (!ok) await falarTexto(g.texto, 'alegre');
  vies('neutra'); voltarAOuvir(meu); aviso('Toque no 🎙️ para falar. Toque de novo quando terminar.');
}
function desligar(){
  if (!ativa) return; ativa = false; gen++; pararOuvir(); atualizaMudo(); try { speechSynthesis.cancel(); } catch(e){} if (audioAtual) { try { audioAtual.pause(); } catch(e){} audioAtual = null; }
  usandoAudio = false; M.falando = false; clearInterval(timerT); const dur = Math.floor((Date.now() - t0) / 1000);
  if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; camOn = false; $('#cCam').srcObject = null; $('#cMini').classList.remove('on'); $('#cCamBtn').setAttribute('aria-pressed', 'false');
  try { if (wake) wake.release(); } catch(e){} wake = null; setEstado('encerrada'); el.classList.remove('aberta');
  VT.toast('Chamada encerrada · ' + Math.floor(dur / 60) + ' min ' + (dur % 60) + ' s');
}
function tocouNaTela(){ if (estado === 'falando' && interromper){ gen++; interromper(); M.falando = false; usandoAudio = false; const m = gen; setTimeout(() => voltarAOuvir(m), 200); } }
document.addEventListener('visibilitychange', () => { if (!ativa) return; if (document.hidden){ pararOuvir(); atualizaMudo(); if (estado === 'ouvindo' || estado === 'transcrevendo') setEstado('espera'); } else wakeLock(); });
$('#btnChamada').onclick = () => { const p = $('#pin'); if (p && p.classList.contains('open')) return; ligar(); };
$('#cDesligar').onclick = desligar; $('#cMudo').onclick = tocouMic; $('#cMaos').onclick = alternarMaos; $('#cOlhar').onclick = olharAgora;
if ($('#cDoc')) $('#cDoc').onclick = () => { if (window.VeraDocumento) window.VeraDocumento.abrir(); }; $('#cCamBtn').onclick = alternarCamera; $('#cToque').onclick = tocouNaTela;
window.VeraChamada = { estado: 'parada', ligada: () => ativa, nivelBoca: () => M.nivel, fonte: '', ultimaFala: '', ligar, desligar, falar: falarFora, pausarCamera, pausarEscuta, retomar, camera: () => camOn };
});
})();
