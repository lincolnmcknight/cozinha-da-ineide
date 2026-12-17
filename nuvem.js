/* Cozinha da Ineide — painel na nuvem (Firebase): login com Google e pedidos em tempo real */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, query, where, onSnapshot, doc, setDoc, deleteDoc }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const { FB } = window.CI;
const app = initializeApp(FB);
const auth = getAuth(app);
auth.languageCode = 'pt';
// cache no aparelho: o painel abre e funciona mesmo com internet fraca
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const limpa = o => JSON.parse(JSON.stringify(o));
let parar = null;

window.NUVEM = {
  dona: FB.dona,
  user: null,
  async entrar() {
    const prov = new GoogleAuthProvider();
    prov.setCustomParameters({ login_hint: FB.dona, prompt: 'select_account' });
    try { await signInWithPopup(auth, prov) }
    catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || '')) return signInWithRedirect(auth, prov); throw e }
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
  salvaCfg: c => setDoc(doc(db, 'config', 'cardapio'), { json: JSON.stringify(c), em: Date.now() })
};

getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, u => {
  window.NUVEM.user = u;
  if (!u) { parar?.(); parar = null }
  dispatchEvent(new CustomEvent('nuvem', { detail: u }));
});
