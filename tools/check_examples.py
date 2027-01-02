# SPDX-License-Identifier: MPL-2.0
"""Check declarative examples without executing packages. Python 3.9+."""
from pathlib import Path
import json
import math
import re
ROOT = Path(__file__).resolve().parents[1] / "extensions"

def require(ok, label):
    if not ok:
        raise ValueError(label)

def text(s, max_units):
    return (type(s) is str and s.strip() and len(s.encode("utf-16-le")) <= 2*max_units
            and not re.search(r"[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]", s))

def number(n):
    return type(n) in (int, float) and math.isfinite(n)

def check(file, world):
    limit = 32768 if world else 4096
    require(not file.is_symlink() and file.stat().st_size <= limit, "size / link")
    d = json.loads(file.read_text("utf-8-sig"))
    require(type(d) is dict and type(d.get("version")) is int and d.get("version") in ((1,2) if world else (1,)), "version")
    if not world:
        require(set(d)==set("format version name form ornament light coat accent".split()),"fields")
        require(d["format"]=="forestime-spirit" and text(d["name"],16) and re.fullmatch(r"[\w ·-]+",d["name"]),"style")
        require(d["form"] in ("sprite","star") and d["ornament"] in ("moon","flower","sprout","none"),"shape")
        require(all(re.fullmatch(r"#[0-9a-fA-F]{6}",d[k]) for k in ("light","coat","accent")),"colour")
        return
    v2=d["version"]==2
    extra={"material","author"} if v2 else set()
    require(set(d)==set("format version name caption theme seed objects".split())|extra,"fields")
    if v2:
        require(d["material"] in ("jade","lacquer","porcelain") and text(d["author"],24)
                and re.fullmatch(r"[\w· -]+",d["author"]),"author / materials")
    cost=dict(shrine=16,moon=10,beacon=8,blossom=7,bamboo=5,lotus=5,arch=3,pine=2,lantern=2,crystal=2,stone=1)
    points=0
    require(d["format"]=="forestime-world" and text(d["name"],20) and text(d["caption"],60),"description")
    require(d["theme"] in ("mist","tide","dawn") and type(d["seed"]) is int and abs(d["seed"])<=10000000,"terrain")
    require(type(d["objects"]) is list and 1<=len(d["objects"])<=64,"objects")
    marks=large=0
    for row in d["objects"]:
        require(type(row) is list and len(row) in (4,5),"row")
        item,x,z,scale=row[:4]
        require(item in cost and (v2 or item not in ("moon","lotus","bamboo")),"asset")
        points+=cost[item]
        require(all(number(v) for v in (x,z,scale)) and .45<=scale<=1.65,"transform")
        require(math.hypot(x,z)<=26 and math.hypot(x,z-18)>=4,"location")
        if len(row)==5:
            require(text(row[4],18),"label")
            marks+=1
        large+=cost[item]>=7
    require(1<=marks<=8 and large<=12 and (not v2 or points<=160),"budget")

if __name__=="__main__":
    for folder in ("worlds","spirits"):
        for file in sorted((ROOT/folder).glob("*.json")):
            check(file,folder=="worlds")
            print("PASS",file.name)

