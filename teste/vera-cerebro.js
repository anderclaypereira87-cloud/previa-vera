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

  // 2) SEM código do dono: o dono aprovou (08/12/2026) tirar o código da conversa. O servidor aceita a versão pessoal vinda do site previa-vera
  //    (checagem de origem) e aplica limites por IP e um teto por dia. O PIN da página continua.

  window.VeraCerebro = { url: urlDoCerebro, configurado: configurado, pessoal: PESSOAL };
})();
