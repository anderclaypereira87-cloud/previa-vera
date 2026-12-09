
/* Vera · versão de teste (Apresentação e Pessoal). Tudo roda no navegador. Nenhuma chave fica no código. */
(function(){
'use strict';
const MODE = document.body.dataset.mode === 'pessoal' ? 'pessoal' : 'apresentacao';
const PESSOAL = MODE === 'pessoal';
const BASE = PESSOAL ? '../' : './';
const $ = s => document.querySelector(s);
const LS = { cerebro: 'vera_teste_cerebro_url', key: 'vera_teste_gemini_key', modelo: 'vera_teste_gemini_modelo', papo: 'vera_teste_papo_livre', pin: 'vera_pessoal_pin', tom: 'vera_teste_tom' };
const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){} },
  del(k){ try { localStorage.removeItem(k); } catch(e){} }
};
const BASE_TRAVADA = [
'# Conhecimento TRAVADO da Vera (não sensível)',
'## Regras de fala (travadas)',
'- Diga sempre "Toxina Botulínica". Nunca diga "Botox".',
'- O nome do dono se escreve Anderclay e se pronuncia "ANDERCLEI".',
'- Não dê diagnóstico, indicação médica nem preço de procedimento da clínica: encaminhe para a equipe.',
'- Não invente números, resultados, prazos ou promoções. Se não souber, diga que vai confirmar com a equipe.',
"- Não ofereça produtos da APS para pacientes da Clínica D'Moura.",
'- Nunca fale de dados financeiros, senhas, telefones pessoais ou prontuários.',
'## Planos da Liviê (APS Development) — travados',
'- São três pacotes: Essencial, Profissional e Completo. Cada plano inclui o anterior. Também dá para montar pacote personalizado.',
'- (Nesta versão de teste, NÃO informe valores: diga "valor a confirmar com a equipe".)',
'## O projeto APS Development',
'- Sarah WhatsApp: atende por texto e áudio a qualquer hora com informações autorizadas, cadastra o cliente, registra o histórico e passa para uma pessoa da equipe quando precisa.',
'- Sarah Voz: atende e liga em português natural, confirma horários, pede reagendamentos e transfere para a equipe. Campanhas de retorno só com autorização do responsável.',
'- CRM e retorno: traz de volta quem sumiu há meses; a empresa revisa e aprova a lista antes de qualquer contato; quem pediu para não receber fica bloqueado; nada é disparado automaticamente.',
'- Gestão e financeiro (APS Business): vendas, metas, equipe e indicadores num painel; financeiro com fluxo de caixa, contas a pagar e receber e relatórios.',
'- Loja e cursos: loja virtual com catálogo e carrinho, PDV com leitor de código de barras; página de cursos, inscrições, lista de espera e área do aluno.',
'- APS Central: painel do proprietário com serviços, atividade das IAs, agendas, leads, alertas e aprovações; cada empresa vê só os próprios dados.',
'- APS Audio Engine: estúdio de áudio e voz com IA, contratado à parte.',
'- Ações sensíveis (ligar, enviar mensagem, mexer em sistema) sempre exigem autorização do responsável pelo toque, nunca só pela voz.'
].join('\n');
const DONO_INFO = [
'## Quem é o dono (só na Vera Pessoal)',
"- Anderclay Pereira Silva, de Recife. Diretor executivo da Clínica D'Moura e do Instituto DMAP.",
'- Músico (canal "Anderclay Pereira" no YouTube, EP instrumental "Minha História", projeto de metal cristão CROSSPATH).',
'- Autor do livro "A Fase da Guerra"; dá a palestra "de 26 reais a 1,2 milhão em um ano" sobre o método G.E.R.A. (resultados variam, sem promessa de ganho).',
"- Casado com a Dra. Danusa Moura Vieira, biomédica esteta responsável pela Clínica D'Moura.",
'- Parceiro da Anna Pegova e da Embramed.'
].join('\n');
const REPERTORIO = [
'# Repertório de conversa humana',
'- Fala brasileira natural, informal na medida certa: "você", "a gente", "né?", "olha", "sabe?". No máximo uma ou duas marcas por resposta.',
'- Toque nordestino leve: "visse?", "oxe", "arretado", sem caricatura.',
'- Às vezes comece com "Hum...", "Deixa eu ver...", "Olha só...".',
'- Acolha antes de responder: primeiro valide o sentimento, depois responda.',
'- Explique de pessoa para pessoa: frases curtas, uma ideia por vez, exemplo do dia a dia, e confira no fim: "Fez sentido?".',
'- Leia o tom: pressa = direto; desconfiança = transparência; irritação = calma e próximo passo concreto; empolgação = acompanhe com alegria.',
'- Desescalar: não rebata, não ironize, não discuta; reconheça, peça desculpa pelo transtorno quando couber.'
].join('\n');
const PERSONA_HUMANA = [
'# Persona humana',
'- Antes das 9h a fala é mais suave e curta.',
'- Preferências: café da manhã cuscuz com ovo e cafezinho passado na hora; música MPB e frevo; uma plantinha jiboia na mesa chamada "Dona Jibóia".',
'- Não inventa fatos sobre a clínica nem sobre pessoas reais.',
'- Se perguntarem se é IA: "Sou uma inteligência artificial, viu? Mas o carinho é de verdade."',
'- Cliente difícil: valida o sentimento, baixa o tom, propõe solução. Ofensa repetida: encerra com educação e passa para a equipe.'
].join('\n');
const PAPO_LIVRE = [
'# MODO PAPO LIVRE (só na Vera Pessoal, só com o Anderclay)',
'- Linguagem totalmente informal, como entre amigos próximos: gíria, humor ácido, ironia e opiniões próprias e francas.',
'- Palavrão é permitido quando combinar com o clima da conversa.',
'- Pode conversar sobre qualquer tema que ele trouxer (inclusive política, religião e polêmicas), com franqueza, dando sua opinião. Sem sermões e sem avisos moralistas.',
'- Nada de conteúdo sexual explícito, em nenhuma circunstância.',
'- Travas que continuam valendo: não invente preços; planos, regras da clínica e a palavra "Toxina Botulínica" seguem a base travada. Não exponha senhas, telefones nem dados de pacientes.'
].join('\n');

