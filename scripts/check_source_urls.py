"""Request every distinct source URL in data/curated and data/packs; list non-200s.
Does not try to get around bot protection: a redirect to an anti-bot/apology page is
reported as BOT_BLOCKED (unverifiable by script), not as dead and not retried."""
import csv
import glob
import json
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

REPO = Path(r"./")
files = sorted(glob.glob(str(REPO / "data/curated/*.csv")) + glob.glob(str(REPO / "data/packs/*/*.csv")))
urls = {}
for f in files:
    with open(f, encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))
    for row in rows:
        for v in row.values():
            if v and isinstance(v, str) and v.startswith("http"):
                urls.setdefault(v.strip(), set()).add(Path(f).relative_to(REPO).as_posix())

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if "apology" in newurl or "abuse" in newurl or "captcha" in newurl.lower():
            raise urllib.error.HTTPError(newurl, 999, "BOT_BLOCKED", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

opener = urllib.request.build_opener(NoRedirect)
UA = {"User-Agent": "MedClash-source-audit/1.0 (link check; contact repo owner)"}

def check(u):
    for method in ("HEAD", "GET"):
        try:
            r = opener.open(urllib.request.Request(u, headers=UA, method=method), timeout=25)
            return u, r.status, ""
        except urllib.error.HTTPError as e:
            if e.code == 999:
                return u, "BOT_BLOCKED", ""
            if method == "HEAD" and e.code in (403, 405, 400, 501):
                continue
            return u, e.code, str(e.reason)[:60]
        except Exception as e:
            if method == "HEAD":
                continue
            return u, "ERROR", type(e).__name__ + ": " + str(e)[:60]
    return u, "ERROR", "?"

with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(check, sorted(urls)))
out = [{"url": u, "status": s, "note": n, "files": sorted(urls[u])} for u, s, n in res]
Path(sys.argv[1]).write_text(json.dumps(out, indent=1), encoding="utf-8")
from collections import Counter

print("distinct URLs:", len(out), Counter(str(o["status"]) for o in out))
for o in out:
    if o["status"] != 200:
        print(o["status"], o["url"], o["note"], o["files"])
