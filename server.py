#!/usr/bin/env python3
"""SokoShop: inatoa app (folda public/) + proxy ya kupakia faili. Mtumiaji wa Firebase -> hifadhi yako (ufunguo unabaki hapa). Stateless, stdlib only."""
import http.server, json, mimetypes, os, re, socketserver, time, urllib.error, urllib.parse, urllib.request
PORT = int(os.environ.get("PORT", "8080"))
BASE = os.environ.get("STORAGE_BASE", "https://safi-space-manager.lovable.app").rstrip("/")
KEY = os.environ.get("STORAGE_API_KEY", "")            # SIRI: weka kwenye Railway Variables tu
FBKEY = os.environ.get("FIREBASE_API_KEY", "")          # web apiKey ya project ya Firebase (si siri)
LOOKUP = os.environ.get("AUTH_LOOKUP_URL", "https://identitytoolkit.googleapis.com/v1/accounts:lookup")
ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")          # weka https://JINA.github.io ukishajua
MAX_IMG = int(float(os.environ.get("MAX_IMAGE_MB", "6")) * 1048576); MAX_VID = int(float(os.environ.get("MAX_VIDEO_MB", "25")) * 1048576)
PER_HOUR = int(os.environ.get("UPLOADS_PER_HOUR", "30"))
OK_IMG = {"image/jpeg", "image/png", "image/webp", "image/gif"}; OK_VID = {"video/mp4", "video/webm"}
PUB = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "public"))
UA = "SokoShop-Proxy/1.0"; CACHE, HITS = {}, {}
class Err(Exception):
    def __init__(s, code, msg): s.code, s.msg = code, msg
