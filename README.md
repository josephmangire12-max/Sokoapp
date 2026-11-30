# SokoShop (GitHub + Railway + Firebase + hifadhi yako)

Mradi mmoja, service moja kwenye Railway:
- **Railway** inatoa app (`public/`) kwa HTTPS na inapokea picha/video kupitia `/upload`.
- **Firebase** (Authentication + Firestore) inahifadhi akaunti, bidhaa, oda, gumzo, matangazo.
- **Hifadhi yako** (safi-space-manager) inahifadhi picha na video. Ufunguo wake unakaa kwenye Railway tu.

Hakuna diski wala Volume inayohitajika.

## Yaliyomo
```
server.py            seva (app + /upload + /healthz)
Dockerfile           maelekezo ya kujenga (Railway inayatumia)
railway.json         health check
firestore.rules      sheria za Firestore (bandika kwenye Firebase)
check_storage.py     jaribio la hifadhi yako (hiari, kwenye kompyuta)
public/              index.html, backend.js, firebase-config.js, api-studio.html
```

## 1. Firebase (mara moja)
1. Firebase console > project yako > **Authentication > Get started > Sign-in method > Email/Password > Enable**.
2. **Firestore Database > Create database** (production mode).
3. **Firestore > Rules** > bandika `firestore.rules` > **Publish**. (Ukiwa na app nyingine kwenye project hii, usifute rules zake: ongeza vizuizi vya `soko_` ndani ya zile zilizopo.)

## 2. Jaribu hifadhi yako (hiari lakini inashauriwa)
`STORAGE_API_KEY=hf_UFUNGUO_WAKO python3 check_storage.py` kwenye kompyuta. Kila hatua iwe 200, na URL ya picha ifunguke kwenye kivinjari.

## 3. GitHub
1. github.com > **New repository** > jina `sokoshop` > Create.
2. **uploading an existing file** > buruta vitu vilivyo **ndani** ya folda `sokoshop` (si folda yenyewe): `server.py`, `Dockerfile`, `railway.json`, `firestore.rules`, `check_storage.py`, `README.md`, na folda `public`.
3. **Commit changes**. Hakikisha `Dockerfile` na `server.py` viko kwenye mzizi wa repo (si ndani ya folda nyingine), na `public/index.html` ipo.
4. **Usiweke ufunguo wa hifadhi popote kwenye GitHub.**

## 4. Railway
1. railway.com > **New Project > Deploy from GitHub repo** > ruhusu GitHub > chagua `sokoshop`. Itaona `Dockerfile` yenyewe.
2. Service > **Variables** > ongeza:

| Jina | Thamani |
|---|---|
| `STORAGE_API_KEY` | ufunguo wako wa hifadhi (`hf_...`) |
| `FIREBASE_API_KEY` | `AIzaSyBUtnqmAUcrcO5ZbcyRHGKW1KUWxj1IWEs` (apiKey ya Firebase) |
| `STORAGE_BASE` | `https://safi-space-manager.lovable.app` (hiari, ndiyo chaguo-msingi) |

3. **Settings > Networking > Generate Domain**. Utapata `https://xxxx.up.railway.app`.
4. Fungua `https://xxxx.up.railway.app/healthz`: lazima ionyeshe `"storage_key": true, "firebase_key": true`.

## 5. Ruhusu anwani ya Railway kwenye Firebase
Firebase > Authentication > **Settings > Authorized domains > Add domain** > weka `xxxx.up.railway.app` (bila https://).

## 6. Jaribu
Fungua `https://xxxx.up.railway.app/`: jisajili, weka bidhaa na picha, kisha ingia na akaunti ya pili ununue. API Studio: `/api-studio.html`.
Ukibadilisha faili kwenye GitHub, Railway inajenga upya yenyewe. Bei ya kiwango cha TZS: `SOKO_RATE` ndani ya `public/firebase-config.js`.

## Matatizo
| Dalili | Sababu |
|---|---|
| Deploy inashindwa | `Dockerfile` si kwenye mzizi wa repo, au `public` haikupakiwa |
| `/healthz` inaonyesha `false` | Variable haijawekwa (angalia majina) |
| "Hairuhusiwi: weka firestore.rules" | Rules hazijabandikwa/Publish |
| Kujisajili kunakataa | Email/Password haijawashwa, au domain haijaongezwa kwenye Authorized domains |
| Kupakia picha kunakataa 401 | Ingia tena; au `FIREBASE_API_KEY` si ya project hii |
| Kupakia kunarudisha 502 | Hifadhi imekataa: endesha `check_storage.py` na unitumie matokeo |
| Picha inapakia lakini haionekani | URL ya hifadhi inahitaji ufunguo/kuingia: haiwezi kuonyeshwa hadharani |

## Vikomo
- **Hakuna malipo halisi** (ya kuigwa). Stoo na matangazo yanaweza kuchezewa na mtumiaji mjanja (bila seva ya hifadhidata). Kwa pesa halisi tumia toleo lenye seva na hifadhidata.
- Kila mtu anasoma bidhaa 300 za kwanza (inaathiri kiwango cha bure cha Firebase). Push za kifaa app ikiwa imefungwa hazipo.
- Weka instance moja tu kwenye Railway.