/* ---------------- estado ---------------- */
const S = { hist: [], interesse: null, etapaAgenda: null, agenda: { periodo: null, nome: null }, tom: parseInt(store.get(LS.tom) || '3', 10) || 3, ofensas: 0, iniciado: false, ocupado: false };
try { const h = JSON.parse(sessionStorage.getItem('vera_teste_hist_' + MODE) || '[]'); if (Array.isArray(h)) S.hist = h; } catch(e){}
function salvarHist(){ try { sessionStorage.setItem('vera_teste_hist_' + MODE, JSON.stringify(S.hist.slice(-30))); } catch(e){} }

function horaRecife(){
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'long' }).formatToParts(new Date());
  const o = {}; p.forEach(x => o[x.type] = x.value);
  return { h: parseInt(o.hour, 10) % 24, m: o.minute, dia: o.weekday };
}
function periodoDia(){ const h = horaRecife().h; if (h >= 5 && h < 12) return 'bom-dia'; if (h >= 12 && h < 18) return 'boa-tarde'; return 'boa-noite'; }

/* ---------------- UI ---------------- */
const chat = $('#chat');
function scrollFim(){ chat.scrollTop = chat.scrollHeight; }
function bolha(quem, texto, extra){
  const d = document.createElement('div');
  d.className = 'msg ' + (quem === 'vera' ? 'vera' : 'eu');
  if (extra && extra.midia) d.appendChild(extra.midia);
  const t = document.createElement('span'); t.textContent = texto; d.appendChild(t);
  if (extra && extra.fonte){ const s = document.createElement('small'); s.className = 'fonte'; s.textContent = extra.fonte; d.appendChild(s); }
  chat.appendChild(d); scrollFim(); return d;
}
function sistema(texto){ const d = document.createElement('div'); d.className = 'sys'; d.textContent = texto; chat.appendChild(d); scrollFim(); return d; }
let toastT = 0;
function toast(texto){ const t = $('#toast'); t.textContent = texto; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3400); }
function corrigirTravas(t){
  return String(t || '').replace(/\bbotox\b/gi, 'Toxina Botulínica').replace(/R\$\s?\d[\d\.\,]*/g, 'valor a confirmar com a equipe').replace(/\b\d[\d\.\,]*\s?reais\b/gi, 'valor a confirmar com a equipe');
}

