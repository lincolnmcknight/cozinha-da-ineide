/* Cozinha da Ineide — núcleo compartilhado (cardápio, Pix, mensagens) */
window.CI = (() => {
  const DEF = {
    nome: 'Cozinha da Ineide',
    whatsapp: '5561983479765',
    pixChave: '46354710000110',          // CNPJ 46.354.710/0001-10
    pixNome: 'COZINHA DA INEIDE',
    pixCidade: 'BRASILIA',
    precos: { P: 17, G: 20 },
    novosPrecos: { P: 20, G: 25, desde: '2027-01-01' },
    acomp: ['Arroz', 'Arroz integral', 'Feijão', 'Macarrão alho e óleo', 'Salada de cenoura com beterraba ralada'],
    carnes: ['Frango frito', 'Costela cozida com mandioca', 'Estrogonofe de frango'],
    // 1 = segunda … 5 = sexta. Dia sem carnes usa carnes/acomp acima.
    semana: {
      1: { carnes: ['Filé de peito à parmegiana', 'Filé de peito à milanesa', 'Rabada', 'Linguiça de frango'], extras: { Rabada: 5 },
           acomp: ['Arroz', 'Arroz integral', 'Feijão', 'Macarrão alho e óleo', 'Salada de cenoura com abobrinha'] },
      2: { carnes: ['Frango ao molho', 'Carne frita acebolada', 'Isca de fígado'],
           acomp: ['Arroz', 'Arroz integral', 'Feijão', 'Farofa', 'Salada de beterraba'] },
      3: { carnes: ['Peito de frango frito', 'Costela assada de panela', 'Tilápia em posta frita'],
           acomp: ['Arroz', 'Arroz integral', 'Feijão', 'Salada de macarrão', 'Feijão tropeiro'] },
      4: { carnes: ['Frango frito', 'Costela cozida com mandioca', 'Estrogonofe de frango'],
           acomp: ['Arroz', 'Arroz integral', 'Feijão', 'Macarrão alho e óleo', 'Salada de cenoura com beterraba ralada'] },
      5: { carnes: ['Filé de peito à parmegiana', 'Filé de peito à milanesa', 'Churrasco'],
           acomp: ['Arroz', 'Arroz integral', 'Feijão preto', 'Feijão tropeiro', 'Farofa', 'Couve refogada'] }
    },
    regioes: [{ n: 'Sudoeste', t: 0 }, { n: 'Octogonal', t: 0 }, { n: 'Cruzeiro Velho', t: 0 }, { n: 'Cruzeiro Novo', t: 0 }],
    horarios: ['11:00 – 11:30', '11:30 – 12:00', '12:00 – 12:30', '12:30 – 13:00', '13:00 – 13:30'],
    aceitaNaEntrega: true,
    abre: '07:00', fecha: '11:00' // horário em que o site aceita pedidos (para entrega no mesmo dia)
  };

  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
  };

  const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

  // ordem: padrão < salvo neste aparelho pelo painel < salvo na nuvem pelo painel (sempre o mais novo).
  // Links antigos com #c= não mudam mais nada: só o painel logado altera cardápio, Pix e WhatsApp.
  const HM = /^\d{2}:\d{2}$/;
  function cfg() {
    const c = Object.assign({}, DEF, ls.get('ci.cfg', {}), ls.get('ci.cfgNuvem', {}));
    if (c.abre && !HM.test(c.abre)) c.abre = DEF.abre;
    if (c.fecha && !HM.test(c.fecha)) c.fecha = DEF.fecha;
    return c;
  }

  /* ---------- Firebase (nuvem) ---------- */
  const FB = {
    apiKey: 'AIzaSyAh-2Nphtai32JF9utNjCdl23nMANaUvy8',
    authDomain: 'cozinha-da-ineide.firebaseapp.com',
    projectId: 'cozinha-da-ineide',
    storageBucket: 'cozinha-da-ineide.firebasestorage.app',
    messagingSenderId: '914057131662',
    appId: '1:914057131662:web:68e8b8f42cf54244dffbdf',
    dona: 'cozinhadaineide@gmail.com',
    recaptcha: '6LflN0suAAAAANzm7Hy5dYdDFkzU0YClrdu6lcRO' // chave pública do site (reCAPTCHA Enterprise / App Check)
  };
  // App Check (appcheck.js): token que vai no cabeçalho das chamadas à nuvem. Sem token a tempo, segue sem ele.
  let acPronto; const acFn = new Promise(r => acPronto = r);
  const espera = ms => new Promise(r => setTimeout(() => r(null), ms));
  function appCheckPronto(f) { acPronto(f); f().catch(() => {}) } // já pede o primeiro token ao abrir a página
  async function cabecalhos(ms) {
    const h = { 'Content-Type': 'application/json' };
    try { const f = await Promise.race([acFn, espera(ms)]); const t = f && await Promise.race([f(), espera(ms)]); if (t) h['X-Firebase-AppCheck'] = t } catch { }
    return h;
  }
  const REST = `https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents`;
  // Valor JS -> formato da API REST do Firestore
  const fsv = v => v === null || v === undefined ? { nullValue: null }
    : typeof v === 'boolean' ? { booleanValue: v }
    : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
    : Array.isArray(v) ? { arrayValue: v.length ? { values: v.map(fsv) } : {} }
    : typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fsv(x)])) } }
    : { stringValue: String(v) };
  const limpo = p => ({ id: p.id, criado: p.criado, entrega: p.entrega, nome: p.nome, tel: p.tel, regiao: p.regiao, end: p.end || '',
    horario: p.horario || '', itens: p.itens.map(i => ({ q: i.q, tam: i.tam, carne: i.carne, sem: i.sem || [], preco: i.preco })),
    taxa: p.taxa || 0, pag: p.pag, obs: p.obs || '', pago: false, status: 'novo', avisos: !!p.avisos });
  // Cliente é identificado pelo telefone (só dígitos, sem o 55); sem telefone, pelo nome
  const chaveCli = p => { const t = String(p.tel || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return t.length >= 8 ? t : 'n-' + String(p.nome || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40) };
  // Site do cliente: grava o pedido na nuvem (só cria; não lê nada de ninguém)
  async function enviarNuvem(p) {
    const headers = await cabecalhos(4000); // o token já costuma estar pronto desde que a página abriu
    return fetch(`${REST}/pedidos?documentId=${encodeURIComponent(p.id)}&key=${FB.apiKey}`, {
      method: 'POST', keepalive: true, headers, body: JSON.stringify({ fields: fsv(limpo(p)).mapValue.fields })
    }).then(r => r.ok).catch(() => false);
  }
  // Cardápio salvo pelo painel (público). Espera no máximo 2,5 s; se falhar usa o último guardado.
  // Primeira visita (sem cardápio guardado) espera um pouco mais pelo App Check.
  async function carregaNuvem() {
    try {
      const headers = await cabecalhos(ls.get('ci.cfgNuvem', null) ? 1500 : 4000);
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(`${REST}/config/cardapio?key=${FB.apiKey}`, { signal: ctl.signal, cache: 'no-store', headers });
      clearTimeout(t);
      if (r.status === 404) return ls.set('ci.cfgNuvem', {});
      if (!r.ok) return;
      const d = await r.json();
      ls.set('ci.cfgNuvem', JSON.parse(d.fields?.json?.stringValue || '{}'));
    } catch { }
  }

  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const hoje = () => iso(new Date());
  const dia = ts => iso(new Date(ts));
  const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12) };
  const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const nomeDia = s => DIAS[data(s).getDay()];
  const fmtDia = s => { const d = data(s); return DIAS[d.getDay()] + ', ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') };
  const util = s => { const w = data(s).getDay(); return w > 0 && w < 6 };
  // Dia da entrega: hoje se for dia útil; sábado e domingo passam para segunda.
  function diaEntrega() { const d = new Date(); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return iso(d) }
  // Site do cliente: para qual dia é o pedido e se os pedidos estão abertos agora.
  // Dia útil antes do encerramento: hoje (aberto a partir de "abre"). Depois disso, ou no fim de semana: próximo dia útil, fechado.
  function janela(c, agora = new Date()) {
    if (!c.abre || !c.fecha) return { dia: diaEntrega(), aberto: true };
    const hm = String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
    const w = agora.getDay();
    if (w > 0 && w < 6 && hm < c.fecha) return { dia: iso(agora), aberto: hm >= c.abre };
    const d = new Date(agora); do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6);
    return { dia: iso(d), aberto: false };
  }
  // extras: valor a mais por carne naquele dia, ex. { Rabada: 5 } (vale para P e G)
  function cardapioDo(c, s) { const m = (c.semana || {})[data(s).getDay()]; return m && m.carnes && m.carnes.length ? { carnes: m.carnes, acomp: m.acomp || c.acomp, extras: m.extras || {} } : { carnes: c.carnes, acomp: c.acomp, extras: c.extras || {} } }
  const extra = (M, carne) => +((M.extras || {})[carne]) || 0;
  // linha do painel "Rabada + 5" (ou "Rabada; 5") -> ['Rabada', 5]
  const lerCarne = l => { const m = l.match(/^(.*?)\s*[+;]\s*(?:R\$\s*)?(\d+(?:[.,]\d{1,2})?)\s*$/); return m ? [m[1].trim(), num(m[2].replace('.', ','))] : [l.trim(), 0] };
  const precos = (c, s) => (c.novosPrecos && c.novosPrecos.desde && (s || hoje()) >= c.novosPrecos.desde) ? c.novosPrecos : c.precos;
  const brl = n => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const num = s => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.')) || 0;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 6 caracteres sorteados (bilhões de combinações): dois pedidos não ganham o mesmo número
  const novoId = () => 'CI' + [...crypto.getRandomValues(new Uint8Array(6))].map(x => '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x % 34]).join('');

  /* ---------- Pedido seguro: tudo que chega de fora (site, link, mensagem, backup) passa por aqui ---------- */
  const STATUS = ['novo', 'preparo', 'saiu', 'entregue', 'cancelado'];
  const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
  // Devolve uma cópia só com campos conhecidos e no formato certo, ou null se o pedido não presta.
  function normaliza(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.itens) || !p.itens.length || p.itens.length > 30) return null;
    const id = txt(p.id, 16).toUpperCase();
    if (!/^[A-Z0-9]{3,16}$/.test(id)) return null;
    const itens = [];
    for (const i of p.itens) {
      if (!i || typeof i !== 'object') return null;
      const q = Number(i.q), preco = Number(i.preco);
      if (!Number.isInteger(q) || q < 1 || q > 50 || (i.tam !== 'P' && i.tam !== 'G') || !Number.isFinite(preco) || preco < 0 || preco > 500) return null;
      itens.push({ q, tam: i.tam, carne: txt(i.carne, 80), preco,
        sem: Array.isArray(i.sem) ? i.sem.filter(s => typeof s === 'string').slice(0, 15).map(s => s.slice(0, 80)) : [] });
    }
    const criado = Number.isFinite(Number(p.criado)) && Number(p.criado) > 0 ? Number(p.criado) : Date.now();
    const taxa = Number(p.taxa);
    const o = { id, criado, entrega: /^\d{4}-\d{2}-\d{2}$/.test(p.entrega) ? p.entrega : dia(criado),
      nome: txt(p.nome, 80), tel: txt(p.tel, 30), regiao: txt(p.regiao, 60), end: txt(p.end, 200), horario: txt(p.horario, 40),
      itens, taxa: Number.isFinite(taxa) && taxa >= 0 && taxa <= 100 ? taxa : 0, pag: p.pag === 'entrega' ? 'entrega' : 'pix',
      obs: txt(p.obs, 300), pago: p.pago === true, status: STATUS.includes(p.status) ? p.status : 'novo' };
    if (typeof p.avisos === 'boolean') o.avisos = p.avisos;
    return o;
  }
  // Quanto o pedido daria pelo cardápio do dia (para conferir pedidos com preço mexido)
  function conferePreco(c, p) {
    const M = cardapioDo(c, p.entrega), P = precos(c, p.entrega);
    const taxaReg = ((c.regioes || []).find(r => r.n === p.regiao) || {}).t || 0;
    const esperado = p.itens.reduce((s, i) => s + i.q * ((P[i.tam] || 0) + extra(M, i.carne)), 0) + taxaReg;
    const fora = p.itens.filter(i => !M.carnes.includes(i.carne)).map(i => i.carne);
    return { esperado, bate: Math.abs(esperado - total(p)) < 0.01, fora };
  }

  /* ---------- Pix (BR Code estático, padrão do Banco Central) ---------- */
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase();
  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
  function crc16(s) {
    let c = 0xFFFF;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }
  function pix(c, valor, txid) {
    const p = tlv('00', '01')
      + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', c.pixChave))
      + tlv('52', '0000') + tlv('53', '986')
      + (valor > 0 ? tlv('54', valor.toFixed(2)) : '')
      + tlv('58', 'BR')
      + tlv('59', semAcento(c.pixNome).slice(0, 25))
      + tlv('60', semAcento(c.pixCidade).slice(0, 15))
      + tlv('62', tlv('05', (String(txid || '***').replace(/[^A-Za-z0-9]/g, '') || '***').slice(0, 25)))
      + '6304';
    return p + crc16(p);
  }
  function qrSvg(texto) {
    if (typeof qrcode !== 'function') return '<p class="qrerro">QR Code indisponível sem internet. Use o Pix copia e cola abaixo.</p>';
    const q = qrcode(0, 'M'); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  /* ---------- Mensagem do pedido (WhatsApp) ---------- */
  const subtotal = p => p.itens.reduce((s, i) => s + i.q * i.preco, 0);
  const total = p => subtotal(p) + (p.taxa || 0);
  // Pedido compacto dentro de um link: a Ineide toca no link e o painel importa sozinho.
  const codPedido = p => b64e(JSON.stringify([p.id, p.entrega || '', p.nome, p.tel, p.regiao, p.end, p.horario,
    p.itens.map(i => [i.q, i.tam, i.carne, i.sem, i.preco]), p.taxa || 0, p.pag, p.obs || '']));
  function lerCodPedido(s) {
    try {
      const [id, entrega, nome, tel, regiao, end, horario, it, taxa, pag, obs] = JSON.parse(b64d(s));
      if (!id || !Array.isArray(it) || !it.length) return null;
      return normaliza({ id, criado: Date.now(), entrega: entrega || diaEntrega(), nome, tel, regiao, end, horario,
        itens: it.map(x => Array.isArray(x) ? { q: x[0], tam: x[1], carne: x[2], sem: x[3], preco: x[4] } : null),
        taxa, pag, obs, pago: false, status: 'novo' });
    } catch { return null }
  }
  const linkPedido = (p, painel) => painel + '#p=' + codPedido(p);
  function mensagem(p, painel) {
    const L = [`*Pedido ${p.id} · Cozinha da Ineide*`, ...(p.entrega ? [`Dia: ${fmtDia(p.entrega)}`] : []), `Nome: ${p.nome}`, `Telefone: ${p.tel}`,
      `Entrega: ${p.regiao} · ${p.end}`, `Horário: ${p.horario}`, 'Itens:'];
    p.itens.forEach(i => L.push(`- ${i.q}x Marmita ${i.tam} · ${i.carne}${i.sem.length ? ' · sem ' + i.sem.join(', ') : ''} · ${brl(i.q * i.preco)}`));
    L.push(`Taxa de entrega: ${brl(p.taxa || 0)}`, `Total: ${brl(total(p))}`,
      `Pagamento: ${p.pag === 'pix' ? 'Pix (envio o comprovante aqui)' : 'Na entrega'}`);
    if (p.obs) L.push(`Obs: ${p.obs}`);
    if (painel) L.push('', `Painel da Ineide: ${linkPedido(p, painel)}`);
    return L.join('\n');
  }
  function lerMensagem(txt) {
    const lk = txt.match(/#p=([\w-]+)/);
    if (lk) { const p = lerCodPedido(lk[1]); if (p) return p }
    const t = txt.replace(/\r/g, '').replace(/\*/g, '');
    const id = (t.match(/Pedido\s+([A-Z0-9]{3,12})/) || [])[1];
    const campo = k => ((t.match(new RegExp('^\\s*' + k + ':\\s*(.*)$', 'mi')) || [])[1] || '').trim();
    const itens = [];
    t.split('\n').forEach(l => {
      const m = l.match(/^\s*[-•]\s*(\d+)x\s+Marmita\s+([PG])\s+·\s+(.+?)(?:\s+·\s+sem\s+(.+?))?\s+·\s+R\$\s*([\d.,]+)\s*$/);
      if (m) { const q = +m[1]; itens.push({ q, tam: m[2], carne: m[3], sem: m[4] ? m[4].split(/,\s*/) : [], preco: num(m[5]) / q }) }
    });
    if (!itens.length) return null;
    const ent = campo('Entrega'), k = ent.indexOf(' · ');
    let entrega = diaEntrega();
    const dm = campo('Dia').match(/(\d{1,2})\/(\d{1,2})/);
    if (dm) { // ano: o mais próximo de hoje (pedido de dezembro para janeiro vira o ano seguinte)
      const h = new Date(); let a = h.getFullYear(); const m = +dm[2];
      if (m < h.getMonth() + 1 - 6) a++; else if (m > h.getMonth() + 1 + 6) a--;
      entrega = a + '-' + String(m).padStart(2, '0') + '-' + String(+dm[1]).padStart(2, '0');
    }
    return normaliza({
      id: id || novoId(), criado: Date.now(), entrega, nome: campo('Nome'), tel: campo('Telefone'),
      regiao: k < 0 ? ent : ent.slice(0, k), end: k < 0 ? '' : ent.slice(k + 3), horario: campo('Horário'),
      itens, taxa: num(campo('Taxa de entrega')), pag: /entrega/i.test(campo('Pagamento')) ? 'entrega' : 'pix',
      obs: campo('Obs'), pago: false, status: 'novo'
    });
  }
  const wa = (fone, texto) => 'https://wa.me/' + String(fone).replace(/\D/g, '').replace(/^(?!55)(\d{10,11})$/, '55$1') + '?text=' + encodeURIComponent(texto);

  return { DEF, FB, ls, cfg, appCheckPronto, cabecalhos, chaveCli, enviarNuvem, carregaNuvem, normaliza, conferePreco, hoje, dia, data, DIAS, nomeDia, fmtDia, util, diaEntrega, janela, cardapioDo, extra, lerCarne, precos, brl, num, esc, novoId, pix, qrSvg, subtotal, total, mensagem, lerMensagem, lerCodPedido, linkPedido, wa };
})();
