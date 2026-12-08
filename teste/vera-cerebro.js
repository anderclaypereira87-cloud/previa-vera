/* vera-cerebro.js — liga a Vera (teste) ao servidor próprio "vera-cerebro" pelo endpoint /conversa.
 *
 * COMO FUNCIONA (não precisa editar o app.js nem o chamada.js):
 *  - O app.js já tem o "ponto de troca": se existir uma URL guardada (⚙️ "Servidor vera-cerebro"), ele faz
 *    POST {url}/conversa com {versao, modo:'chamada'|'chat', mensagem, historico, imagem, sistema} e espera {fala, emocao?, modelo?}.
 *  - Este arquivo, carregado ANTES do app.js, grava a CEREBRO_URL abaixo como padrão (só na Vera Pessoal).
 *    Se o dono digitar outra URL na ⚙️, a dele vale. Para desligar, apague a URL na ⚙️ (volta no próximo carregamento).
 *  - O app.js não manda o código do dono. Este arquivo "embrulha" o fetch e acrescenta
 *    "Authorization: Bearer <código do dono>" só nas chamadas para o cérebro. O código é pedido UMA vez e fica só neste aparelho.
 *  - Se o cérebro falhar, o app.js volta sozinho para o Gemini direto (chave do aparelho) ou para o modo simples.
 */
(function () {
  'use strict';
  var CEREBRO_URL = 'https://vera-cerebro.aps-audio.workers.dev'; // <- trocado pela URL real no publicar-tudo.sh
  var LS_CEREBRO = 'vera_teste_cerebro_url';
  var LS_TOKEN = 'vera_dono_token';
  var PESSOAL = document.body && document.body.dataset.mode === 'pessoal';
  var configurado = /^https?:\/\//.test(CEREBRO_URL) && CEREBRO_URL.indexOf('SEU-SUBDOMINIO') === -1;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  // 1) padrão: cérebro ligado na Vera Pessoal e na Apresentação (o código do dono só vai na Pessoal)
  if (configurado && !(lsGet(LS_CEREBRO) || '').trim()) lsSet(LS_CEREBRO, CEREBRO_URL.replace(/\/+$/, ''));

  function urlDoCerebro() {
    var u = (lsGet(LS_CEREBRO) || '').trim().replace(/\/+$/, '');
    return /^https?:\/\//.test(u) ? u : (configurado ? CEREBRO_URL.replace(/\/+$/, '') : '');
  }

  // 2) código do dono (só na Pessoal), pedido uma vez
  var perguntou = false;
  function token() {
    var t = (lsGet(LS_TOKEN) || '').trim();
    if (!t && PESSOAL && !perguntou) {
      perguntou = true;
      t = (window.prompt('Código do dono da Vera Pessoal. Cole aqui uma vez; fica guardado só neste aparelho:') || '').trim();
      if (t) lsSet(LS_TOKEN, t);
    }
    return t;
  }
  window.veraEsquecerCodigoDono = function () { lsDel(LS_TOKEN); perguntou = false; };

  // 3) acrescenta o código do dono nas chamadas ao cérebro
  var fetchOriginal = window.fetch;
  window.fetch = async function (entrada, init) {
    var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
    var base = urlDoCerebro();
    var ehCerebro = !!base && url.indexOf(base + '/') === 0;
    var ehDocumento = ehCerebro && /\/ler-documento(\?|$)/.test(url); // 📄 não pede código do dono
    if (ehCerebro && PESSOAL && !ehDocumento) {
      var t = token();
      if (t) {
        init = Object.assign({}, init || {});
        var h = new Headers(init.headers || (entrada && entrada.headers) || {});
        h.set('Authorization', 'Bearer ' + t);
        init.headers = h;
      }
    }
    var r = await fetchOriginal.call(this, entrada, init);
    if (ehCerebro && PESSOAL && !ehDocumento && r.ok) {
      try {
        var j = await r.clone().json();
        if (j && j.modo_efetivo && j.modo_efetivo !== 'pessoal' && j.aviso_modo) {
          // código errado/ausente: o cérebro respondeu como apresentação. Esquece o código para perguntar de novo na próxima.
          lsDel(LS_TOKEN); perguntou = false;
        }
      } catch (e) {}
    }
    return r;
  };

  window.VeraCerebro = { url: urlDoCerebro, configurado: configurado, pessoal: PESSOAL };
})();