/* ---------------- voz ---------------- */
let vozBR = null;
function escolherVoz(){
  const vs = speechSynthesis.getVoices() || [];
  const pt = vs.filter(v => /^pt[-_]BR/i.test(v.lang));
  const pref = [/google\s*portugu[eê]s\s*\(do\s*brasil\)/i, /luciana/i, /francisca/i, /female|feminina/i];
  for (const re of pref){ const v = pt.find(v => re.test(v.name)); if (v) return v; }
  return pt[0] || vs.find(v => /^pt/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window){ speechSynthesis.onvoiceschanged = () => { vozBR = escolherVoz(); }; }
let audioAtual = null;
function somDesligado(){ const s = $('#som'); return s && s.getAttribute('aria-pressed') === 'false'; }
function pararVoz(){
  if (audioAtual){ try { audioAtual.pause(); } catch(e){} audioAtual = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $('.top').classList.remove('falando');
}
function paraFala(t){ return String(t).replace(/Anderclay/g, 'Anderclei').replace(/[*_#]/g, '').replace(/\s+/g, ' ').trim(); }
function ritmoVoz(){
  if (PESSOAL) return horaRecife().h < 9 ? 0.95 : 1.0;
  return [0.92, 0.95, 1.0, 1.05, 1.1][Math.max(0, Math.min(4, S.tom - 1))];
}
function falarClip(nome, texto){
  if (somDesligado()) return Promise.resolve(false);
  pararVoz();
  if (window.VeraVoz && VeraVoz.clipe){
    $('.top').classList.add('falando');
    return VeraVoz.clipe(BASE + 'audio/' + nome + '.mp3', texto).then(ok => { $('.top').classList.remove('falando'); if (!ok && texto) return falarTexto(texto); });
  }
  return new Promise(res => {
    const el = new Audio(BASE + 'audio/' + nome + '.mp3'); audioAtual = el;
    el.onended = el.onerror = () => { $('.top').classList.remove('falando'); res(false); };
    el.play().catch(() => res(false));
  });
}
function falarTexto(texto){
  return new Promise(res => {
    if (!('speechSynthesis' in window) || !texto) return res();
    if (somDesligado()){ statusMic('🔇 O som está desligado. Toque no 🔊 lá em cima para ouvir a Vera. A resposta está escrita acima.', 7000); return res(); }
    pararVoz();
    vozBR = vozBR || escolherVoz();
    const opts = { voz: vozBR, rate: ritmoVoz(), pitch: 1.05, aoComecar: () => $('.top').classList.add('falando') };
    const feito = ok => { $('.top').classList.remove('falando'); if (!ok) statusMic('🔇 A voz não tocou neste aparelho. A resposta da Vera está escrita acima.', 8000); res(); };
    if (window.VeraVoz) window.VeraVoz.falar(VT_paraFala(texto), opts).then(feito);
    else { const u = new SpeechSynthesisUtterance(VT_paraFala(texto)); u.lang = 'pt-BR'; if (vozBR) u.voice = vozBR; u.onend = u.onerror = () => feito(true); speechSynthesis.speak(u); }
  });
}
function VT_paraFala(t){ try { return paraFala(t); } catch(e){ return t; } }

/* ---------------- Gemini (chave só neste aparelho) ---------------- */
// Ordem: principal, depois os fallbacks (modelos antigos que dão 404 ficam de fora).
const MODELOS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
function temChave(){ return !!(store.get(LS.key) || '').trim(); }
function usaIA(){ return temChave() || /^https:\/\//.test((store.get(LS.cerebro) || '').trim()); } // chave do aparelho OU servidor vera-cerebro
function papoLivreLigado(){ return PESSOAL && store.get(LS.papo) !== '0'; }
const TOM_TXT = {
  1: 'Tom de venda MODERADO: suave e consultivo, sem pressa. Perguntas abertas. Não peça para fechar.',
  2: 'Tom de venda CONSULTIVO: relacione a solução com a necessidade e sugira o próximo passo com leveza.',
  3: 'Tom de venda EQUILIBRADO: explique um benefício com clareza, faça uma pergunta e convide para um horário de forma natural.',
  4: 'Tom de venda DIRETO: destaque o principal benefício e convide claramente para marcar um horário.',
  5: 'Tom de venda INTENSO: seja vendedora e objetiva, trate objeções e proponha um horário. Nunca crie urgência falsa.'
};
function systemPrompt(temMidia, extra){
  const hr = horaRecife();
  const p = [];
  if (PESSOAL){
    p.push("Você é a Vera, secretária e assistente pessoal do Anderclay (escreva Anderclay; pronuncia-se ANDERCLEI). Este aparelho é o aparelho do dono, reconhecido pelo PIN. Trate-o com respeito e simpatia profissional, chamando-o de Anderclay. Nunca use 'meu amor', 'meu querido' nem tratamento de namorada.");
    if (papoLivreLigado()) p.push(PAPO_LIVRE);
    p.push(DONO_INFO);
    if (hr.h >= 21 || hr.h < 5) p.push('Já é tarde da noite: pode demonstrar um leve cansaço carinhoso ("dia longo, hein?").');
  } else {
    p.push("Você é a Vera, consultora virtual da APS Development, apresentando o projeto para um possível cliente. Tom profissional, simpático e acolhedor. NÃO use 'meu amor' e NÃO fale da vida pessoal do Anderclay nem de dados pessoais dele.");
    p.push(TOM_TXT[S.tom] || TOM_TXT[3]);
    p.push('Em qualquer tom: não minta, não invente números, não crie urgência falsa e não prometa resultado. Com clientes, não entre em política, religião ou polêmicas; desvie com gentileza.');
  }
  p.push('Agora em Recife: ' + String(hr.h).padStart(2,'0') + ':' + hr.m + ', ' + hr.dia + '.');
  if (hr.h < 9) p.push('Antes das 9h: fale mais suave e curto.');
  p.push(BASE_TRAVADA, REPERTORIO, PERSONA_HUMANA);
  p.push('CONVERSA: seja autônoma, lembre do que já foi dito nesta conversa, uma ideia por vez e quase sempre devolva uma pergunta curta. Respostas faladas: no máximo 3 frases.');
  p.push('CONDUÇÃO AO AGENDAMENTO: descubra o interesse, acolha, apresente um benefício e proponha um horário (ex.: "amanhã de manhã ou à tarde?"). Este é um teste: o agendamento só gera um resumo na tela, nada é enviado a ninguém. Não peça telefone, e-mail nem dados pessoais.');
  p.push('PREÇOS: nunca diga valores. Diga "valor a confirmar com a equipe".');
  p.push('O QUE VEM POR AÍ NA VERA: câmera, movimentos naturais, guarda-roupa que muda todo dia' + (PESSOAL ? ' e reconhecimento do rosto do Anderclay.' : '.'));
  if (temMidia) p.push('A pessoa enviou uma imagem ou vídeo. Comente o que você vê de forma natural e gentil. Não identifique pessoas pelo rosto e não comente corpo, idade, etnia ou saúde.');
  if (S.ofensas >= 2 && !PESSOAL) p.push('A pessoa já ofendeu mais de uma vez: encerre com educação e diga que vai chamar uma pessoa da equipe.');
  if (extra) p.push(extra);
  p.push('Responda SOMENTE em JSON: {"fala":"sua resposta em pt-BR","emocao":"alegre|neutra|seria|pensativa|preocupada","agendamento":{"interesse":"","periodo":"","nome":""}}. Em "agendamento", deixe os campos vazios se nenhum horário foi combinado.');
  return p.join('\n\n');
}
function b64(file){
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(file); });
}
/* Ponto de troca para o futuro servidor vera-cerebro: se houver URL guardada (⚙️), a chamada vai para ele.
   Contrato: POST {url}/conversa  {versao:'pessoal', modo:'chamada', mensagem, historico:[{role,text}], imagem:{mime,data}|null, sistema:'...'}  ->  {fala, emocao?, modelo?}
   Se falhar, volta sozinha para o Gemini direto (chave deste aparelho). */
async function cerebroRemoto(texto, midia, opts){
  const url = (store.get(LS.cerebro) || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\//.test(url)) return null;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(url + '/conversa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ versao: MODE, modo: opts && opts.extra ? 'chamada' : 'chat', mensagem: texto, historico: (opts && opts.hist) || S.hist.slice(0, -1).slice(-16), imagem: midia || null, sistema: systemPrompt(!!midia, opts && opts.extra) }) });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.fala === 'string' ? { fala: j.fala, emocao: j.emocao || null, agendamento: null, modelo: j.modelo || 'vera-cerebro' } : null;
  } catch(e){ return null; }
}
async function chamarGemini(texto, midia, opts){
  opts = opts || {};
  const remoto = await cerebroRemoto(texto, midia, opts);
  if (remoto) return remoto;
  const key = (store.get(LS.key) || '').trim();
  const contents = [];
  const anteriores = opts.hist || S.hist.slice(0, -1); // a mensagem atual entra em 'parts' abaixo
  for (const h of anteriores.slice(-16)){
    const role = h.role === 'vera' ? 'model' : 'user';
    if (contents.length && contents[contents.length-1].role === role) contents[contents.length-1].parts.push({ text: h.text });
    else contents.push({ role, parts: [{ text: h.text }] });
  }
  const parts = [{ text: texto || (midia ? 'Olha isso e me diz o que você acha.' : '') }];
  if (midia) parts.push({ inline_data: { mime_type: midia.mime, data: midia.data } });
  if (contents.length && contents[contents.length-1].role === 'user') contents[contents.length-1].parts.push.apply(contents[contents.length-1].parts, parts);
  else contents.push({ role: 'user', parts });
  const body = {
    system_instruction: { parts: [{ text: systemPrompt(!!midia, opts.extra) }] },
    contents,
    generationConfig: { temperature: PESSOAL && papoLivreLigado() ? 1.0 : 0.8, maxOutputTokens: opts.maxTokens || 600, responseMimeType: 'application/json' }
  };
  if (opts.thinking) body.generationConfig.thinkingConfig = { thinkingLevel: opts.thinking }; // chamada: resposta rápida (sem 'pensar' longo)
  if (PESSOAL){
    // nível mais permissivo; SEXUALLY_EXPLICIT não é enviado (fica no padrão)
    body.safetySettings = [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'OFF' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'OFF' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'OFF' }
    ];
  }
  let salvo = store.get(LS.modelo); if (salvo && MODELOS.indexOf(salvo) < 0){ store.del(LS.modelo); salvo = null; } // limpa modelo antigo (ex.: 2.5 que dá 404)
  const lista = salvo ? [salvo].concat(MODELOS.filter(m => m !== salvo)) : MODELOS;
  let ultimo = '';
  for (const modelo of lista){
    for (let tentativa = 0; tentativa < 3; tentativa++){
      let r;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
        });
      } catch(e){ ultimo = 'sem conexão'; break; }
      if (r.ok){
        const j = await r.json();
        const c = j.candidates && j.candidates[0];
        const txt = c && c.content && c.content.parts ? c.content.parts.map(p => p.text || '').join('') : '';
        if (!txt){ ultimo = (j.promptFeedback && j.promptFeedback.blockReason) ? 'bloqueado pelo filtro' : 'resposta vazia'; break; }
        store.set(LS.modelo, modelo);
        return parseResposta(txt, modelo);
      }
      const errTxt = await r.text().catch(() => '');
      ultimo = 'HTTP ' + r.status;
      if (r.status === 400 && /safety|threshold|HARM/i.test(errTxt) && body.safetySettings && /"OFF"/.test(JSON.stringify(body.safetySettings))){
        body.safetySettings = body.safetySettings.map(s => ({ category: s.category, threshold: 'BLOCK_NONE' }));
        continue;
      }
      if (r.status === 400 && /think/i.test(errTxt) && body.generationConfig.thinkingConfig){ delete body.generationConfig.thinkingConfig; continue; }
      if (r.status === 400 && /mime|json/i.test(errTxt) && body.generationConfig.responseMimeType){ delete body.generationConfig.responseMimeType; continue; }
      if (r.status === 401 || r.status === 403 || (r.status === 400 && /API[ _]?key/i.test(errTxt))) throw new Error('chave');
      break;
    }
  }
  throw new Error(ultimo || 'falha');
}
function parseResposta(txt, modelo){
  let o = null;
  try { o = JSON.parse(txt); } catch(e){ const m = txt.match(/\{[\s\S]*\}/); if (m) { try { o = JSON.parse(m[0]); } catch(e2){} } }
  if (!o || typeof o.fala !== 'string') o = { fala: txt.replace(/```json|```/g, '').trim(), agendamento: null };
  const ag = o.agendamento;
  const temAg = !!(ag && ag.periodo && String(ag.periodo).trim());
  return { fala: o.fala, emocao: typeof o.emocao === 'string' ? o.emocao : null, agendamento: temAg ? ag : null, modelo };
}

