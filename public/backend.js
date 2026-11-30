// SokoShop backend ya Firebase (Auth + Firestore) inayojifanya API ileile ya seva, ili UI ibaki ile ile.
const G = "https://www.gstatic.com/firebasejs/10.14.1/";
function fail(m) { window.api = async () => { throw new Error(m); }; window.fbToken = async () => ""; window.fbUser = () => null; window.fbSignOut = async () => {}; }
async function build(A, Au, Fs) {
  const { collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, query, where, limit, orderBy, runTransaction, increment, arrayUnion, writeBatch } = Fs;
  const app = A.initializeApp(window.FIREBASE_CONFIG), auth = Au.getAuth(app), fs = Fs.getFirestore(app);
  const col = n => collection(fs, "soko_" + n), dc = (n, id) => doc(fs, "soko_" + n, String(id));
  const RATE = window.SOKO_RATE || 2600, CATS = ["nguo", "electronics", "chakula", "nyumbani", "urembo", "nyingine"], METHODS = ["mpesa", "tigo", "airtel", "paypal", "card"];
  const now = () => Date.now() / 1000, E = m => new Error(m), I = (v, d = 0) => { const n = parseInt(v, 10); return isNaN(n) ? d : Math.max(0, Math.min(n, 99999)); };
  const user = () => { if (!auth.currentUser) throw E("Ingia kwanza"); return auth.currentUser; };
  let memo = {}; const inv = () => { memo = {}; };
  const mem = async (k, f) => { const m = memo[k]; if (m && Date.now() - m.t < 8000) return m.v; const v = await f(); memo[k] = { t: Date.now(), v }; return v; };
  const str = (v, lo, hi, name) => { v = String(v ?? "").trim(); if (v.length < lo || v.length > hi) throw E(name + ": herufi " + lo + "-" + hi); return v; };
  const hav = (a, b, c, d) => { const r = x => x * Math.PI / 180, p = r(c - a), l = r(d - b), x = Math.sin(p / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(l / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const note = (uid, text) => addDoc(col("notes"), { uid, from: auth.currentUser.uid, text, seen: false, createdAt: now() }).catch(() => {});
  async function profile() {
    const u = user(), r = dc("users", u.uid), s = await getDoc(r);
    if (s.exists()) return s.data();
    const ph = (u.email || "").split("@")[0].slice(1), d = { name: ph || "Mtumiaji", phone: ph, country: "TZ", contact: ph, lat: null, lng: null, shareloc: false, credits: 0, createdAt: now() };
    await setDoc(r, d); return d;
  }
  const prow = (id, d) => ({ id, title: d.title, price_usd: d.priceUsd, price_tzs: Math.round(d.priceUsd * RATE / 100) * 100, description: d.descr || "", contact: d.contact || "", image: d.image || "", video: d.video || "", category: d.category, cond: d.cond, stock: d.stock, lat: d.lat ?? null, lng: d.lng ?? null, seller_id: d.sellerId, seller: d.sellerName, _t: d.createdAt || 0 });
  const prods = () => mem("p", async () => (await getDocs(query(col("products"), where("deleted", "==", false), limit(300)))).docs.map(x => prow(x.id, x.data())));
  async function plist(q, lim = 60) {
    let r = await prods(); const cat = q.get("cat"), cd = q.get("cond"), s = (q.get("q") || "").toLowerCase(), uid = q.get("uid");
    r = r.filter(p => (!cat || p.category == cat) && (!cd || p.cond == cd) && (!uid || p.seller_id == uid) && (!s || p.title.toLowerCase().includes(s)));
    const la = parseFloat(q.get("lat")), ln = parseFloat(q.get("lng")), ok = !isNaN(la) && !isNaN(ln);
    r = r.map(p => ({ ...p, km: ok && p.lat != null ? Math.round(hav(la, ln, p.lat, p.lng) * 10) / 10 : null }));
    if (ok && q.get("sort") == "near") r.sort((a, b) => ((a.km == null) - (b.km == null)) || (a.km || 0) - (b.km || 0)); else r.sort((a, b) => b._t - a._t);
    return r.slice(0, lim);
  }
  async function adsList(q) {
    const ps = await prods(), pm = Object.fromEntries(ps.map(p => [p.id, p]));
    let r = (await mem("a", async () => (await getDocs(query(col("ads"), orderBy("createdAt", "desc"), limit(100)))).docs.map(x => ({ id: x.id, ...x.data() })))).filter(a => pm[a.productId]);
    const t = (q.get("q") || "").toLowerCase(); if (t) r = r.filter(a => (a.headline + pm[a.productId].title).toLowerCase().includes(t));
    return r.slice(0, +q.get("limit") || 20).map(a => ({ id: a.id, headline: a.headline, views: a.views || 0, clicks: a.clicks || 0, created: a.createdAt, product: pm[a.productId], seller: a.sellerName }));
  }
  const oj = (id, d) => ({ id, status: d.status, total_usd: d.totalUsd, method: d.method, address: d.address, phone: d.phone, ts: d.createdAt, seller_id: d.sellerId, seller: d.sellerName, buyer: d.buyerName, items: d.items.map(i => ({ pid: i.pid, qty: i.qty, price_usd: i.priceUsd, title: i.title })), events: d.events || [] });
  const byBuyer = async () => (await getDocs(query(col("orders"), where("buyerId", "==", user().uid)))).docs.map(x => ({ id: x.id, ...x.data() }));
  const bySeller = async () => (await getDocs(query(col("orders"), where("sellerId", "==", user().uid)))).docs.map(x => ({ id: x.id, ...x.data() }));
  const mine = async () => (await getDocs(query(col("products"), where("sellerId", "==", user().uid)))).docs.map(x => prow(x.id, x.data())).filter(p => true);
  async function mineLive() { const s = await getDocs(query(col("products"), where("sellerId", "==", user().uid))); return s.docs.filter(x => !x.data().deleted).map(x => prow(x.id, x.data())).sort((a, b) => b._t - a._t); }
  async function mkOrder(b) {
    const u = user(), pf = await profile(), items = b.items, addr = str(b.address, 5, 200, "Anwani"), ph = str(b.phone, 6, 20, "Simu");
    if (!METHODS.includes(b.method)) throw E("Njia ya malipo si sahihi");
    if (!Array.isArray(items) || !items.length || items.length > 30) throw E("Kikapu ki tupu");
    let made = [];
    await runTransaction(fs, async tx => {
      made = []; const snaps = [];
      for (const it of items) snaps.push(await tx.get(dc("products", it.pid)));
      const g = {};
      snaps.forEach((s, i) => {
        const n = I(items[i].qty); if (!s.exists() || s.data().deleted || n < 1) throw E("Bidhaa si sahihi");
        const d = s.data(); if (d.sellerId == u.uid) throw E("Huwezi kununua bidhaa yako mwenyewe");
        if (d.stock < n) throw E(d.title + ": zimebaki " + d.stock + " tu");
        (g[d.sellerId] = g[d.sellerId] || []).push({ id: s.id, d, n });
      });
      for (const [sid, l] of Object.entries(g)) {
        l.forEach(x => tx.update(dc("products", x.id), { stock: x.d.stock - x.n }));
        const ref = doc(col("orders")), total = l.reduce((a, x) => a + x.d.priceUsd * x.n, 0);
        tx.set(ref, { buyerId: u.uid, buyerName: pf.name, sellerId: sid, sellerName: l[0].d.sellerName, status: "pending", totalUsd: Math.round(total * 100) / 100, method: b.method, address: addr, phone: ph, hiddenBuyer: false, createdAt: now(), events: [{ status: "pending", ts: now() }], items: l.map(x => ({ pid: x.id, title: x.d.title, qty: x.n, priceUsd: x.d.priceUsd })) });
        made.push({ sid, ref, l });
      }
    });
    inv();
    for (const m of made) { await note(m.sid, "Oda mpya inasubiri malipo"); for (const x of m.l) if (x.d.stock - x.n <= 3) await note(m.sid, "Stoo inakaribia kuisha: " + x.d.title + " (zimebaki " + (x.d.stock - x.n) + ")"); }
    return { orders: made.map(m => m.ref.id), status: "pending" };
  }
  window.api = async (p, b) => {
    const [path, qs] = p.split("?"), q = new URLSearchParams(qs || ""), post = b !== undefined; let m;
    try {
      if (path == "/api/products" && !post) return { categories: CATS, rate: RATE, products: await plist(q) };
      if (path == "/api/shops") {
        const by = {}; (await plist(q, 300)).forEach(r => { (by[r.seller_id] = by[r.seller_id] || { id: r.seller_id, name: r.seller, contact: r.contact, lat: r.lat, lng: r.lng, km: null, products: [] }).products.push(r); });
        const s = Object.values(by); s.forEach(x => { const k = x.products.map(r => r.km).filter(v => v != null); x.km = k.length ? Math.min(...k) : null; });
        s.sort((a, c) => ((a.km == null) - (c.km == null)) || (a.km || 0) - (c.km || 0)); return { rate: RATE, shops: s };
      }
      if (path == "/api/ads" && !post) return { ads: await adsList(q) };
      if ((m = path.match(/^\/api\/ads\/([^/]+)\/events$/)) && post) { await updateDoc(dc("ads", m[1]), { [b.t == "click" ? "clicks" : "views"]: increment(1) }).catch(() => {}); return { ok: true }; }
      if (path == "/api/auth/register" || path == "/api/auth/login") {
        const ph = String(b.phone || "").replace(/[ \-]/g, ""); if (!/^\+?\d{6,15}$/.test(ph)) throw E("Namba ya simu si sahihi");
        const email = "p" + ph.replace("+", "") + "@sokoshop.app", pw = String(b.password || "");
        try {
          if (path.endsWith("register")) {
            const nm = str(b.name, 2, 40, "Jina"); if (pw.length < 6) throw E("Nenosiri: herufi 6+");
            const c = await Au.createUserWithEmailAndPassword(auth, email, pw);
            await setDoc(dc("users", c.user.uid), { name: nm, phone: ph, country: "TZ", contact: ph, lat: null, lng: null, shareloc: false, credits: 0, createdAt: now() });
          } else await Au.signInWithEmailAndPassword(auth, email, pw);
        } catch (e) {
          const c = e.code || ""; if (c.includes("email-already")) throw E("Namba hii imeshasajiliwa");
          if (/invalid-credential|wrong-password|user-not-found/.test(c)) throw E("Namba au nenosiri si sahihi");
          if (c.includes("operation-not-allowed")) throw E("Washa Email/Password kwenye Firebase > Authentication > Sign-in method");
          throw e;
        }
        inv(); return { token: "1" };
      }
      if (path == "/api/me") { const u = user(), d = await profile(); return { id: u.uid, name: d.name, phone: d.phone, balance_usd: 0, credits: d.credits || 0, key_hint: null, demo_topup: true, country: d.country || "TZ", contact: d.contact || "", lat: d.lat ?? null, lng: d.lng ?? null, shareloc: d.shareloc ? 1 : 0, rate: RATE }; }
      if (path == "/api/profile" && post) {
        const u = user(), d = await profile(), la = typeof b.lat == "number" ? b.lat : (b.lat != null ? parseFloat(b.lat) : d.lat ?? null), ln = typeof b.lng == "number" ? b.lng : (b.lng != null ? parseFloat(b.lng) : d.lng ?? null);
        const sh = !!(b.shareloc ?? d.shareloc) && la != null && !isNaN(la), co = b.country == "XX" ? "XX" : b.country == "TZ" ? "TZ" : d.country || "TZ";
        const L = sh ? la : (la ?? null), N = sh ? ln : (ln ?? null);
        await updateDoc(dc("users", u.uid), { country: co, contact: String(b.contact ?? d.contact ?? "").slice(0, 60), lat: isNaN(L) ? null : L, lng: isNaN(N) ? null : N, shareloc: sh });
        const bt = writeBatch(fs); (await getDocs(query(col("products"), where("sellerId", "==", u.uid)))).docs.forEach(x => bt.update(x.ref, { lat: sh ? L : null, lng: sh ? N : null })); await bt.commit(); inv(); return { ok: true };
      }
      if (path == "/api/my/products") return { products: (await mineLive()).map(p => ({ id: p.id, title: p.title, price_usd: p.price_usd, stock: p.stock, category: p.category, cond: p.cond })) };
      if (path == "/api/products" && post) {
        const u = user(), d = await profile(), pr = parseFloat(b.price_usd); if (!(pr >= 0 && pr < 1e7)) throw E("Bei si sahihi");
        const im = String(b.image || "").trim(); if (im && !/^https?:\/\/\S{4,1000}$/.test(im)) throw E("Picha: weka kiungo kinachoanza na https://");
        const vd = String(b.video || "").trim(); if (vd && !/^https?:\/\/\S{4,1000}$/.test(vd)) throw E("Video: kiungo si sahihi");
        const r = await addDoc(col("products"), { sellerId: u.uid, sellerName: d.name, title: str(b.title, 2, 80, "Jina la bidhaa"), priceUsd: Math.round(pr * 100) / 100, descr: String(b.description || "").slice(0, 500), contact: str(b.contact, 3, 60, "Mawasiliano"), image: im, video: vd, category: CATS.includes(b.category) ? b.category : "nyingine", cond: b.cond == "used" ? "used" : "new", stock: I(b.stock, 1), lat: d.shareloc ? d.lat : null, lng: d.shareloc ? d.lng : null, deleted: false, createdAt: now() });
        inv(); return { id: r.id };
      }
      if ((m = path.match(/^\/api\/products\/([^/]+)\/(stock|delete)$/)) && post) { await updateDoc(dc("products", m[1]), m[2] == "stock" ? { stock: I(b.stock, 0) } : { deleted: true }); inv(); return { ok: true }; }
      if (path == "/api/notes") { const s = await getDocs(query(col("notes"), where("uid", "==", user().uid))); return { notes: s.docs.map(x => ({ id: x.id, txt: x.data().text, ts: x.data().createdAt, seen: x.data().seen ? 1 : 0 })).sort((a, c) => c.ts - a.ts).slice(0, 20) }; }
      if (path == "/api/notes/seen" && post) { const s = await getDocs(query(col("notes"), where("uid", "==", user().uid))); await Promise.all(s.docs.filter(x => !x.data().seen).map(x => updateDoc(x.ref, { seen: true }))); return { ok: true }; }
      if (path == "/api/credits/buy" && post) { await profile(); await updateDoc(dc("users", user().uid), { credits: increment(5) }); return { ok: true }; }  // MAJARIBIO: malipo halisi yanahitaji seva
      if (path == "/api/ads" && post) {
        const u = user(), d = await profile(), hl = str(b.headline, 3, 80, "Kichwa cha tangazo"), ps = await getDoc(dc("products", b.product_id));
        if (!ps.exists() || ps.data().sellerId != u.uid || ps.data().deleted) throw E("Bidhaa haipo kwenye akaunti yako");
        if ((d.credits || 0) < 1) throw E("Huna matangazo yaliyobaki. Nunua pakiti ya matangazo 5");
        const bt = writeBatch(fs); bt.update(dc("users", u.uid), { credits: increment(-1) }); bt.set(doc(col("ads")), { sellerId: u.uid, sellerName: d.name, productId: ps.id, headline: hl, views: 0, clicks: 0, createdAt: now() }); await bt.commit(); inv(); return { ok: true };
      }
      if (path == "/api/orders" && post) return await mkOrder(b);
      if (path == "/api/orders") return { orders: (await byBuyer()).filter(o => !o.hiddenBuyer && o.status != "cancelled").sort((a, c) => c.createdAt - a.createdAt).slice(0, 50).map(o => oj(o.id, o)) };
      if (path == "/api/seller/orders") return { orders: (await bySeller()).filter(o => o.status != "cancelled").sort((a, c) => c.createdAt - a.createdAt).slice(0, 40).map(o => oj(o.id, o)) };
      if ((m = path.match(/^\/api\/orders\/([^/]+)\/(pay|hide|status)$/)) && post) {
        const u = user(), r = dc("orders", m[1]), s = await getDoc(r); if (!s.exists()) throw E("Oda haipo"); const o = s.data(), ev = st => ({ status: st, events: arrayUnion({ status: st, ts: now() }) });
        if (m[2] == "status") {
          if (o.sellerId != u.uid) throw E("Si oda yako"); if (o.status == "pending") throw E("Subiri mnunuzi alipe");
          const F = ["paid", "processing", "shipped", "delivered"], i = F.indexOf(o.status); if (i < 0 || i == 3) throw E("Oda imeshafika au imeghairiwa");
          await updateDoc(r, ev(F[i + 1])); await note(o.buyerId, "Oda: " + F[i + 1]); return { status: F[i + 1] };
        }
        if (o.buyerId != u.uid) throw E("Si oda yako");
        if (m[2] == "pay") { if (o.status != "pending") throw E("Oda haisubiri malipo"); await updateDoc(r, ev("paid")); await note(o.sellerId, "Oda imelipwa"); return { ok: true }; }
        if (o.status == "pending") { await updateDoc(r, { ...ev("cancelled"), hiddenBuyer: true }); for (const i of o.items) await updateDoc(dc("products", i.pid), { stock: increment(i.qty) }).catch(() => {}); inv(); }
        else if (o.status == "delivered") await updateDoc(r, { hiddenBuyer: true }); else throw E("Oda bado inaendelea");
        return { ok: true };
      }
      if (path == "/api/seller/report") {
        const os = (await bySeller()).filter(o => !["pending", "cancelled"].includes(o.status)), t = now(), sum = s => os.filter(o => o.createdAt > t - s).reduce((a, o) => a + o.totalUsd, 0), tp = {};
        os.forEach(o => o.items.forEach(i => { const x = tp[i.pid] = tp[i.pid] || { title: i.title, qty: 0, usd: 0 }; x.qty += i.qty; x.usd += i.qty * i.priceUsd; }));
        return { today: sum(86400), week: sum(604800), days: [6, 5, 4, 3, 2, 1, 0].map(i => os.filter(o => o.createdAt > t - 86400 * (i + 1) && o.createdAt <= t - 86400 * i).reduce((a, o) => a + o.totalUsd, 0)), top: Object.values(tp).sort((a, c) => c.qty - a.qty).slice(0, 5), low: (await mineLive()).filter(p => p.stock <= 3).map(p => ({ id: p.id, title: p.title, stock: p.stock })) };
      }
      const msgs = async () => (await getDocs(query(col("messages"), where("participants", "array-contains", user().uid)))).docs.map(x => ({ id: x.id, ref: x.ref, ...x.data() }));
      if (path == "/api/chat" && post) {
        const u = user(), pf = await profile(), to = String(b.to || ""); if (!to || to == u.uid) throw E("Mpokeaji si sahihi");
        await addDoc(col("messages"), { from: u.uid, to, participants: [u.uid, to], text: str(b.text, 1, 500, "Ujumbe"), fromName: pf.name, toName: String(b.toName || "").slice(0, 40), seen: false, createdAt: now() }); return { ok: true };
      }
      if ((m = path.match(/^\/api\/chat\/([^/]+)$/))) {
        const u = user(), o = m[1], th = (await msgs()).filter(x => x.from == o || x.to == o).sort((a, c) => a.createdAt - c.createdAt).slice(-100);
        await Promise.all(th.filter(x => x.to == u.uid && !x.seen).map(x => updateDoc(x.ref, { seen: true })));
        const r = { msgs: th.map(x => ({ id: x.id, frm: x.from, txt: x.text, ts: x.createdAt })) }, f = th.find(x => x.from == o); if (f) r.name = f.fromName; return r;
      }
      if (path == "/api/chats") {
        const u = user(), th = {}; (await msgs()).sort((a, c) => c.createdAt - a.createdAt).forEach(x => { const o = x.from == u.uid ? x.to : x.from, t = th[o] = th[o] || { id: o, last: x.text, ts: x.createdAt, unread: 0, name: "" }; if (!t.name) t.name = x.from == u.uid ? x.toName : x.fromName; if (x.to == u.uid && !x.seen) t.unread++; });
        return { chats: Object.values(th).map(t => ({ ...t, name: t.name || "Mtumiaji" })) };
      }
      throw E("Haipo: " + path);
    } catch (e) {
      const c = e.code || ""; if (c.includes("permission-denied")) throw E("Hairuhusiwi: weka firestore.rules kwenye Firebase (angalia README)");
      if (c.includes("unavailable") || c.includes("network")) throw E("Hakuna muunganisho"); if (c.includes("failed-precondition")) throw E("Firestore inahitaji index: fungua kiungo kwenye console ya kivinjari");
      throw e;
    }
  };
  window.fbUser = () => auth.currentUser; window.fbSignOut = () => Au.signOut(auth); window.fbToken = async () => user().getIdToken(); inv();
  await new Promise(r => { const un = Au.onAuthStateChanged(auth, () => { un(); r(); }); });
}
try {
  const [A, Au, Fs] = await Promise.all([import(G + "firebase-app.js"), import(G + "firebase-auth.js"), import(G + "firebase-firestore.js")]);
  await build(A, Au, Fs);
} catch (e) { console.error(e); fail("Firebase haipakiwi: " + (e.message || e)); }
window._apiOk();