def call(method, url, data=None, headers=None, timeout=90):
    if not url.startswith(("https://", "http://127.0.0.1", "http://localhost")): raise Err(502, "Anwani ya hifadhi si salama")
    req = urllib.request.Request(url, data=data, method=method, headers={"User-Agent": UA, **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: raw = r.read(); st = r.status
    except urllib.error.HTTPError as e: raw = e.read(); st = e.code
    except Exception as e: print("UPSTREAM ERR", method, url.split("?")[0], e); raise Err(502, "Hifadhi haipatikani")
    try: j = json.loads(raw) if raw else {}
    except ValueError: j = {"raw": raw[:200].decode("utf8", "replace")}
    if st >= 400: print("UPSTREAM", st, method, url.split("?")[0], str(j)[:300]); raise Err(401 if st in (401, 403) and "identitytoolkit" not in url and url != LOOKUP else (401 if "lookup" in url else 502), "Hifadhi imekataa (%d)" % st)
    return j
def verify(tok):
    c = CACHE.get(tok)
    if c and c[1] > time.time(): return c[0]
    if not FBKEY: raise Err(500, "FIREBASE_API_KEY haijawekwa")
    try: j = call("POST", LOOKUP + "?key=" + urllib.parse.quote(FBKEY), json.dumps({"idToken": tok}).encode(), {"Content-Type": "application/json"}, 15)
    except Err: raise Err(401, "Ingia tena (kitambulisho kimeisha au si sahihi)")
    u = (j.get("users") or [None])[0]
    if not u or not u.get("localId"): raise Err(401, "Ingia tena")
    if len(CACHE) > 2000: CACHE.clear()
    CACHE[tok] = (u["localId"], time.time() + 300); return u["localId"]
def rate(uid):
    t = time.time(); h = [x for x in HITS.get(uid, []) if t - x < 3600]
    if len(h) >= PER_HOUR: raise Err(429, "Umefikia kikomo cha kupakia (kwa saa). Jaribu baadaye")
    h.append(t); HITS[uid] = h
def store(uid, name, mime, data):
    if not KEY: raise Err(500, "STORAGE_API_KEY haijawekwa kwenye seva")
    name = "%s-%d-%s" % (uid[:6], int(time.time()), re.sub(r"[^\w.\- ]", "_", name.rsplit("/", 1)[-1])[:80] or "faili")
    H = {"x-api-key": KEY, "Content-Type": "application/json"}
    a = call("POST", BASE + "/api/public/v1/files", json.dumps({"name": name, "size_bytes": len(data), "mime_type": mime}).encode(), H)
    a = a.get("file") if isinstance(a.get("file"), dict) and not a.get("upload_url") else a
    up, done = a.get("upload_url"), a.get("complete_url")
    if not up or not done: print("UNEXPECTED init response keys:", list(a)); raise Err(502, "Jibu la hifadhi si la kawaida")
    call("PUT", urllib.parse.urljoin(BASE + "/", up), data, {"Content-Type": mime}, 120)
    r = call("POST", urllib.parse.urljoin(BASE + "/", done), b"{}", H)
    f = r.get("file") or r
    if not (f.get("url") or f.get("api_url")): print("UNEXPECTED complete response:", str(r)[:300]); raise Err(502, "Jibu la hifadhi si la kawaida")
    return {"id": f.get("id"), "url": f.get("url") or f.get("api_url"), "api_url": f.get("api_url")}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s, *a): pass
    def send(s, code, obj):
        b = json.dumps(obj).encode(); s.send_response(code); s.send_header("Content-Type", "application/json; charset=utf-8"); s.send_header("Content-Length", str(len(b)))
        s.send_header("Access-Control-Allow-Origin", ORIGIN); s.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-File-Name"); s.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS"); s.end_headers(); s.wfile.write(b)
    def do_OPTIONS(s): s.send(204, {})
    def do_GET(s):
        p = urllib.parse.unquote(urllib.parse.urlparse(s.path).path)
        if p == "/healthz": return s.send(200, {"ok": True, "storage_key": bool(KEY), "firebase_key": bool(FBKEY)})
        fp = os.path.realpath(os.path.join(PUB, "index.html" if p in ("", "/") else p.lstrip("/")))
        if not fp.startswith(PUB + os.sep) or not os.path.isfile(fp): return s.send(404, {"error": "Haipo"})
        ct = mimetypes.guess_type(fp)[0] or "application/octet-stream"; ct += "; charset=utf-8" if ct.startswith("text/") or ct.endswith(("javascript", "json")) else ""
        d = open(fp, "rb").read(); s.send_response(200); s.send_header("Content-Type", ct); s.send_header("Content-Length", str(len(d))); s.send_header("Cache-Control", "no-cache"); s.send_header("X-Content-Type-Options", "nosniff"); s.end_headers(); s.wfile.write(d)
    def do_POST(s):
        try:
            if s.path != "/upload": raise Err(404, "Haipo")
            m = re.match(r"Bearer (\S+)", s.headers.get("Authorization", ""))
            if not m: raise Err(401, "Ingia kwanza")
            uid = verify(m.group(1)); mime = (s.headers.get("Content-Type") or "").split(";")[0].strip().lower(); n = int(s.headers.get("Content-Length") or 0)
            if mime not in OK_IMG | OK_VID: raise Err(400, "Aina ya faili hairuhusiwi (picha jpg/png/webp/gif au video mp4/webm)")
            if n < 1 or n > (MAX_IMG if mime in OK_IMG else MAX_VID): raise Err(413, "Faili ni kubwa mno")
            rate(uid); data = s.rfile.read(n)
            s.send(200, store(uid, urllib.parse.unquote(s.headers.get("X-File-Name", "faili")), mime, data))
        except Err as e: s.send(e.code, {"error": e.msg})
        except Exception as e: print("ERR", e); s.send(500, {"error": "Hitilafu ya seva"})
class Srv(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
if __name__ == "__main__":
    print("SokoShop port %d | storage key: %s | firebase key: %s" % (PORT, bool(KEY), bool(FBKEY))); Srv(("", PORT), H).serve_forever()