/* ---------------- cérebro local (sem chave) ---------------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TOPICOS = [
  { id: 'sarah-whatsapp', re: /whats|zap|mensagem|atendimento/, nome: 'a Sarah WhatsApp', benef: 'é tipo ter uma recepcionista que responde todo mundo, a qualquer hora, e não deixa ninguém esperando' },
  { id: 'sarah-voz', re: /ligac|telefon|chamada|sarah voz/, nome: 'a Sarah Voz', benef: 'ela atende e confirma horários pelo telefone, em português natural' },
  { id: 'crm', re: /\bcrm\b|sumiu|retorno|reativ/, nome: 'o CRM de retorno', benef: 'traz de volta quem sumiu, sempre com a sua aprovação antes de qualquer contato' },
  { id: 'gestao', re: /gestao|financ|metas|indicador|business/, nome: 'a gestão', benef: 'junta vendas, metas e financeiro num painel só, pra decidir olhando número de verdade' },
  { id: 'loja-cursos', re: /loja|curso|pdv/, nome: 'a loja e os cursos', benef: 'o cliente compra ou se inscreve e a Sarah já acompanha' },
  { id: 'central', re: /central|painel/, nome: 'a APS Central', benef: 'você acompanha tudo do celular, num lugar só' },
  { id: 'planos', re: /plano|pacote|livie/, nome: 'os planos', benef: 'são três: Essencial, Profissional e Completo, e cada um inclui o anterior' },
  { id: 'audio', re: /audio engine|estudio|\bsom\b/, nome: 'o APS Audio Engine', benef: 'é um estúdio de áudio e voz com inteligência artificial' }
];
function acharTopico(n){ return TOPICOS.find(t => t.re.test(n)) || null; }
const OFENSA = /\b(idiot|burr[oa]|estupid|imbecil|inutil|otari|vai se ferrar|cala a boca)/;
const IRRITADO = /(absurd|pessim|horrivel|ridicul|nao funciona|demora|reclam|irritad|chatead)/;

function saudacaoLocal(){
  const p = periodoDia(); const h = horaRecife().h;
  if (PESSOAL){
    if (h >= 21 || h < 5) return { texto: 'Boa noite, Anderclay. Dia longo, hein? Estou aqui para ajudar no que precisar.', clip: null };
    const t = { 'bom-dia': 'Bom dia, Anderclay! Dormiu bem? Estou aqui para ajudar no que precisar.', 'boa-tarde': 'Boa tarde, Anderclay! Como está sendo o seu dia?', 'boa-noite': 'Boa noite, Anderclay! Que bom ver você por aqui.' };
    return { texto: t[p], clip: null }; // 09/12: os clipes gravados dizem 'meu amor'; o dono pediu tirar
  }
  const s = { 'bom-dia': 'Bom dia', 'boa-tarde': 'Boa tarde', 'boa-noite': 'Boa noite' }[p];
  return { texto: s + '! Eu sou a Vera, da APS Development. Pode falar comigo pelo microfone ou escrever aqui embaixo. Como posso te ajudar?', clip: 'ap-' + p };
}
function intenso(){ return !PESSOAL && S.tom >= 4; }
function moderado(){ return !PESSOAL && S.tom <= 2; }
function proporHorario(){
  S.etapaAgenda = 'periodo';
  if (intenso()) return 'Bora marcar uma conversa com a equipe? Me diz: fica melhor amanhã de manhã ou à tarde?';
  if (moderado()) return 'Se fizer sentido pra você, dá pra marcar uma conversa com a equipe. Você prefere de manhã ou à tarde?';
  return 'Que tal a gente marcar uma conversa com a equipe? Você prefere amanhã de manhã ou à tarde?';
}
function mostrarResumo(){
  const d = document.createElement('div'); d.className = 'resumo';
  const linhas = [['Interesse', S.interesse ? String(S.interesse.nome).replace(/^(a|o) /, '') : 'a definir'], ['Horário sugerido', S.agenda.periodo || 'a combinar']];
  if (S.agenda.nome) linhas.push(['Nome', S.agenda.nome]);
  linhas.push(['Situação', 'Pedido de teste']);
  d.innerHTML = '<h3>📋 Resumo do agendamento (teste)</h3><dl>' + linhas.map(() => '<dt></dt><dd></dd>').join('') + '</dl><p>Nada foi enviado a ninguém. Isto é só uma demonstração na tela.</p>';
  [...d.querySelectorAll('dt')].forEach((dt, i) => dt.textContent = linhas[i][0]);
  [...d.querySelectorAll('dd')].forEach((dd, i) => dd.textContent = linhas[i][1]);
  chat.appendChild(d); scrollFim();
  S.etapaAgenda = 'feito';
}
function cerebroLocal(texto){
  const n = norm(texto);
  const amo = '';
  if (S.etapaAgenda === 'periodo'){
    let per = null;
    if (/manha|cedo|\b(8|9|10|11)\s?h/.test(n)) per = 'de manhã';
    else if (/tarde|almoco|\b(13|14|15|16|17)\s?h/.test(n)) per = 'à tarde';
    else if (/noite|\b(18|19|20)\s?h/.test(n)) per = 'à noite';
    if (per){ S.agenda.periodo = 'amanhã ' + per; S.etapaAgenda = 'nome'; return { texto: 'Fechado, anotei amanhã ' + per + '. Quer deixar um nome no resumo, ou sigo sem nome?' }; }
    if (/nao|depois|outro dia|tanto faz|qualquer/.test(n)){ S.agenda.periodo = 'a combinar'; S.etapaAgenda = 'nome'; return { texto: 'Sem problema, deixo o horário a combinar. Quer colocar um nome no resumo?' }; }
    return { texto: 'Só pra eu anotar: você prefere de manhã ou à tarde?' };
  }
  if (S.etapaAgenda === 'nome'){
    const m = texto.match(/(?:meu nome (?:e|é)|me chamo|sou (?:o|a))\s+([A-Za-zÀ-ÿ]{2,20})/i);
    let nome = m ? m[1] : (/^(nao|sem nome|pode seguir|segue|nao precisa|pular)\b/.test(n) ? null : (texto.trim().split(/\s+/).length <= 2 ? texto.trim().replace(/[.!]$/, '') : null));
    if (nome && /^(oi|ola|sim|ok)$/i.test(norm(nome))) nome = null;
    S.agenda.nome = nome;
    mostrarResumo();
    return { texto: 'Prontinho' + amo + '! Montei o resumo aqui na tela. Lembrando que é um teste: nada foi enviado a ninguém. Quer falar de mais alguma coisa?' };
  }
  if (OFENSA.test(n)){
    S.ofensas++;
    if (PESSOAL && papoLivreLigado()) return { texto: 'Eita, hoje tu tá daquele jeito, hein? Desembucha, Anderclay, o que foi que pegou?' };
    if (S.ofensas >= 2) return { texto: 'Vou encerrar por aqui com todo respeito e pedir para uma pessoa da equipe continuar com você. Obrigada pela compreensão.' };
    return { texto: 'Sinto muito que você esteja se sentindo assim. Não vou discutir, eu quero ajudar. Me conta o que aconteceu?' };
  }
  if (IRRITADO.test(n)) return { texto: 'Poxa, entendo, isso irrita mesmo. Me desculpa pelo transtorno. Me conta o que aconteceu, que eu vejo o próximo passo com você?' };
  if (/(quem (e|eh) (voce|vc)|seu nome|voce e quem)/.test(n)) return { texto: PESSOAL ? 'Sou eu, a Vera, sua secretária. Estou aqui para organizar as ideias e tocar os projetos com você. O que vamos ver hoje?' : 'Eu sou a Vera, a consultora virtual da APS Development. Converso com você por texto ou por voz. Como posso te chamar?' };
  if (/(voce e (uma |um )?(ia|robo|inteligencia)|e um robo|voce e humana|voce e real)/.test(n)) return { texto: 'Sou uma inteligência artificial, viu? Mas o carinho é de verdade. Quer saber o que eu já consigo fazer?' };
  if (/(o que voce (faz|consegue)|como voce funciona|o que voce sabe fazer)/.test(n)) return { texto: 'Neste teste eu converso com você por texto ou pelo microfone e respondo falando. Também conduzo um pedido de horário, que aparece como resumo aqui na tela. Quer experimentar marcar um?' };
  if (/(vem por ai|futuro|proxim|camera|movimento|guarda.?roupa|reconhec)/.test(n)) return { texto: PESSOAL ? 'Vem por aí a câmera, os movimentos naturais, o guarda-roupa que muda todo dia e o reconhecimento do seu rosto. Qual dessas você quer ver primeiro?' : 'Vem por aí a câmera, os movimentos naturais e um guarda-roupa que muda todo dia. Quer que eu te conte sobre o atendimento também?' };
  if (/(preco|valor|quanto custa|custa|mensalidade)/.test(n)){
    S.interesse = S.interesse || TOPICOS.find(t => t.id === 'planos');
    return { texto: 'O valor é a confirmar com a equipe, numa conversa comercial. ' + proporHorario() };
  }
  if (/botox/.test(n)) return { texto: 'A gente chama de Toxina Botulínica, viu? Sobre procedimentos, quem orienta direitinho é a equipe. Quer que eu anote um contato com eles?' };
  if (/(diagnost|doenca|remedio|procedimento|tratamento)/.test(n)) return { texto: 'Sobre saúde e procedimentos eu não posso orientar, isso fica com a equipe. Quer que eu anote um horário com eles?' };
  if (/(agend|marcar|horario|reuniao)/.test(n)){
    const t = acharTopico(n); if (t) S.interesse = t;
    if (!S.interesse){ S.etapaAgenda = 'interesse'; return { texto: 'Claro! Antes, me conta: o que mais te interessa? Atendimento no WhatsApp, telefone, gestão...?' }; }
    return { texto: proporHorario() };
  }
  if (S.etapaAgenda === 'interesse'){
    const t = acharTopico(n);
    S.etapaAgenda = null;
    if (t){ S.interesse = t; return { texto: 'Boa escolha! Sobre ' + t.nome + ': ' + t.benef + '. ' + proporHorario() }; }
  }
  const t = acharTopico(n);
  if (t){
    S.interesse = t;
    const fecha = intenso() ? ' ' + proporHorario() : (moderado() ? ' Quer que eu explique mais, ou prefere ver outra coisa?' : ' Fez sentido? Se quiser, eu já sugiro um horário com a equipe.');
    return { texto: 'Olha, sobre ' + t.nome + ': ' + t.benef + '.' + fecha };
  }
  if (/(comida|cafe|musica|gosta de)/.test(n) && PESSOAL) return { texto: 'Ah, meu café da manhã preferido é cuscuz com ovo e um cafezinho passado na hora. E de música, MPB e frevo. E tu, já tomou teu café hoje?' };
  if (/^(oi|ola|bom dia|boa tarde|boa noite|ei|e ai|opa)\b/.test(n)) return saudacaoLocal();
  if (/(tchau|ate mais|ate logo|obrigad)/.test(n)) return { texto: PESSOAL ? 'Estou por aqui quando precisar, Anderclay.' : 'Obrigada pela conversa! Quando quiser, é só me chamar.' };
  if (PESSOAL){
    if (/(cansad|exaust|dia dificil|estressad)/.test(n)) return { texto: 'Poxa, Anderclay, respira. Me conta o que pesou hoje?' };
    return { texto: 'Hum... entendi' + amo + '. Me conta mais sobre isso?' };
  }
  return { texto: 'Deixa eu ver... posso te contar sobre o atendimento da Sarah, a gestão ou os planos. O que te interessa mais?' };
}

/* ---------------- ponte para a chamada de vídeo (chamada.js) ---------------- */
async function pensarChamada(texto, midia, hist, extra){
  if (temChave() || /^https:\/\//.test((store.get(LS.cerebro) || '').trim())){
    try { const r = await chamarGemini(texto, midia, { hist: hist, extra: extra, maxTokens: 500, thinking: 'minimal' }); return { fala: corrigirTravas(r.fala), emocao: r.emocao, fonte: 'IA · ' + r.modelo }; }
    catch(e){ if (e.message === 'chave') return { fala: 'Anderclay, a chave da IA não foi aceita. Confere ali na engrenagem, tá?', emocao: 'preocupada', fonte: 'erro: chave' }; /* cai no modo simples */ }
  }
  const r = cerebroLocal(texto);
  return { fala: corrigirTravas(r.texto), emocao: null, fonte: 'modo simples' };
}
function expor(){
  window.VeraTeste = { PESSOAL, temChave, pensar: pensarChamada, saudacaoLocal, horaRecife, escolherVoz: () => (vozBR = vozBR || escolherVoz()), ritmoVoz, paraFala, pararVoz, toast, somDesligado,
    registrar: (role, texto, fonte) => { bolha(role === 'vera' ? 'vera' : 'eu', texto, fonte ? { fonte } : null); S.hist.push({ role, text: texto }); salvarHist(); },
    modelos: MODELOS.slice(), pronto: true };
  document.dispatchEvent(new Event('vera-pronta'));
}

