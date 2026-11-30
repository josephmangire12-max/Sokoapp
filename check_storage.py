#!/usr/bin/env python3
"""Jaribu hifadhi yako kabla ya kuweka proxy:  STORAGE_API_KEY=hf_... python3 check_storage.py
Inaonyesha majibu halisi (ufunguo hauchapishwi). Tuma matokeo kwangu likitokea kosa."""
import base64, json, os, urllib.error, urllib.request
BASE = os.environ.get("STORAGE_BASE", "https://safi-space-manager.lovable.app").rstrip("/"); KEY = os.environ.get("STORAGE_API_KEY", "")
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
def go(m, u, d=None, h=None):
    r = urllib.request.Request(u if u.startswith("http") else BASE + u, data=d, method=m, headers={"User-Agent": "SokoShop-Check/1.0", **(h or {})})
    try:
        with urllib.request.urlopen(r, timeout=60) as x: st, b = x.status, x.read()
    except urllib.error.HTTPError as e: st, b = e.code, e.read()
    try: j = json.loads(b) if b else {}
    except ValueError: j = b[:200]
    print(m, u.split("?")[0][:70], "->", st, json.dumps(j)[:300]); return st, j
if not KEY: raise SystemExit("Weka STORAGE_API_KEY kwanza")
H = {"x-api-key": KEY, "Content-Type": "application/json"}
go("GET", "/api/public/v1/videos?limit=1", h={"x-api-key": KEY})
s, a = go("POST", "/api/public/v1/files", json.dumps({"name": "check.png", "size_bytes": len(PNG), "mime_type": "image/png"}).encode(), H)
a = a.get("file") if isinstance(a, dict) and isinstance(a.get("file"), dict) and not a.get("upload_url") else a
if not (isinstance(a, dict) and a.get("upload_url") and a.get("complete_url")): raise SystemExit("Hatukupata upload_url/complete_url; tuma jibu hapo juu")
go("PUT", a["upload_url"], PNG, {"Content-Type": "image/png"})
s, c = go("POST", a["complete_url"], b"{}", H); f = c.get("file", c) if isinstance(c, dict) else {}
print("\nURL ya picha:", f.get("url") or f.get("api_url"), "\nFungua URL hiyo kwenye kivinjari: lazima ionyeshe picha ndogo (nukta 1). Kama haionekani, picha hazitaonekana kwenye app.")
if f.get("id"): go("GET", "/api/public/v1/files?id=" + str(f["id"]), h={"x-api-key": KEY})
