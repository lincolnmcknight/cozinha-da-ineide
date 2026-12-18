/* Cozinha da Ineide — App Check: prova para o Firebase que o pedido saiu do site verdadeiro, e não de um robô.
   Usa o reCAPTCHA invisível do Google (ninguém precisa clicar em nada). Serve o site dos clientes e o painel. */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js';

const { FB } = window.CI;
const app = getApps()[0] || initializeApp(FB);
const ac = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(FB.recaptcha), isTokenAutoRefreshEnabled: true });
// o site dos clientes usa a API REST: entrega o token para o core.js pôr no cabeçalho
window.CI.appCheckPronto(() => getToken(ac).then(t => t.token));