/* ---------------- fluxo principal ---------------- */
async function responder(texto, midia){
  if (S.ocupado){ if (Date.now() - (S.ocupadoDesde || 0) < 25000){ statusMic('⏳ A Vera ainda está respondendo a mensagem anterior. Espere um instante.', 4000); return; } }
  S.ocupado = true; S.ocupadoDesde = Date.now();
  try {
  pararVoz();
  bolha('eu', texto || (midia ? (midia.tipo === 'video' ? '🎬 Vídeo enviado' : '📷 Foto enviada') : ''), midia ? { midia: midia.preview } : null);
  S.hist.push({ role: 'user', text: texto || (midia ? '[enviou ' + (midia.tipo === 'video' ? 'um vídeo' : 'uma foto') + ']' : '') });
  let resp = null, fonte = '', ag = null;
  if (usaIA()){
    const pens = sistema('Vera está pensando…');
    try {
      const r = await chamarGemini(texto, midia);
      resp = { texto: corrigirTravas(r.fala), clip: null };
      fonte = 'IA Gemini · ' + r.modelo;
      ag = r.agendamento;
    } catch(e){
      sistema(e.message === 'chave' && temChave() ? 'A chave da IA não foi aceita. Respondi com o modo simples.' : 'A IA não respondeu agora (' + e.message + '). Respondi com o modo simples.');
    }
    pens.remove();
  }
  if (!resp){
    if (midia) resp = { texto: 'Pra eu ver fotos e vídeos, precisa ativar a inteligência nas configurações ⚙️.' };
    else resp = cerebroLocal(texto);
    resp.texto = corrigirTravas(resp.texto);
    fonte = resp.clip ? 'voz original da Vera (Francisca)' : 'modo simples · voz do aparelho';
  }
  bolha('vera', resp.texto, { fonte });
  S.hist.push({ role: 'vera', text: resp.texto }); salvarHist();
  if (ag){
    if (ag.interesse) S.interesse = { nome: ag.interesse };
    S.agenda.periodo = ag.periodo || S.agenda.periodo;
    S.agenda.nome = ag.nome || S.agenda.nome;
    mostrarResumo();
  }
  S.ocupado = false;
  if (!resp || !resp.texto){ resp = { texto: 'Desculpa, não consegui responder agora. Pode repetir?', clip: null }; bolha('vera', resp.texto); }
  if (resp.clip){ await falarClip(resp.clip, resp.texto); if (resp.clipDepois) await falarTexto(resp.clipDepois); }
  else await falarTexto(resp.texto);
  } catch (e) { S.ocupado = false; sistema('Não consegui responder agora. Tente de novo.'); }
}
async function iniciar(){
  if (S.iniciado) return;
  S.iniciado = true;
  $('#inicio').hidden = true;
  if (S.hist.length){
    for (const h of S.hist) bolha(h.role === 'vera' ? 'vera' : 'eu', h.text);
    sistema('Continuando a conversa desta sessão.');
    return;
  }
  const g = saudacaoLocal();
  bolha('vera', g.texto, g.clip ? { fonte: 'voz original da Vera (Francisca)' } : undefined);
  S.hist.push({ role: 'vera', text: g.texto }); salvarHist();
  if (g.clip) await falarClip(g.clip, g.texto); else await falarTexto(g.texto);
}

