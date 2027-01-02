# SPDX-License-Identifier: MPL-2.0
"""森时 v1.89 离线服务复测。只使用本机回环、受测源码和新建的合成目录。"""
import concurrent.futures
import contextlib
import hashlib
import http.client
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

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
APP = ROOT / "web-share" / "app"
NAMES = ["state.json", "three-lines.json", "home-state.json"]
COUNT = 0


def check(value, label):
    global COUNT
    if not value:
        raise AssertionError(label)
    COUNT += 1


def snapshot(d):
    return [p.read_bytes() if p.exists() else None for p in [d / n for n in NAMES]]


def payload(obj):
    return json.dumps(obj, ensure_ascii=False).encode("utf-8")


def digest(b):
    return hashlib.sha256(b).hexdigest()


def archive(entries):
    blob = io.BytesIO()
    with zipfile.ZipFile(blob, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for name, b in entries.items():
            z.writestr(name, b)
    return blob.getvalue()


def stage(app):
    app.mkdir()
    (app/"walk").mkdir()
    for name in ["server.py","server.mjs","app.js","style.css","index.html"]:
        shutil.copyfile(APP/name,app/name)
    for file in (ROOT/"src"/"walk").glob("*"):
        if file.suffix in (".js",".css",".html"):
            shutil.copyfile(file,app/"walk"/file.name)
    shutil.copyfile(APP/"walk-bridge.js",app/"walk"/"bridge.js")
    ix=app/"walk"/"index.html"
    ix.write_text(ix.read_text(encoding="utf8").replace('<script type="module" src="walk.js">','<script src="bridge.js"></script><script type="module" src="walk.js">'),encoding="utf8")
    for p in (ROOT/"vendor"/"three").glob("*.js"):
        shutil.copyfile(p,app/"walk"/p.name)


class Client:
    def __init__(self, port):
        self.port=port
        self.sess=""
        self.rev=""
        self.origin="http://127.0.0.1:"+str(port)

    def req(self, route, obj=None, auth=True, rev=None):
        body=obj if isinstance(obj,bytes) else payload(obj) if obj is not None else None
        headers={"Sec-Fetch-Site":"same-origin"}
        if auth:
            headers["X-Forestime-Community"]=self.sess
        if rev or self.rev:
            headers["X-Forestime-Revision"]=rev or self.rev
        if body is not None:
            headers["Origin"]=self.origin
            headers["Content-Type"]="application/octet-stream" if route=="/api/community/import-preview" else "application/json"
        h=http.client.HTTPConnection("127.0.0.1",self.port,timeout=12)
        try:
            h.request("POST" if body is not None else "GET",route,body,headers)
            r=h.getresponse()
            content=r.read()
            return r.status,dict(r.getheaders()),content
        finally:
            h.close()

    def get(self,route,obj=None,want=200):
        code,headers,data=self.req(route,obj)
        check(code==want,(route,want,code,str(data[:120]) if code!=200 else len(data)))
        if headers.get("X-Forestime-Revision"):
            self.rev=headers["X-Forestime-Revision"]
        if headers.get("Content-Type","").startswith("application/json"):
            return json.loads(data)
        return data


@contextlib.contextmanager
def service(kind,app,d):
    launch=[sys.executable,"-B",str(app/"server.py")] if kind=="py" else ["node",str(app/"server.mjs")]
    env={**os.environ,"FORESTIME_COMMUNITY_DATA_DIR":str(d),"FORESTIME_COMMUNITY_PORT":"0","FORESTIME_COMMUNITY_NO_OPEN":"1","PYTHONIOENCODING":"utf-8"}
    env.pop("MIMO_API_KEY",None)
    p=subprocess.Popen(launch,cwd=app,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,encoding="utf8")
    try:
        text="".join(p.stdout.readline() for _ in range(6))
        match=re.search(r"http://127\.0\.0\.1:(\d+)/",text)
        if not match:
            raise Exception("Service did not start: "+(p.stderr.read(500) if p.poll() is not None else "check console"))
        c=Client(int(match.group(1)))
        code,headers,index=c.req("/")
        check(code==200 and headers.get("X-Content-Type-Options")=="nosniff","MIME policy")
        check("script-src 'self'" in headers["Content-Security-Policy"] and "unsafe-inline" not in headers["Content-Security-Policy"],"CSP")
        c.sess=re.search(r'name="forestime-session" content="([a-f0-9]{64})"',index.decode()).group(1)
        check(c.sess not in text and str(d) not in text,"no token or path printed")
        yield c
        check(c.req("/api/community/shutdown",{})[0]==200,"shutdown")
        check(p.wait(timeout=8)==0,"clean exit")
    finally:
        if p.poll() is None:
            p.terminate()
            p.wait(timeout=8)
        p.stdout.close()
        err=p.stderr.read()
        p.stderr.close()
        if err:
            print(kind,"stderr:",err[:500])


def exercise(kind,app,d):
    print("Testing",kind,flush=True)
    with service(kind,app,d) as c:
        duplicate=["node",str(app/"server.mjs")] if kind=="py" else [sys.executable,"-B",str(app/"server.py")]
        duplicate_env={**os.environ,"FORESTIME_COMMUNITY_DATA_DIR":str(d),"FORESTIME_COMMUNITY_PORT":"0","FORESTIME_COMMUNITY_NO_OPEN":"1","PYTHONIOENCODING":"utf-8"}
        duplicate_env.pop("MIMO_API_KEY",None)
        block=subprocess.run(duplicate,env=duplicate_env,cwd=app,capture_output=True,timeout=10)
        check(block.returncode!=0 and "此数据目录".encode() in block.stderr,"one runtime per data directory")
        for url in ["/api/community/data","/api/community/export-zip"]:
            check(c.req(url,auth=False)[0]==403,"no session")
        check(c.req("/api/community/save",{},auth=False)[0]==403,"writes require session")
        check(c.req("/server.py")[0]==404 and c.req("/server.mjs")[0]==404,"application-only static paths")
        check(c.req("/walk/walklang.js")[0]==200,"allow bundled static assets")
        data=c.get("/api/community/data")
        check("dataDir" not in data and len(c.rev)==64,"no paths, versioned read")
        state=data["state"]
        state.update(DraftTask="沙盒",Cloud={"Email":"SYNTHETIC_LOCAL_ACCOUNT"},
                     DiaryForAi=True,ShareDiary=True,
                     ProjectBook={"Projects":[],"Flags":{"CoachPreviewUnreviewed":True,"IncludeProjectsInAiReport":True}},
                     Planner={"Items":[{"Value":{"ProjectId":"SYNTHETIC_PROJECT"}}]})
        diary={"Entries":[{"Key":"2026-12-30","Value":{"Best":"SYNTHETIC_DIARY"}}]}
        home=data["homeState"]
        home["revision"]=7
        check(c.get("/api/community/save",{"state":state,"diary":diary,"homeState":home})["ok"],"save")
        files=snapshot(d)
        check(all(files),"three files")
        check(c.get("/api/community/data")["diary"]["Entries"]==diary["Entries"],"journal roundtrip")
        standard=c.get("/api/community/export-zip")
        full=c.get("/api/community/export-zip?includeProjects=1&includeHome=1")
        for i,blob in enumerate([standard,full]):
            with zipfile.ZipFile(io.BytesIO(blob)) as z:
                check(z.testzip() is None,"ZIP")
                meta=json.loads(z.read("manifest.json"))
                raw=z.read("state.json")
                check(meta["StateDigest"]==digest(raw) and meta["DiaryDigest"]==digest(z.read("three-lines.json")),"digest")
                check("SYNTHETIC_LOCAL_ACCOUNT" not in raw.decode(),"device-only cloud account removed")
                check(("SYNTHETIC_PROJECT" in raw.decode())==bool(i),"only explicit project data")
                sent=json.loads(raw)
                check(not sent["DiaryForAi"] and not sent["ShareDiary"] and
                      not sent.get("ProjectBook",{}).get("Flags",{}).get("IncludeProjectsInAiReport"),"permissions not portable")
                check(("home-state.json" in z.namelist())==bool(i),"only explicit cabin data")
        old_rev=c.rev
        a={"state":dict(state,DraftTask="one"),"diary":{"Entries":[]}}
        b={"state":dict(state,DraftTask="two"),"diary":diary}
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            outcomes=list(pool.map(lambda x:c.req("/api/community/save",x,rev=old_rev)[0],[a,b]))
        check(sorted(outcomes)==[200,409],"one writer wins")
        after=c.get("/api/community/data")
        check((after["state"]["DraftTask"]=="two")==bool(after["diary"]["Entries"]),"no mixed generation")
        before=snapshot(d)
        c.get("/api/community/save",dict(a,diary={"Entries":0}),400)
        check(before==snapshot(d),"invalid set not partly written")
        r=c.get("/api/community/import-preview",full)
        check(r["verified"] and r["hasDiary"] and r["hasHomeState"] and "state" not in r,"summary only")
        c.get("/api/community/save",{"diary":dict(diary,Prompts=[1])})
        c.get("/api/community/import-apply",{"receipt":r["receipt"]},409)
        pending=snapshot(d)
        c.get("/api/community/import-preview",archive({"state.json":files[0],"manifest.json":payload({"App":"Forestime","Format":1,"StateDigest":"different"})}),400)
        c.get("/api/community/import-preview",archive({"state.json":files[0],"legacy/state.json":files[0]}),400)
        c.get("/api/community/import-preview",archive({"state.json":files[0],**{"item-"+str(i)+".txt":"x" for i in range(64)}}),400)
        c.get("/api/community/import-preview",archive({"state.json":files[0],"manifest.json":" "*65537}),400)
        c.get("/api/community/import-preview",payload({"Version":999,"Work":{}}),400)
        check(pending==snapshot(d),"no mutation during preview")
        r=c.get("/api/community/import-preview",archive({"old/state.json":files[0]}))
        check(not r["verified"] and not r["hasDiary"],"legacy folder")
        r=c.get("/api/community/import-preview",full)
        c.get("/api/community/import-apply",{"receipt":r["receipt"]})
        c.get("/api/community/import-apply",{"receipt":r["receipt"]},409)
        restored=c.get("/api/community/data")
        check(not restored["state"]["ProjectBook"]["Flags"]["IncludeProjectsInAiReport"],"import keeps AI permissions disabled")
        check(restored["state"]["DraftTask"]=="沙盒" and restored["diary"]["Entries"]==diary["Entries"],"restore")
        logs=list((d/"import-backups").iterdir())
        check(len(logs)==1 and snapshot(logs[0])==pending,"backup before commit")
        h=(d/"home-state.json")
        h.write_bytes(b"\xef\xbb\xbf"+h.read_bytes())
        check(c.get("/api/community/data")["hasHomeState"],"read BOM")
        main=(d/"state.json").read_bytes()
        r=c.get("/api/community/import-preview",b"\xef\xbb\xbf"+payload({"Entries":[]}))
        c.get("/api/community/import-apply",{"receipt":r["receipt"]})
        check(main==(d/"state.json").read_bytes(),"single-part import preserves other files")
        r=c.get("/api/community/import-preview",payload({"schemaVersion":7,"unrecognized":True}))
        c.get("/api/community/import-apply",{"receipt":r["receipt"]})
        check(c.get("/api/community/data")["homeReadOnly"],"future home")
        c.get("/api/community/save",{"homeState":home},409)
    # Simulate an interrupted two-part commit using synthetic originals. Repeat with opposite runtime.
    old=snapshot(d)
    for name,b in zip(NAMES,old):
        (d/(".web-before-"+name)).write_bytes(b)
    (d/".web-pending.json").write_bytes(payload({k:digest(v) for k,v in zip(NAMES,old)}))
    (d/"state.json").write_bytes(files[0])
    (d/"three-lines.json").write_bytes(files[1])
    other="node" if kind=="py" else "py"
    ended=subprocess.Popen([sys.executable,"-B","-c","pass"])
    ended.wait(timeout=8)
    (d/".web-owner").write_bytes(payload({"pid":ended.pid,"nonce":"abandoned"}))
    with service(other,app,d) as c:
        c.get("/api/community/data")
        check(old==snapshot(d) and not (d/".web-pending.json").exists(),"cross-runtime interrupted save")
        r=c.get("/api/community/import-preview",standard)
        check(r["verified"],"cross runtime manifest")
        (d/"state.json").write_bytes(b"{")
        damaged=snapshot(d)
        c.get("/api/community/data",want=400)
        c.get("/api/community/save",a,400)
        check(damaged==snapshot(d),"unreadable preserved")


if __name__=="__main__":
    with tempfile.TemporaryDirectory(prefix="forestime-web-check-") as tmp:
        root=Path(tmp).resolve()
        if root.parent!=Path(tempfile.gettempdir()).resolve() or not root.name.startswith("forestime-web-check-"): raise Exception("Unsafe scratch root")
        stage(root/"app")
        for backend in ("py","node"):
            exercise(backend,root/"app",root/backend)
    print("PASS",COUNT,"offline checks, Python + Node, synthetic only")
