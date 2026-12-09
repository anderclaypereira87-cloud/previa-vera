/* clinica.js — PIN da clínica (no servidor) -> sessão de 14 h guardada neste aparelho. */
(function () {
  'use strict';
  var $ = VC.$, LS = 'vera_recepcao_sessao';
  function sessao() { try { var o = JSON.parse(localStorage.getItem(LS) || 'null'); if (o && o.ate > Date.now()) return o.s; } catch (e) {} return ''; }
  function guardar(s) { try { localStorage.setItem(LS, JSON.stringify({ s: s, ate: Date.now() + 13.5 * 3600000 })); } catch (e) {} }
  function sair() { try { localStorage.removeItem(LS); } catch (e) {} }
  async function garantir(aoEntrar) {
    if (sessao()) { aoEntrar(); return; }
    var ov = $('#ovPin'); ov.classList.add('on');
    var st = await VC.api('/recepcao/pin/status', {});
    var criar = st && st.configurado === false;
    if (st.erro) { $('#pErr').textContent = 'Sem conexão com o servidor. Confira a internet.'; }
    $('#pTit').textContent = criar ? 'Criar o PIN da clínica' : 'PIN da clínica';
    $('#pTxt').textContent = criar ? 'Primeiro uso: crie um PIN de 6 a 8 números. Ele protege a fila e as fichas. Guarde com a equipe.' : 'Digite o PIN da clínica (6 a 8 números).';
    $('#pOk').textContent = criar ? 'Criar PIN' : 'Entrar';
    var ok = async function () {
      var pin = $('#pIn').value.trim(); $('#pErr').textContent = '';
      if (!/^\d{6,8}$/.test(pin)) { $('#pErr').textContent = 'Use de 6 a 8 números.'; return; }
      var r = await VC.api(criar ? '/recepcao/pin/criar' : '/recepcao/entrar', { pin: pin });
      $('#pIn').value = '';
      if (r.sessao) { guardar(r.sessao); ov.classList.remove('on'); aoEntrar(); }
      else $('#pErr').textContent = r.erro === 'pin_incorreto' ? 'PIN incorreto.' : r.erro === 'muitas_tentativas' ? 'Muitas tentativas. Espere um minuto.' : 'Não deu certo (' + (r.erro || 'erro') + ').';
    };
    $('#pOk').onclick = ok; $('#pIn').onkeydown = function (e) { if (e.key === 'Enter') ok(); };
  }
  async function api(caminho, corpo, ms) {
    corpo = corpo || {}; corpo.sessao = sessao();
    var r = await VC.api(caminho, corpo, null, ms);
    if (r.erro === 'sessao_invalida') { sair(); VC.toast('Digite o PIN da clínica de novo.'); setTimeout(function () { location.reload(); }, 1500); }
    return r;
  }
  window.Clinica = { garantir: garantir, api: api, sessao: sessao, sair: sair };
})();