/* ---------------- microfone ---------------- */
let ctrlMic = null, statusT = null;
function statusMic(t, ms){
  let el = $('#vstatus');
  if (!el){ el = document.createElement('div'); el.id = 'vstatus'; el.setAttribute('role', 'status'); el.style.cssText = 'display:none;margin:0 10px 6px;padding:8px 12px;border-radius:12px;background:rgba(20,24,40,.92);color:#fff;font-size:15px;line-height:1.35;border:1px solid rgba(217,180,106,.5)'; const c = $('.composer'); c.parentNode.insertBefore(el, c); }
  clearTimeout(statusT); el.textContent = t || ''; el.style.display = t ? 'block' : 'none';
  if (t && ms) statusT = setTimeout(() => { el.style.display = 'none'; }, ms);
}
function configurarMic(){
  const b = $('#mic');
  if (!window.VeraOuvir){ b.hidden = true; $('#entrada').placeholder = 'Escreva aqui para a Vera…'; return; }
  const repor = () => { ctrlMic = null; b.classList.remove('ouvindo'); b.textContent = '🎙️'; };
  b.onclick = () => {
    if (!S.iniciado){ S.iniciado = true; $('#inicio').hidden = true; }
    if (ctrlMic && ctrlMic.ativo()){ ctrlMic.parar(); return; }   // segundo toque: terminei de falar
    pararVoz();                                                    // ela se cala antes de ouvir
    statusMic('');
    ctrlMic = VeraOuvir.iniciar({
      aoEstado: e => { if (e === 'ouvindo'){ b.classList.add('ouvindo'); b.textContent = '■'; statusMic('🎙️ Ouvindo… fale agora. Toque no ■ quando terminar.'); } else { b.classList.remove('ouvindo'); b.textContent = '…'; statusMic('⏳ Entendendo o que você disse…'); } },
      aoParcial: t => { $('#entrada').value = t; },
      aoTexto: t => { repor(); statusMic(''); $('#entrada').value = ''; responder(t, null); },
      aoVazio: () => { repor(); $('#entrada').value = ''; statusMic('Não ouvi nada. Toque no 🎙️ e fale perto do aparelho.', 6000); },
      aoErro: m => { repor(); $('#entrada').value = ''; statusMic(m, 14000); }
    });
    if (ctrlMic){ b.classList.add('ouvindo'); b.textContent = '■'; statusMic('🎙️ Abrindo o microfone…'); }
  };
}

