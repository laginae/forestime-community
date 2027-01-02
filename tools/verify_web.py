# SPDX-License-Identifier: MPL-2.0
"""Exercise both loopback servers in disposable directories, with no real profile or UI."""
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from http.client import HTTPConnection

ROOT = Path(__file__).resolve().parents[1]
API = "/api/community/"
MARKER = ".forestime-community-web"


def check(folder, program, old=None):
    app = folder / "app"
    app.mkdir()
    for name in ("server.py", "server.mjs", "index.html", "app.js", "style.css"):
        shutil.copyfile(ROOT / "web-share" / "app" / name, app / name)
    data = folder / "community-web-data"
    foreign = folder / "unmarked"
    foreign.mkdir()
    (foreign / "state.json").write_text("untouched", encoding="utf8")
    env = dict(os.environ, FORESTIME_COMMUNITY_NO_OPEN="1", PYTHONUTF8="1",
               FORESTIME_DATA_DIR=str(foreign))
    env.pop("FORESTIME_COMMUNITY_DATA_DIR", None)
    options = dict(cwd=app, env=env, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    cmd = [*program, "--port", "0", "--no-open"]
    for wrong in [foreign, folder / "Forestime" / "sub", folder / "community-data"]:
        env["FORESTIME_COMMUNITY_DATA_DIR"] = str(wrong)
        refused = subprocess.run(cmd, timeout=8, **options)
        assert refused.returncode and not (wrong / MARKER).exists()
    del env["FORESTIME_COMMUNITY_DATA_DIR"]
    with subprocess.Popen(cmd, **options) as server:
        try:
            for line in server.stdout:
                found = re.search(rb"http://127\.0\.0\.1:(\d+)/", line)
                if found:
                    port = int(found[1])
                    break
            else:
                raise RuntimeError("No local server")

            revision = ""
            def request(url, payload=None, status=200, **headers):
                nonlocal revision
                conn = HTTPConnection("127.0.0.1", port, timeout=5)
                try:
                    if isinstance(payload, dict):
                        payload = json.dumps(payload).encode()
                        headers["Content-Type"] = "application/json"
                    if revision:headers["X-Forestime-Revision"]=revision
                    if payload is not None:
                        headers["Origin"]="http://127.0.0.1:"+str(port)
                        headers["X-Forestime-Revision"]=revision
                        if url.endswith("import-preview"):headers["Content-Type"]="application/octet-stream"
                    conn.request("GET" if payload is None else "POST", url, payload, headers)
                    response = conn.getresponse()
                    revision=response.getheader("X-Forestime-Revision",revision)
                    body = response.read()
                    assert response.status == status, (url, response.status, body[:120])
                    return body
                finally:
                    conn.close()

            page = request("/").decode()
            sid = re.search(r'name="forestime-session" content="([^"]+)"', page)[1]
            assert (data / MARKER).read_text("ascii") in page
            assert (foreign / "state.json").read_text("utf8") == "untouched"
            request(API+"data", status=403)
            assert request("/api/data", status=404) is not None
            request("/", status=403, Host="localhost")
            auth = {"X-Forestime-Community": sid}
            request(API+"data", status=403, Origin="null", **auth)
            request("/server.py", status=404)
            request("/server.mjs", status=404)
            request("/state.json", status=404)

            def api(name, payload=None, status=200):
                return request(API+name, payload, status, **auth)

            obj = json.loads(api("data"))
            state = obj["state"]
            state.update(Cloud={"Email": "discard", "Replica": "discard"},
                         Reminders={"Owners": ["discard"]}, DiaryForAi=True,
                         flags={"coachPreviewUnreviewed": True}, Nested={"apiKey": "discard"})
            state["Digests"]["Automatic"] = True
            state["Work"]["Trees"] = [{"Day": "2026-01-02", "Species": 1, "Category": 1}]
            state["ProjectBook"] = {"Projects": [{"Name": "sample"}]}
            api("save", {"state": state, "diary": obj["diary"]})
            current = api("data")
            assert b"discard" not in current and b"coachPreviewUnreviewed" not in current
            clean = json.loads(current)["state"]
            assert not clean["DiaryForAi"] and not clean["Digests"]["Automatic"]
            backup = api("export-zip")
            with zipfile.ZipFile(io.BytesIO(backup)) as archive:
                assert set(archive.namelist()) == {"manifest.json", "state.json", "three-lines.json"}
                assert "ProjectBook" not in json.loads(archive.read("state.json"))
                for item in archive.namelist():
                    assert b"discard" not in archive.read(item)
            with zipfile.ZipFile(io.BytesIO(api("export-zip?includeProjects=1"))) as archive:
                assert "ProjectBook" in json.loads(archive.read("state.json"))
            api("import-preview", {"Version": 1}, 400)
            preview = json.loads(api("import-preview", old or backup))
            assert preview["trees"] == 1 and preview["receipt"] and "state" not in preview
            api("import-apply", {"receipt":preview["receipt"]})
            assert json.loads(api("data"))["state"]["Timer"] is None
            assert list((data / "import-backups").glob("*/state.json"))
            (data / "state.json").write_text("{", encoding="utf8")
            api("save", {"state": clean}, 400)
            assert (data / "state.json").read_text("utf8") == "{"
            print(program[1], "PASS")
            return backup
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == "__main__":
    if not __debug__:
        sys.exit("Run without -O")
    with tempfile.TemporaryDirectory(prefix="community-test-") as tmp:
        sample = None
        for n, runtime in enumerate(([sys.executable, "server.py"], ["node", "server.mjs"])):
            case = Path(tmp) / str(n)
            case.mkdir()
            sample = check(case, runtime, sample)
