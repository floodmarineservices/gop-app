#!/usr/bin/env python3
"""Keep Apple development certificates from piling up on the build server (UR_ASC_DEV_CERTS_20261203).

Every iPhone build archives on a fresh macOS runner with automatic signing, and Xcode makes a new
"Apple Development: Created via API" certificate for it. Apple allows only a few per team, so after a
handful of builds the archive fails ("Your account has reached the maximum number of certificates").

  free     before the archive: revoke development certificates that were made through the API by
           earlier builds (never certificates made any other way, e.g. on someone's Mac), and
           remember which development certificates exist now.
  cleanup  after the build: revoke the development certificate this build made.

Only development certificates are touched. Distribution signing, the App Store app and push
notifications (APNs key) are not affected. Uses the App Store Connect API key in ASC_KEY_ID,
ASC_ISSUER_ID and the .p8 file at ASC_KEY_PATH.
"""
import json, os, sys, time, urllib.request, urllib.error
import jwt  # PyJWT

API = "https://api.appstoreconnect.apple.com/v1"
DEV_TYPES = {"DEVELOPMENT", "IOS_DEVELOPMENT"}
STATE = os.path.join(os.environ.get("RUNNER_TEMP", "/tmp"), "dev-certs-before.json")


def token():
    key = open(os.environ["ASC_KEY_PATH"]).read()
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})


def call(method, path):
    req = urllib.request.Request(API + path, method=method, headers={"Authorization": "Bearer " + token()})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read()
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        print(f"::warning::App Store Connect {method} {path}: HTTP {e.code} {e.read()[:300]!r}")
        return None


def dev_certs():
    out, path = [], "/certificates?limit=200&fields[certificates]=name,displayName,certificateType,expirationDate"
    while path:
        r = call("GET", path)
        if r is None:
            break
        out += [c for c in r.get("data", []) if c["attributes"].get("certificateType") in DEV_TYPES]
        nxt = (r.get("links") or {}).get("next")
        path = nxt.replace(API, "") if nxt else None
    return out


def made_by_api(c):
    a = c["attributes"]
    return "created via api" in (a.get("name") or "").lower() or "created via api" in (a.get("displayName") or "").lower()


def revoke(c, why):
    a = c["attributes"]
    ok = call("DELETE", "/certificates/" + c["id"]) is not None
    print(("Revoked" if ok else "Could not revoke") + f" {a.get('certificateType')} '{a.get('name')}' ({c['id']}, expires {a.get('expirationDate')}): {why}")


def main(mode):
    certs = dev_certs()
    print(f"{len(certs)} development certificate(s) on the team")
    if mode == "free":
        for c in certs:
            if made_by_api(c):
                revoke(c, "made by an earlier build")
        json.dump([c["id"] for c in dev_certs()], open(STATE, "w"))
    elif mode == "cleanup":
        before = set(json.load(open(STATE))) if os.path.exists(STATE) else None
        for c in certs:
            if before is not None and c["id"] not in before and made_by_api(c):
                revoke(c, "made by this build")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "free")