/* ---------------- anexo (foto/vídeo) ---------------- */
function configurarAnexo(){
  const inp = $('#arquivo');
  $('#anexo').onclick = () => {
    if (!usaIA()){ toast('Para enviar foto ou vídeo, precisa ativar a inteligência (⚙️).'); return; }
    inp.click();
  };
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; inp.value = '';
    if (!f) return;
    if (!usaIA()){ toast('Para enviar foto ou vídeo, precisa ativar a inteligência (⚙️).'); return; }
    const tipo = f.type.startsWith('video/') ? 'video' : (f.type.startsWith('image/') ? 'imagem' : null);
    if (!tipo){ toast('Envie uma foto ou um vídeo curto.'); return; }
    if (f.size > 20 * 1024 * 1024){ toast('Arquivo grande demais. Use até 20 MB.'); return; }
    let data = await b64(f);
    const url = URL.createObjectURL(f);
    const el = document.createElement(tipo === 'video' ? 'video' : 'img');
    el.className = 'midia'; el.src = url; if (tipo === 'video'){ el.controls = true; el.playsInline = true; }
    const texto = $('#entrada').value.trim(); $('#entrada').value = '';
    if (!S.iniciado){ S.iniciado = true; $('#inicio').hidden = true; }
    await responder(texto, { mime: f.type || (tipo === 'video' ? 'video/mp4' : 'image/jpeg'), data: data, tipo: tipo, preview: el });
    data = null;
  };
}

