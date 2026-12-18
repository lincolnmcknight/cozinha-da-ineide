/* Cozinha da Ineide — painel na nuvem (Firebase): login com Google e pedidos em tempo real */
import './appcheck.js'; // App Check antes de tudo: o Firestore só aceita chamadas com a prova do site
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, query, where, onSnapshot, doc, setDoc, deleteDoc, getDocs }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const { FB } = window.CI;
const app = getApps()[0] || initializeApp(FB);
const auth = getAuth(app);
auth.languageCode = 'pt';
// cache no aparelho: o painel abre e funciona mesmo com internet fraca
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const limpa = o => JSON.parse(JSON.stringify(o));
let parar = null, pararCli = null;

window.NUVEM = {
  dona: FB.dona,
  user: null,
  async entrar() {
    const prov = new GoogleAuthProvider();
    prov.setCustomParameters({ login_hint: FB.dona, prompt: 'select_account' });
    // só janela (pop-up): o redirecionamento não funciona com o site no GitHub e o login no domínio do Firebase
    await signInWithPopup(auth, prov);
  },
  sair: () => signOut(auth),
  ok: () => !!(window.NUVEM.user && window.NUVEM.user.email === FB.dona),
  // pedidos com entrega a partir de `desde` (AAAA-MM-DD), em tempo real
  ouvir(desde, aoMudar, aoErro) {
    parar?.();
    parar = onSnapshot(query(collection(db, 'pedidos'), where('entrega', '>=', desde)),
      s => aoMudar(s.docs.map(d => d.data()), s.docChanges().filter(c => c.type === 'added').map(c => c.doc.data()), s.metadata.fromCache),
      aoErro);
  },
  grava: p => setDoc(doc(db, 'pedidos', p.id), limpa(p)),
  apaga: id => deleteDoc(doc(db, 'pedidos', id)),
  salvaCfg: c => setDoc(doc(db, 'config', 'cardapio'), { json: JSON.stringify(c), em: Date.now() }),
  // todos os pedidos (histórico completo, só quando abre a aba Clientes)
  todos: () => getDocs(collection(db, 'pedidos')).then(s => s.docs.map(d => d.data())),
  // fichas dos clientes: observação e se aceita receber o cardápio
  ouvirClientes(aoMudar) {
    pararCli?.();
    pararCli = onSnapshot(collection(db, 'clientes'), s => aoMudar(Object.fromEntries(s.docs.map(d => [d.id, d.data()]))), () => {});
  },
  gravaCli: (k, dados) => setDoc(doc(db, 'clientes', k), dados, { merge: true }),
  apagaCli: k => deleteDoc(doc(db, 'clientes', k))
};

onAuthStateChanged(auth, u => {
  window.NUVEM.user = u;
  if (!u) { parar?.(); parar = null; pararCli?.(); pararCli = null }
  dispatchEvent(new CustomEvent('nuvem', { detail: u }));
});