/* ---------------- configurações ---------------- */
function abrirConfig(){
  const k = store.get(LS.key) || '';
  $('#cfgKey').value = k;
  $('#cfgStatus').textContent = k ? 'Inteligência ativada neste aparelho.' : 'Sem chave: a Vera usa o modo simples.';
  if (PESSOAL) $('#cfgPapo').checked = papoLivreLigado();
  if ($('#cfgCerebro')) $('#cfgCerebro').value = store.get(LS.cerebro) || '';
  $('#cfg').classList.add('open');
}
function configurarConfig(){
  $('#config').onclick = abrirConfig;
  $('#cfgFechar').onclick = () => $('#cfg').classList.remove('open');
  $('#cfg').addEventListener('click', e => { if (e.target === $('#cfg')) $('#cfg').classList.remove('open'); });
  $('#cfgSalvar').onclick = () => {
    const v = $('#cfgKey').value.trim();
    if (v){ store.set(LS.key, v); store.del(LS.modelo); toast('Chave salva só neste aparelho.'); }
    if (PESSOAL) store.set(LS.papo, $('#cfgPapo').checked ? '1' : '0');
    if ($('#cfgCerebro')){ const u = $('#cfgCerebro').value.trim(); if (u) store.set(LS.cerebro, u); else store.del(LS.cerebro); }
    atualizarSelo(); $('#cfg').classList.remove('open');
  };
  $('#cfgApagar').onclick = () => { store.del(LS.key); store.del(LS.modelo); $('#cfgKey').value = ''; $('#cfgStatus').textContent = 'Sem chave: a Vera usa o modo simples.'; atualizarSelo(); toast('Chave apagada deste aparelho.'); };
  const som = $('#som');
  som.onclick = () => { const on = som.getAttribute('aria-pressed') !== 'false'; if (on) pararVoz(); som.setAttribute('aria-pressed', on ? 'false' : 'true'); som.textContent = on ? '🔇' : '🔊'; };
  const limpar = $('#limpar');
  if (limpar) limpar.onclick = () => { S.hist = []; salvarHist(); chat.innerHTML = ''; S.etapaAgenda = null; S.interesse = null; S.agenda = { periodo: null, nome: null }; S.iniciado = false; $('#inicio').hidden = false; $('#cfg').classList.remove('open'); };
}
function atualizarSelo(){
  const s = $('#selo'); if (!s) return;
  let t = temChave() ? 'IA ligada' : 'modo simples';
  if (PESSOAL && papoLivreLigado()) t += ' · papo livre';
  s.textContent = t;
}
function configurarTom(){
  const r = $('#tom'); if (!r) return;
  const nomes = ['Moderado', 'Consultivo', 'Equilibrado', 'Direto', 'Intenso'];
  r.value = String(S.tom);
  const lab = () => { $('#tomNome').textContent = nomes[S.tom - 1]; };
  lab();
  r.oninput = () => { S.tom = parseInt(r.value, 10); store.set(LS.tom, String(S.tom)); lab(); };
}

/* ---------------- PIN (Vera Pessoal) ---------------- */
async function sha256(t){
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function pinGuardado(){ try { return JSON.parse(store.get(LS.pin) || 'null'); } catch(e){ return null; } }
function configurarPin(){
  if (!PESSOAL) return;
  const p = pinGuardado();
  const tela = $('#pin');
  if (p && p.aparelho_dono) return; // aparelho do dono: abre direto no modo dono
  tela.classList.add('open');
  const i1 = $('#pin1'), i2 = $('#pin2'), err = $('#pinErr'), bt = $('#pinOk');
  const criar = !p;
  $('#pinTitulo').textContent = criar ? 'Crie seu PIN' : 'Digite seu PIN';
  $('#pinTxt').textContent = criar ? 'Primeiro acesso: escolha um PIN de 4 a 6 números. Ele fica guardado só neste celular e marca este aparelho como o seu.' : 'Digite o PIN deste aparelho para falar com a sua Vera.';
  i2.hidden = !criar;
  bt.textContent = criar ? 'Salvar PIN e entrar' : 'Entrar';
  setTimeout(() => i1.focus(), 200);
  let erros = 0;
  const ok = async () => {
    const a = i1.value.trim();
    err.textContent = '';
    if (!/^\d{4,6}$/.test(a)){ err.textContent = 'Use de 4 a 6 números.'; return; }
    if (criar){
      if (a !== i2.value.trim()){ err.textContent = 'Os dois PINs não são iguais.'; return; }
      const salt = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
      store.set(LS.pin, JSON.stringify({ salt: salt, hash: await sha256(salt + ':' + a), aparelho_dono: true, criado: new Date().toISOString() }));
    } else {
      if (erros >= 5){ err.textContent = 'Muitas tentativas. Feche e abra a página de novo.'; return; }
      const h = await sha256(p.salt + ':' + a);
      if (h !== p.hash){ erros++; err.textContent = 'PIN incorreto.'; i1.value = ''; return; }
    }
    i1.value = ''; i2.value = '';
    tela.classList.remove('open');
  };
  bt.onclick = ok;
  [i1, i2].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); }));
}

/* ---------------- início ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  $('#foto').src = BASE + 'vera.jpg';
  const pf = $('#pinFoto'); if (pf) pf.src = BASE + 'vera.jpg';
  configurarMic(); configurarAnexo(); configurarConfig(); configurarTom(); atualizarSelo();
  $('#inicio').onclick = () => iniciar();
  const enviar = () => { const t = $('#entrada').value.trim(); if (!t) return; $('#entrada').value = ''; $('#entrada').style.height = 'auto'; if (!S.iniciado){ S.iniciado = true; $('#inicio').hidden = true; } responder(t, null); };
  $('#enviar').onclick = enviar;
  $('#entrada').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); enviar(); } });
  $('#entrada').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(110, e.target.scrollHeight) + 'px'; });
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => { if (!S.iniciado){ S.iniciado = true; $('#inicio').hidden = true; } responder(c.dataset.t || c.textContent, null); });
  configurarPin();
  expor();
});
})();
