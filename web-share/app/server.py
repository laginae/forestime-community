#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# SPDX-License-Identifier: MPL-2.0
"""森时 Forestime · 零依赖跨平台离线本地服务器 (Python 3 标准库)"""
import datetime
import io
import json
import mimetypes
import os
import re
import shutil
import sys
import threading
import urllib.parse
import webbrowser
import zipfile
import uuid
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
ROOT_DIR = APP_DIR.parent
CUSTOM_DIR = os.environ.get("FORESTIME_COMMUNITY_DATA_DIR")
DATA_DIR = Path(os.path.abspath(CUSTOM_DIR or ROOT_DIR / "community-web-data"))
MARKER = ".forestime-community-web"
SESSION = str(uuid.uuid4())


def is_link(p):
    return p.is_symlink() or (p.exists() and getattr(p.lstat(), "st_file_attributes", 0) & 1024)


def profile():
    # 不读取相邻文件，不为已有个人档案自动加上社区标记。
    for folder in (DATA_DIR, *DATA_DIR.parents):
        if ((folder == DATA_DIR or CUSTOM_DIR) and folder.name.lower() in {"forestime", "forestimecommunity", "community-data"} or
                folder == APP_DIR or is_link(folder) or (folder / ".forestime-community-desktop").exists() or
                (folder != DATA_DIR and (folder / MARKER).exists())):
            raise ValueError()
    DATA_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
    file = DATA_DIR / MARKER
    if all(x.name in {".keep", ".DS_Store"} for x in DATA_DIR.iterdir()):
        with file.open("x", encoding="ascii") as out:
            out.write(str(uuid.uuid4()))
    if is_link(file) or not file.is_file() or file.stat().st_size != 36:
        raise ValueError()
    name = file.read_text(encoding="ascii")
    if str(uuid.UUID(name)) != name:
        raise ValueError()
    return name


def check_profile():
    m = DATA_DIR / MARKER
    if is_link(DATA_DIR) or is_link(m) or not m.is_file() or m.stat().st_size != 36 or m.read_text(encoding="ascii") != PROFILE:
        raise ValueError()
    for n in ("state.json","home-state.json","three-lines.json","import-backups","upgrade-backups","upgrade-backups/before-1.37"):
        p = DATA_DIR / n
        if is_link(p) or p.exists() and (not p.is_dir() if not n.endswith(".json") else not p.is_file() or p.stat().st_nlink > 1):
            raise ValueError()


try:
    PROFILE = profile()
    check_profile()
except (ValueError, OSError):
    sys.exit("请为社区网页版选择独立的空目录，或使用带社区网页版标记的目录。")


def clean_data(x, depth=0):
    if depth > 64:
        raise ValueError()
    if isinstance(x, dict):
        for k in list(x.keys()):
            if re.fullmatch(r"__proto__|constructor|prototype|(?:mimo|openrouter)?api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|cloudpassword|privatekey|coachpreviewunreviewed|personaluse|previewunreviewed", k, re.I):
                del x[k]
            else:
                clean_data(x[k], depth+1)
    elif isinstance(x, list):
        for value in x:
            clean_data(value, depth+1)
    return x


def transfer_state(raw):
    if not isinstance(raw, dict) or raw.get("Version") != 1 or not isinstance(raw.get("Work"), dict) or not isinstance(raw["Work"].get("Trees"), list):
        raise ValueError()
    state = sanitize_state(raw)
    state["Timer"] = None
    state["PendingBreakOffer"] = state["PendingReminder"] = False
    for k in ("TreePin", "TreeRoundSession", "TreeRoundMs"):
        state.pop(k, None)
    return state

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
}

VALID_PLACES = {
    "pavilion", "waterfall", "camp", "bamboo", "observatory", "skyisland",
    "meadow", "mirror", "grotto", "worldtree", "cliff", "skybridge",
    "hotspring", "coast", "wetland", "ruins",
    "sakurabridge", "bamboospring", "autumnridge", "deepcavern", "cloudchain",
}
GROUND_PLACES = {
    "pavilion", "waterfall", "camp", "bamboo", "observatory",
    "meadow", "mirror", "grotto", "worldtree", "cliff",
    "hotspring", "coast", "wetland", "ruins",
    "sakurabridge", "bamboospring", "autumnridge", "deepcavern",
}
VALID_HUBS = {"home", "hut", "bridge", "lake", "library"}
VALID_REGIONS = {
    "valley", "sakura", "bamboo", "autumn", "hotspring",
    "coast", "wetland", "clouds", "underground", "ruins",
}
VALID_KEEPSAKES = {
    "spring_petal", "spring_dew", "spring_sprout",
    "summer_firefly", "summer_feather", "summer_clover",
    "autumn_maple", "autumn_ginkgo", "autumn_acorn",
    "winter_pinecone", "winter_crystal", "winter_amber",
}
DAY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
INT_SIGNED_RE = re.compile(r"^[+-]?\d+$")
INT_UNSIGNED_RE = re.compile(r"^\d+$")


def parse_int_strict(raw, allow_sign: bool):
    if not isinstance(raw, str):
        return None
    if not (INT_SIGNED_RE if allow_sign else INT_UNSIGNED_RE).match(raw):
        return None
    n = int(raw, 10)
    if n < -2147483648 or n > 2147483647:
        return None
    return 0 if n == 0 else n


def is_valid_day_key(day: str) -> bool:
    if not isinstance(day, str) or not DAY_RE.match(day):
        return False
    try:
        datetime.date.fromisoformat(day)
        return True
    except ValueError:
        return False


def normalize_anchor(anchor: str, sky: int):
    if not isinstance(anchor, str) or not anchor or len(anchor) > 48:
        return None
    ap = anchor.split(":")
    kind = ap[0]
    if kind == "d":
        if sky != 0:
            return None
        if len(ap) == 2:
            return ("d", f"d:{ap[1]}") if is_valid_day_key(ap[1]) else None
        if len(ap) == 4 and is_valid_day_key(ap[1]):
            ds10 = parse_int_strict(ap[2], True)
            dx10 = parse_int_strict(ap[3], True)
            if ds10 is not None and -400 <= ds10 <= 400 and dx10 is not None and -550 <= dx10 <= 550:
                return ("d", f"d:{ap[1]}:{ds10}:{dx10}")
        return None
    if kind == "p":
        if len(ap) == 2 and sky == 0 and (ap[1] in GROUND_PLACES or ap[1] in VALID_HUBS):
            return ("p", f"p:{ap[1]}")
        if len(ap) == 4 and sky == 0 and (ap[1] in GROUND_PLACES or ap[1] in VALID_HUBS):
            dx10 = parse_int_strict(ap[2], True)
            dz10 = parse_int_strict(ap[3], True)
            if dx10 is not None and -250 <= dx10 <= 250 and dz10 is not None and -250 <= dz10 <= 250:
                return ("p", f"p:{ap[1]}:{dx10}:{dz10}")
        return None
    if kind == "s":
        if not (((ap[1] in ("skyisland", "cloudchain")) and sky == 1) or (ap[1] == "skybridge" and sky == 2)):
            return None
        if len(ap) == 2:
            return ("s", f"s:{ap[1]}")
        if len(ap) == 4:
            dx10 = parse_int_strict(ap[2], True)
            dz10 = parse_int_strict(ap[3], True)
            if dx10 is not None and -120 <= dx10 <= 120 and dz10 is not None and -120 <= dz10 <= 120:
                return ("s", f"s:{ap[1]}:{dx10}:{dz10}")
        return None
    if kind == "w":
        if sky == 0 and len(ap) == 2 and ap[1] in VALID_REGIONS:
            return ("w", f"w:{ap[1]}")
        return None
    return None


def sanitize_waypoint(w):
    if not isinstance(w, str) or not w or len(w) > 96:
        return None
    parts = w.split(",")
    if len(parts) not in (4, 5):
        return None
    sl = parse_int_strict(parts[0], False)
    x10 = parse_int_strict(parts[1], True)
    z10 = parse_int_strict(parts[2], True)
    sky = parse_int_strict(parts[3], False)
    if sl is None or not (0 <= sl <= 2) or sky is None or not (0 <= sky <= 2):
        return None
    if len(parts) == 4:
        if x10 is None or not (-550 <= x10 <= 550) or z10 is None or not (-300000 <= z10 <= 100):
            return None
        return (sl, f"{sl},{x10},{z10},{sky}")
    anc = normalize_anchor(parts[4], sky)
    if anc is None:
        return None
    is_open = anc[0] in ("p", "s", "w")
    min_x10, max_x10 = (-2200, 2200) if is_open else (-550, 550)
    min_z10 = -2000000 if anc[0] == "d" else -300000
    max_z10 = 1600 if is_open else 100
    if x10 is None or not (min_x10 <= x10 <= max_x10) or z10 is None or not (min_z10 <= z10 <= max_z10):
        return None
    norm = f"{sl},{x10},{z10},{sky},{anc[1]}"
    return (sl, norm) if len(norm) <= 96 else None


def sanitize_favorite_spot(raw):
    if not isinstance(raw, str) or not raw or len(raw) > 96:
        return None
    if raw.startswith("v2|"):
        p = raw.split("|")
        kind = p[1] if len(p) > 1 else ""
        if kind == "d" and len(p) == 9 and is_valid_day_key(p[2]):
            ds10 = parse_int_strict(p[3], True)
            dx10 = parse_int_strict(p[4], True)
            y10 = parse_int_strict(p[5], True)
            yaw100 = parse_int_strict(p[6], True)
            pitch100 = parse_int_strict(p[7], True)
            layer = parse_int_strict(p[8], False)
            if (ds10 is not None and -400 <= ds10 <= 400 and dx10 is not None and -550 <= dx10 <= 550 and
                    y10 is not None and -50 <= y10 <= 600 and yaw100 is not None and -629 <= yaw100 <= 629 and
                    pitch100 is not None and -155 <= pitch100 <= 155 and layer == 0):
                return f"v2|d|{p[2]}|{ds10}|{dx10}|{y10}|{yaw100}|{pitch100}|0"
            return None
        if kind == "p" and len(p) == 9 and (p[2] in GROUND_PLACES or p[2] in VALID_HUBS):
            dx10 = parse_int_strict(p[3], True)
            dz10 = parse_int_strict(p[4], True)
            y10 = parse_int_strict(p[5], True)
            yaw100 = parse_int_strict(p[6], True)
            pitch100 = parse_int_strict(p[7], True)
            layer = parse_int_strict(p[8], False)
            if (dx10 is not None and -250 <= dx10 <= 250 and dz10 is not None and -250 <= dz10 <= 250 and
                    y10 is not None and -50 <= y10 <= 900 and yaw100 is not None and -629 <= yaw100 <= 629 and
                    pitch100 is not None and -155 <= pitch100 <= 155 and layer == 0):
                return f"v2|p|{p[2]}|{dx10}|{dz10}|{y10}|{yaw100}|{pitch100}|0"
            return None
        if kind == "s" and len(p) == 9:
            dx10 = parse_int_strict(p[3], True)
            dz10 = parse_int_strict(p[4], True)
            y10 = parse_int_strict(p[5], True)
            yaw100 = parse_int_strict(p[6], True)
            pitch100 = parse_int_strict(p[7], True)
            layer = parse_int_strict(p[8], False)
            if ((((p[2] in ("skyisland", "cloudchain")) and layer == 1) or (p[2] == "skybridge" and layer == 2)) and
                    dx10 is not None and -120 <= dx10 <= 120 and dz10 is not None and -120 <= dz10 <= 120 and
                    y10 is not None and -50 <= y10 <= 900 and yaw100 is not None and -629 <= yaw100 <= 629 and
                    pitch100 is not None and -155 <= pitch100 <= 155):
                return f"v2|s|{p[2]}|{dx10}|{dz10}|{y10}|{yaw100}|{pitch100}|{layer}"
            return None
        if kind == "g" and len(p) == 8:
            x10 = parse_int_strict(p[2], True)
            y10 = parse_int_strict(p[3], True)
            z10 = parse_int_strict(p[4], True)
            yaw100 = parse_int_strict(p[5], True)
            pitch100 = parse_int_strict(p[6], True)
            layer = parse_int_strict(p[7], False)
            if (x10 is not None and -2200 <= x10 <= 2200 and y10 is not None and -50 <= y10 <= 900 and
                    z10 is not None and -300000 <= z10 <= 1600 and yaw100 is not None and -629 <= yaw100 <= 629 and
                    pitch100 is not None and -155 <= pitch100 <= 155 and layer is not None and 0 <= layer <= 2):
                return f"v2|g|{x10}|{y10}|{z10}|{yaw100}|{pitch100}|{layer}"
            return None
        if kind == "w" and len(p) == 9 and p[2] in VALID_REGIONS:
            x10 = parse_int_strict(p[3], True)
            y10 = parse_int_strict(p[4], True)
            z10 = parse_int_strict(p[5], True)
            yaw100 = parse_int_strict(p[6], True)
            pitch100 = parse_int_strict(p[7], True)
            layer = parse_int_strict(p[8], False)
            if (x10 is not None and -2200 <= x10 <= 2200 and y10 is not None and -50 <= y10 <= 900 and
                    z10 is not None and -300000 <= z10 <= 1600 and yaw100 is not None and -629 <= yaw100 <= 629 and
                    pitch100 is not None and -155 <= pitch100 <= 155 and layer is not None and 0 <= layer <= 2):
                res = f"v2|w|{p[2]}|{x10}|{y10}|{z10}|{yaw100}|{pitch100}|{layer}"
                return res if len(res) <= 96 else None
            return None
        return None
    if len(raw) > 56:
        return None
    p = raw.split(",")
    if len(p) != 6:
        return None
    x10 = parse_int_strict(p[0], True)
    y10 = parse_int_strict(p[1], True)
    z10 = parse_int_strict(p[2], True)
    yaw100 = parse_int_strict(p[3], True)
    pitch100 = parse_int_strict(p[4], True)
    layer = parse_int_strict(p[5], False)
    if (x10 is not None and -550 <= x10 <= 550 and y10 is not None and -50 <= y10 <= 600 and
            z10 is not None and -300000 <= z10 <= 100 and yaw100 is not None and -629 <= yaw100 <= 629 and
            pitch100 is not None and -155 <= pitch100 <= 155 and layer is not None and 0 <= layer <= 2):
        return f"{x10},{y10},{z10},{yaw100},{pitch100},{layer}"
    return None


def default_state():
    today = datetime.date.today().isoformat()
    return {
        "AlarmHour": 9, "AlarmMinute": 0, "AlwaysOnTop": False, "AutoBreak": True, "AutoBreakMinutes": 5,
        "BestStoneSkips": 0, "BreakDelayMaxCount": 3, "DisableLongBreak": False,
        "LongBreakInterval": 2, "LongBreakMinutes": 15, "LongBreakMinFocusMinutes": 15,
        "Cloud": {
            "DailyAt": "21:00", "Devices": [], "Email": "", "Enabled": False, "Failures": 0,
            "Generation": "initial", "HasBackup": False, "HasJoined": False, "Hours": 1,
            "LastMessage": "", "LastSuccess": 0, "Replica": {"Applied": [], "ReadBlobs": [], "Rows": [], "Sequence": 0},
            "RetryAt": 0, "Schedule": "hours",
        },
        "Digests": {
            "Automatic": False, "MonthSince": today, "Monthly": False, "NumbersOnly": False,
            "Reports": [], "Since": today, "Time": "21:00", "WeekSince": today, "Weekly": False,
        },
        "DraftDurationMs": 1500000, "DraftTask": "站起来走一走，喝口水。",
        "GroveSeason": 0, "GroveLight": 0, "Hair": 0, "Skin": 0, "Outfit": 0, "ThemeIndex": 0,
        "History": [], "Ideas": {"Draft": "", "Entries": []}, "Laps": [],
        "MiniWidgetLeft": 0, "MiniWidgetNatural": False, "MiniWidgetOpacity": 0.8,
        "MiniWidgetPositioned": False, "MiniWidgetScale": 1, "MiniWidgetTextFollow": False,
        "MiniWidgetTop": 0, "MiniWidgetVisible": False,
        "Mottos": {
            "Groups": [{"FirstLine": 0, "Lines": ["按照自己的节奏来。", "心静则明，不急不躁。", "每一次专注，都在心底种下一棵树。"], "Name": "默认分组"}],
            "Order": 0, "Seconds": 8, "SelectedGroup": 0,
        },
        "Notebook": {"DraftPlan": "", "Enabled": True, "Entries": [], "HideFinish": False, "HidePlan": False},
        "PendingBreakOffer": False, "PendingReminder": False, "ReduceMotion": False, "ReminderDefaultUpdated": True,
        "Reminders": {"Cursors": [], "Occurrences": [], "Owners": [], "Requests": [], "Rules": []},
        "SoundEnabled": True, "SoundPreset": 0, "SoundMixes": None, "Timer": None, "Version": 1,
        "WalkFirstPerson": False, "WalkKeepsakes": [], "WalkPlaces": [], "WalkWaypoints": [], "FavoriteWalkSpot": None,
        "WalkQuality": 0, "WalkSound": False, "WalkVolume": 33, "WingTrailStyle": 0, "GoldenTrail": False,
        "Work": {"Category": 0, "Days": [], "RestDays": [], "SpeciesForCategory": [0, 1, 2, 3], "Trees": []},
        "WorkflowVersion": 1,
    }


def default_diary():
    return {"Entries": [], "Prompts": []}


HOME_THEMES = {"morning-oak", "rainy-study", "bamboo-zen"}
HOME_RECOMMENDED = {
    "morning-oak": {
        "deskLeft": "lamp-warm", "deskRight": "bookend-oak",
        "windowSill": "plant-fern", "wallFrame": "board-blank",
        "rug": "rug-linen", "curtain": "curtain-linen",
    },
    "rainy-study": {
        "deskLeft": "lamp-warm", "deskRight": "bookend-oak",
        "windowSill": "tray-moss", "wallFrame": "frame-shanshui",
        "rug": "rug-indigo", "curtain": "curtain-linen",
    },
    "bamboo-zen": {
        "deskLeft": "vase-celadon", "deskRight": "brushpot-bamboo",
        "windowSill": "plant-fern", "wallFrame": "frame-shanshui",
        "rug": "rug-linen", "curtain": "blind-bamboo",
    },
}
HOME_LOCAL_ONLY_KEYS = (
    "homeLayout", "HomeLayout", "projectMilestones", "ProjectMilestones",
    "companionPrefs", "CompanionPrefs", "natureNotes", "NatureNotes",
    "readingState", "ReadingState", "leisurePrefs", "LeisurePrefs",
)
COMPANION_APPEARANCES = {"classic-tabby", "ginger-cream", "winter-scarf"}
COMPANION_MODES = {"roam", "follow", "bed"}
COMPANION_WILDLIFE_MODES = {"full", "reduced", "ambient-only", "off"}
OBSERVATION_SPECIES = {"orange-cat", "deer", "chickadee", "squirrel", "crane", "koi", "fox", "firefly"}
OBSERVATION_REGIONS = {
    "cabin", "porch", "valley", "sakura", "bamboo", "autumn",
    "hotspring", "coast", "wetland", "clouds", "underground", "ruins", "library", "grove",
}
OBSERVATION_WEATHERS = {"clear", "mist", "rain", "snow", "after-rain"}
OBSERVATION_TIMES = {"dawn", "day", "dusk", "night"}
SAFE_OPAQUE_KEY_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


def clean_text_no_ctrl(raw, max_len: int) -> str:
    if not isinstance(raw, str):
        return ""
    trimmed = raw.strip()
    chars = [ch for ch in trimmed if ord(ch) >= 0x20 and ord(ch) != 0x7F]
    return "".join(chars[:max_len])


def default_companion_prefs():
    return {
        "schemaVersion": 1,
        "enabled": True,
        "speciesKey": "orange-cat",
        "nickname": "小橘",
        "appearance": "classic-tabby",
        "mode": "roam",
        "quietMode": False,
        "wildlifeMode": "full",
        "soundEnabled": True,
        "revision": 0,
        "updatedUtcTicks": 0,
        "natureNotes": [],
    }


def sanitize_companion_prefs(raw):
    if not isinstance(raw, dict):
        return default_companion_prefs()
    out = dict(raw)
    sv = out.get("schemaVersion")
    out["schemaVersion"] = int(sv) if isinstance(sv, int) and not isinstance(sv, bool) and sv >= 1 else 1
    out["enabled"] = out["enabled"] if isinstance(out.get("enabled"), bool) else True
    sp = out.get("speciesKey")
    out["speciesKey"] = sp if isinstance(sp, str) and SAFE_OPAQUE_KEY_RE.match(sp) else "orange-cat"
    out["nickname"] = clean_text_no_ctrl(out.get("nickname"), 24) if isinstance(out.get("nickname"), str) else "小橘"
    raw_app = out.get("appearance") if isinstance(out.get("appearance"), str) else out.get("appearanceKey")
    out["appearance"] = raw_app if raw_app in COMPANION_APPEARANCES else "classic-tabby"
    out["mode"] = out.get("mode") if out.get("mode") in COMPANION_MODES else "roam"
    out["quietMode"] = out["quietMode"] if isinstance(out.get("quietMode"), bool) else False
    out["wildlifeMode"] = out.get("wildlifeMode") if out.get("wildlifeMode") in COMPANION_WILDLIFE_MODES else "full"
    out["soundEnabled"] = out["soundEnabled"] if isinstance(out.get("soundEnabled"), bool) else True
    rev = out.get("revision")
    out["revision"] = int(rev) if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0
    ticks = out.get("updatedUtcTicks")
    out["updatedUtcTicks"] = int(ticks) if isinstance(ticks, (int, float)) and not isinstance(ticks, bool) and ticks >= 0 else 0
    seen = set()
    clean_notes = []
    raw_notes = out.get("natureNotes") if isinstance(out.get("natureNotes"), list) else []
    for item in raw_notes:
        if len(clean_notes) >= 4096:
            break
        if not isinstance(item, dict):
            continue
        dk = item.get("dateKey")
        sk = item.get("speciesKey")
        if not (isinstance(dk, str) and is_valid_day_key(dk) and isinstance(sk, str) and sk in OBSERVATION_SPECIES):
            continue
        dedupe = f"{dk}|{sk}"
        if dedupe in seen:
            continue
        seen.add(dedupe)
        clean_notes.append({
            "dateKey": dk,
            "speciesKey": sk,
            "regionKey": item.get("regionKey") if item.get("regionKey") in OBSERVATION_REGIONS else "valley",
            "weather": item.get("weather") if item.get("weather") in OBSERVATION_WEATHERS else "clear",
            "timeOfDay": item.get("timeOfDay") if item.get("timeOfDay") in OBSERVATION_TIMES else "day",
            "note": clean_text_no_ctrl(item.get("note") if isinstance(item.get("note"), str) else "", 60),
        })
    out["natureNotes"] = clean_notes
    return out


def default_reading_state():
    return {
        "schemaVersion": 1,
        "revision": 0,
        "updatedUtcTicks": 0,
        "prefs": {
            "shanshuiStyleEnabled": True,
            "dailyCap": 5,
            "dailyLimitEnabled": True,
            "intervalsDays": [1, 3, 7, 14],
            "miniCursorCardKey": "",
            "academyCursorCardKey": "",
            "pavilionCursorCardKey": "",
            "activeGroupKey": "builtin.sutra.prajna",
        },
        "groups": [],
        "cards": [],
        "reviews": {},
        "undoStack": [],
    }


def sanitize_reading_state(raw):
    if not isinstance(raw, dict):
        return default_reading_state()
    base = default_reading_state()
    out = dict(raw)
    sv = out.get("schemaVersion")
    out["schemaVersion"] = int(sv) if isinstance(sv, int) and not isinstance(sv, bool) and sv >= 1 else 1
    rev = out.get("revision")
    out["revision"] = int(rev) if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0
    ticks = out.get("updatedUtcTicks")
    out["updatedUtcTicks"] = int(ticks) if isinstance(ticks, (int, float)) and not isinstance(ticks, bool) and ticks >= 0 else 0
    raw_prefs = dict(out["prefs"]) if isinstance(out.get("prefs"), dict) else dict(base["prefs"])
    raw_prefs["shanshuiStyleEnabled"] = raw_prefs["shanshuiStyleEnabled"] if isinstance(raw_prefs.get("shanshuiStyleEnabled"), bool) else True
    cap = raw_prefs.get("dailyCap")
    raw_prefs["dailyCap"] = int(cap) if isinstance(cap, int) and not isinstance(cap, bool) and 1 <= cap <= 50 else 5
    raw_prefs["dailyLimitEnabled"] = raw_prefs["dailyLimitEnabled"] if isinstance(raw_prefs.get("dailyLimitEnabled"), bool) else True
    raw_iv = raw_prefs.get("intervalsDays")
    if isinstance(raw_iv, list):
        clean_iv = [int(x) for x in raw_iv if isinstance(x, int) and not isinstance(x, bool) and 1 <= x <= 365]
    else:
        clean_iv = []
    raw_prefs["intervalsDays"] = clean_iv if clean_iv else [1, 3, 7, 14]
    for ck in ("miniCursorCardKey", "academyCursorCardKey", "pavilionCursorCardKey"):
        val = raw_prefs.get(ck)
        raw_prefs[ck] = val if isinstance(val, str) and SAFE_OPAQUE_KEY_RE.match(val) else ""
    ag = raw_prefs.get("activeGroupKey")
    raw_prefs["activeGroupKey"] = ag if isinstance(ag, str) and SAFE_OPAQUE_KEY_RE.match(ag) else "builtin.sutra.prajna"
    out["prefs"] = raw_prefs
    raw_groups = out.get("groups") if isinstance(out.get("groups"), list) else []
    out["groups"] = [g for g in raw_groups if isinstance(g, dict) and isinstance(g.get("groupKey"), str) and SAFE_OPAQUE_KEY_RE.match(g["groupKey"])]
    raw_cards = out.get("cards") if isinstance(out.get("cards"), list) else []
    out["cards"] = [c for c in raw_cards if isinstance(c, dict) and isinstance(c.get("cardKey"), str) and SAFE_OPAQUE_KEY_RE.match(c["cardKey"])]
    out["reviews"] = out["reviews"] if isinstance(out.get("reviews"), dict) else {}
    raw_undo = out.get("undoStack") if isinstance(out.get("undoStack"), list) else []
    out["undoStack"] = raw_undo[-1:]
    return out


LEISURE_KINDS = {"boat", "fish", "bike"}
LEISURE_SAFE_SPOTS = {"cabin-porch", "cove-dock", "angling-pier", "bike-stand"}
LEISURE_BOAT_ROUTES = {"shore-loop", "free"}
LEISURE_BIKE_ROUTES = {"cabin-bamboo-lake", "free"}
LEISURE_ANGLING_MODES = {"watch", "cast"}
LEISURE_SEASONS = {"spring", "summer", "autumn", "winter"}
LEISURE_REGIONS = {
    "cabin", "porch", "valley", "sakura", "bamboo", "autumn", "hotspring",
    "coast", "wetland", "clouds", "underground", "ruins", "library", "grove",
    "cove", "lake", "shore", "academy",
}
LEISURE_ENTRY_KEYS = {
    "boat": {"boat.cove-launch", "boat.reed-loop", "boat.mirror-glide", "boat.dusk-lantern", "boat.rain-ripples", "boat.winter-shore"},
    "fish": {"fish.koi-kohaku", "fish.koi-yamabuki", "fish.koi-sanke", "fish.koi-shusui", "fish.shore-watch", "fish.gentle-release", "fish.winter-ice-view"},
    "bike": {"bike.cabin-start", "bike.bamboo-breeze", "bike.lake-shore", "bike.loop-complete", "bike.auto-cruise", "bike.safe-dismount"},
}


def default_leisure_prefs():
    return {
        "schemaVersion": 1,
        "enabled": True,
        "reducedMotion": False,
        "autoCruiseDefault": False,
        "preferredBoatRoute": "shore-loop",
        "preferredBikeRoute": "cabin-bamboo-lake",
        "anglingMode": "watch",
        "soundEnabled": True,
        "lastSafeSpot": "cabin-porch",
        "fieldGuide": [],
        "revision": 0,
        "updatedUtcTicks": 0,
    }


def sanitize_leisure_prefs(raw):
    if not isinstance(raw, dict):
        return default_leisure_prefs()
    out = dict(raw)
    sv = out.get("schemaVersion")
    out["schemaVersion"] = int(sv) if isinstance(sv, int) and not isinstance(sv, bool) and sv >= 1 else 1
    out["enabled"] = out["enabled"] if isinstance(out.get("enabled"), bool) else True
    out["reducedMotion"] = out["reducedMotion"] if isinstance(out.get("reducedMotion"), bool) else False
    out["autoCruiseDefault"] = out["autoCruiseDefault"] if isinstance(out.get("autoCruiseDefault"), bool) else False
    legacy_route = out.get("preferredRouteKey") if isinstance(out.get("preferredRouteKey"), str) else ""
    out["preferredBoatRoute"] = out.get("preferredBoatRoute") if out.get("preferredBoatRoute") in LEISURE_BOAT_ROUTES else (
        legacy_route if legacy_route in LEISURE_BOAT_ROUTES else "shore-loop"
    )
    out["preferredBikeRoute"] = out.get("preferredBikeRoute") if out.get("preferredBikeRoute") in LEISURE_BIKE_ROUTES else (
        legacy_route if legacy_route in LEISURE_BIKE_ROUTES else "cabin-bamboo-lake"
    )
    out["anglingMode"] = out.get("anglingMode") if out.get("anglingMode") in LEISURE_ANGLING_MODES else "watch"
    out["soundEnabled"] = out["soundEnabled"] if isinstance(out.get("soundEnabled"), bool) else True
    out["lastSafeSpot"] = out.get("lastSafeSpot") if out.get("lastSafeSpot") in LEISURE_SAFE_SPOTS else "cabin-porch"
    rev = out.get("revision")
    out["revision"] = int(rev) if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0
    ticks = out.get("updatedUtcTicks")
    out["updatedUtcTicks"] = int(ticks) if isinstance(ticks, (int, float)) and not isinstance(ticks, bool) and ticks >= 0 else 0
    seen = set()
    clean_guide = []
    raw_guide = out.get("fieldGuide") if isinstance(out.get("fieldGuide"), list) else []
    for item in raw_guide:
        if len(clean_guide) >= 256:
            break
        if not isinstance(item, dict):
            continue
        kind = item.get("kind")
        ek = item.get("entryKey")
        dk = item.get("dateKey")
        if not (isinstance(kind, str) and kind in LEISURE_KINDS and isinstance(ek, str) and ek in LEISURE_ENTRY_KEYS[kind] and isinstance(dk, str) and is_valid_day_key(dk)):
            continue
        if ek in seen:
            continue
        seen.add(ek)
        clean_guide.append({
            "entryKey": ek,
            "kind": kind,
            "dateKey": dk,
            "regionKey": item.get("regionKey") if item.get("regionKey") in LEISURE_REGIONS else "valley",
            "season": item.get("season") if item.get("season") in LEISURE_SEASONS else "spring",
        })
    out["fieldGuide"] = clean_guide
    return out


def default_home_state():
    return {
        "schemaVersion": 1,
        "revision": 0,
        "updatedUtcTicks": 0,
        "homeLayout": {
            "schemaVersion": 1,
            "roomKey": "cabin-study",
            "themeKey": "morning-oak",
            "slots": dict(HOME_RECOMMENDED["morning-oak"]),
            "revision": 0,
            "updatedUtcTicks": 0,
        },
        "projectMilestones": {
            "schemaVersion": 1,
            "revision": 0,
            "items": [],
        },
        "companionPrefs": default_companion_prefs(),
    }


def is_home_read_only(raw) -> bool:
    if not isinstance(raw, dict):
        return False
    sv = raw.get("schemaVersion")
    if isinstance(sv, (int, float)) and not isinstance(sv, bool) and sv > 1:
        return True
    for key in ("homeLayout", "projectMilestones", "companionPrefs", "readingState", "leisurePrefs"):
        sub = raw.get(key)
        if isinstance(sub, dict):
            sub_sv = sub.get("schemaVersion")
            if isinstance(sub_sv, (int, float)) and not isinstance(sub_sv, bool) and sub_sv > 1:
                return True
    return False


def sanitize_home_state(raw):
    if not isinstance(raw, dict):
        return default_home_state()
    if is_home_read_only(raw):
        return raw
    base = default_home_state()
    out = dict(raw)
    sv = out.get("schemaVersion")
    out["schemaVersion"] = int(sv) if isinstance(sv, int) and not isinstance(sv, bool) and sv >= 1 else 1
    rev = out.get("revision")
    out["revision"] = int(rev) if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0
    ticks = out.get("updatedUtcTicks")
    out["updatedUtcTicks"] = int(ticks) if isinstance(ticks, (int, float)) and not isinstance(ticks, bool) and ticks >= 0 else 0

    hl_raw = out.get("homeLayout")
    hl = dict(hl_raw) if isinstance(hl_raw, dict) else dict(base["homeLayout"])
    hl_sv = hl.get("schemaVersion")
    hl["schemaVersion"] = int(hl_sv) if isinstance(hl_sv, int) and not isinstance(hl_sv, bool) and hl_sv >= 1 else 1
    hl["roomKey"] = "cabin-study"
    hl["themeKey"] = hl.get("themeKey") if hl.get("themeKey") in HOME_THEMES else "morning-oak"
    hl_rev = hl.get("revision")
    hl["revision"] = int(hl_rev) if isinstance(hl_rev, int) and not isinstance(hl_rev, bool) and hl_rev >= 0 else 0
    hl_ticks = hl.get("updatedUtcTicks")
    hl["updatedUtcTicks"] = int(hl_ticks) if isinstance(hl_ticks, (int, float)) and not isinstance(hl_ticks, bool) and hl_ticks >= 0 else 0
    rec = HOME_RECOMMENDED.get(hl["themeKey"], HOME_RECOMMENDED["morning-oak"])
    raw_slots = hl.get("slots") if isinstance(hl.get("slots"), dict) else {}
    slots = dict(raw_slots)
    for k, def_val in rec.items():
        if not isinstance(slots.get(k), str) or not slots.get(k):
            slots[k] = def_val
    hl["slots"] = slots
    out["homeLayout"] = hl

    pm_raw = out.get("projectMilestones")
    pm = dict(pm_raw) if isinstance(pm_raw, dict) else dict(base["projectMilestones"])
    pm_sv = pm.get("schemaVersion")
    pm["schemaVersion"] = int(pm_sv) if isinstance(pm_sv, int) and not isinstance(pm_sv, bool) and pm_sv >= 1 else 1
    pm_rev = pm.get("revision")
    pm["revision"] = int(pm_rev) if isinstance(pm_rev, int) and not isinstance(pm_rev, bool) and pm_rev >= 0 else 0
    raw_items = pm.get("items") if isinstance(pm.get("items"), list) else []
    pm["items"] = [
        m for m in raw_items
        if isinstance(m, dict)
        and isinstance(m.get("id"), str) and m.get("id")
        and isinstance(m.get("dateKey"), str) and is_valid_day_key(m["dateKey"])
        and isinstance(m.get("title"), str) and m["title"].strip()
    ]
    out["projectMilestones"] = pm
    if out.get("companionPrefs") is not None:
        out["companionPrefs"] = sanitize_companion_prefs(out["companionPrefs"])
    if out.get("readingState") is not None:
        out["readingState"] = sanitize_reading_state(out["readingState"])
    if out.get("leisurePrefs") is not None:
        out["leisurePrefs"] = sanitize_leisure_prefs(out["leisurePrefs"])
    return out


DOTNET_DATE_RE = re.compile(r"^/Date\(-?\d+(?:[+-]\d{4})?\)/$")


def normalize_dotnet_dto(val):
    if isinstance(val, dict) and isinstance(val.get("DateTime"), str) and DOTNET_DATE_RE.match(val["DateTime"]):
        off = val.get("OffsetMinutes", 0)
        return {"DateTime": val["DateTime"], "OffsetMinutes": int(off) if isinstance(off, (int, float)) else 0}
    if isinstance(val, str):
        try:
            iso = val[:-1] + "+00:00" if val.endswith("Z") else val
            dt = datetime.datetime.fromisoformat(iso)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=datetime.timezone.utc)
            ms = int(dt.timestamp() * 1000)
            return {"DateTime": f"/Date({ms})/", "OffsetMinutes": 0}
        except ValueError:
            pass
    ms = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)
    return {"DateTime": f"/Date({ms})/", "OffsetMinutes": 0}


def sanitize_state(raw):
    base = default_state()
    s = dict(base)
    if isinstance(raw, dict):
        s.update(raw)
    if not isinstance(s.get("Work"), dict):
        s["Work"] = base["Work"]
    for k in ("Trees", "Days", "RestDays"):
        if not isinstance(s["Work"].get(k), list):
            s["Work"][k] = []
    if not isinstance(s["Work"].get("SpeciesForCategory"), list) or len(s["Work"]["SpeciesForCategory"]) != 4:
        s["Work"]["SpeciesForCategory"] = [0, 1, 2, 3]
    if not isinstance(s.get("Notebook"), dict):
        s["Notebook"] = base["Notebook"]
    if not isinstance(s["Notebook"].get("Entries"), list):
        s["Notebook"]["Entries"] = []
    norm_notes = []
    for e in s["Notebook"]["Entries"]:
        if isinstance(e, dict):
            item = dict(e)
            item["Started"] = normalize_dotnet_dto(item.get("Started"))
            if item.get("Ended") is not None:
                item["Ended"] = normalize_dotnet_dto(item.get("Ended"))
            norm_notes.append(item)
    s["Notebook"]["Entries"] = norm_notes
    if not isinstance(s.get("Ideas"), dict):
        s["Ideas"] = base["Ideas"]
    if not isinstance(s["Ideas"].get("Entries"), list):
        s["Ideas"]["Entries"] = []
    norm_ideas = []
    for e in s["Ideas"]["Entries"]:
        if isinstance(e, dict):
            item = dict(e)
            item["Created"] = normalize_dotnet_dto(item.get("Created"))
            if item.get("Handled") is not None:
                item["Handled"] = normalize_dotnet_dto(item.get("Handled"))
            if item.get("Edited") is not None:
                item["Edited"] = normalize_dotnet_dto(item.get("Edited"))
            norm_ideas.append(item)
    s["Ideas"]["Entries"] = norm_ideas
    if not isinstance(s.get("Digests"), dict):
        s["Digests"] = base["Digests"]
    if not isinstance(s["Digests"].get("Reports"), list):
        s["Digests"]["Reports"] = []

    raw_places = s.get("WalkPlaces") if isinstance(s.get("WalkPlaces"), list) else []
    s["WalkPlaces"] = list(dict.fromkeys(x for x in raw_places if isinstance(x, str) and x in VALID_PLACES))
    raw_ks = s.get("WalkKeepsakes") if isinstance(s.get("WalkKeepsakes"), list) else []
    s["WalkKeepsakes"] = list(dict.fromkeys(x for x in raw_ks if isinstance(x, str) and x in VALID_KEEPSAKES))

    by_slot = [None, None, None]
    for w in (s.get("WalkWaypoints") if isinstance(s.get("WalkWaypoints"), list) else []):
        parsed = sanitize_waypoint(w)
        if parsed is not None:
            by_slot[parsed[0]] = parsed[1]
    s["WalkWaypoints"] = [w for w in by_slot if w is not None]
    s["FavoriteWalkSpot"] = sanitize_favorite_spot(s.get("FavoriteWalkSpot"))
    wq = s.get("WalkQuality")
    s["WalkQuality"] = wq if isinstance(wq, int) and not isinstance(wq, bool) and 0 <= wq <= 3 else 0
    s.pop("TravelerStyle", None)
    s.pop("WalkFlightMode", None)
    s["Cloud"] = default_state()["Cloud"]
    s["ShareDiary"] = s["DiaryForAi"] = False
    for k in ("Automatic", "Weekly", "Monthly"):
        s["Digests"][k] = False
    rules = s["Reminders"].get("Rules") if isinstance(s.get("Reminders"), dict) else []
    s["Reminders"] = default_state()["Reminders"]
    if isinstance(rules, list):
        s["Reminders"]["Rules"] = rules
        for rule in rules:
            if isinstance(rule,dict) and isinstance(rule.get("Value"),dict):
                rule["Value"]["Enabled"] = False
    return clean_data(s)


def sanitize_diary(raw):
    out = default_diary()
    if not isinstance(raw, dict):
        return out
    entries = raw.get("Entries")
    if isinstance(entries, list):
        out["Entries"] = [
            e for e in entries
            if isinstance(e, dict) and isinstance(e.get("Key"), str) and DAY_RE.match(e["Key"]) and isinstance(e.get("Value"), dict)
        ]
    elif isinstance(entries, dict):
        out["Entries"] = [
            {"Key": k, "Value": v} for k, v in entries.items()
            if isinstance(k, str) and DAY_RE.match(k) and isinstance(v, dict)
        ]
    if isinstance(raw.get("Prompts"), list):
        out["Prompts"] = raw["Prompts"]
    return clean_data(out)


def summarize(state, diary, home_state=None):
    trees = len(state.get("Work", {}).get("Trees", []))
    tasks = len(state.get("Notebook", {}).get("Entries", []))
    diary_days = sum(
        1 for e in diary.get("Entries", [])
        if isinstance(e, dict) and isinstance(e.get("Value"), dict) and any(
            str(e["Value"].get(f) or "").strip() for f in ("Best", "Improve", "Priority")
        )
    )
    places = len(state.get("WalkPlaces") or [])
    keepsakes = len(state.get("WalkKeepsakes") or [])
    waypoints = len(state.get("WalkWaypoints") or [])
    pb = state.get("ProjectBook") if isinstance(state.get("ProjectBook"), dict) else None
    projects = len(pb.get("Projects") or []) if pb and isinstance(pb.get("Projects"), list) else 0
    s2p = pb.get("SessionToProject") if pb else None
    l2p = pb.get("LegacyTaskToProject") if pb else None
    sess_count = len(s2p) if isinstance(s2p, (list, dict)) else 0
    leg_count = len(l2p) if isinstance(l2p, (list, dict)) else 0
    project_assignments = sess_count + leg_count
    schema_val = pb.get("Schema", 0) if pb else 0
    includes_projects = bool(pb and (projects > 0 or project_assignments > 0 or (isinstance(schema_val, int) and schema_val > 1)))
    pm = home_state.get("projectMilestones") if isinstance(home_state, dict) and isinstance(home_state.get("projectMilestones"), dict) else None
    milestones = len(pm.get("items") or []) if pm and isinstance(pm.get("items"), list) else 0
    cp = home_state.get("companionPrefs") if isinstance(home_state, dict) and isinstance(home_state.get("companionPrefs"), dict) else None
    nature_notes = len(cp.get("natureNotes") or []) if cp and isinstance(cp.get("natureNotes"), list) else 0
    rs = home_state.get("readingState") if isinstance(home_state, dict) and isinstance(home_state.get("readingState"), dict) else None
    reading_reviews = len(rs.get("reviews") or {}) if rs and isinstance(rs.get("reviews"), dict) else 0
    reading_custom_cards = sum(
        1 for c in (rs.get("cards") or [])
        if isinstance(c, dict) and not c.get("deleted") and (not c.get("isBuiltin") or c.get("userEdited"))
    ) if rs and isinstance(rs.get("cards"), list) else 0
    lp = home_state.get("leisurePrefs") if isinstance(home_state, dict) and isinstance(home_state.get("leisurePrefs"), dict) else None
    leisure_field_guide = len(lp.get("fieldGuide") or []) if lp and isinstance(lp.get("fieldGuide"), list) else 0
    includes_home = isinstance(home_state, dict)
    home_read_only = is_home_read_only(home_state)
    return {
        "trees": trees, "tasks": tasks, "diaryDays": diary_days,
        "places": places, "keepsakes": keepsakes, "waypoints": waypoints,
        "projects": projects, "projectAssignments": project_assignments,
        "includesProjects": includes_projects,
        "milestones": milestones, "natureNotes": nature_notes,
        "readingReviews": reading_reviews, "readingCustomCards": reading_custom_cards,
        "leisureFieldGuide": leisure_field_guide,
        "includesHome": includes_home, "homeReadOnly": home_read_only,
    }


def read_json_file(path: Path, fallback):
    return json.loads(path.read_text(encoding="utf-8-sig")) if path.exists() else fallback()


def atomic_write(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf8", dir=path.parent, delete=False) as tmp:
        tmp.write(text)
    os.replace(tmp.name, path)


def load_home_raw():
    fp = DATA_DIR / "home-state.json"
    if not fp.exists():
        return False, None, None
    raw = clean_data(json.loads(fp.read_text(encoding="utf-8-sig")))
    return True, raw, json.dumps(raw,ensure_ascii=False)


def load_all():
    state = sanitize_state(read_json_file(DATA_DIR / "state.json", default_state))
    diary = sanitize_diary(read_json_file(DATA_DIR / "three-lines.json", default_diary))
    exists, raw_home, raw_text = load_home_raw()
    home_ro = exists and is_home_read_only(raw_home)
    home_state = (raw_home if home_ro else sanitize_home_state(raw_home)) if exists else default_home_state()
    return state, diary, home_state, exists, home_ro, raw_text


class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Cross-Origin-Resource-Policy","same-origin")
        self.send_header("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'")
        super().end_headers()

    def route(self, parsed):
        host = "127.0.0.1:" + str(self.server.server_port)
        pathname = urllib.parse.unquote(parsed.path)
        api = pathname.startswith("/api/")
        if (self.headers.get("Host") != host or parsed.netloc or parsed.scheme or
                self.headers.get("Origin","http://"+host) != "http://"+host or
                api and (not pathname.startswith("/api/community/") or self.headers.get("X-Forestime-Community") != SESSION)):
            self.send_json(403, {"ok":False,"error":"请从社区版启动页重新进入。"})
            return None
        if api:
            check_profile()
            return pathname.replace("/api/community/","/api/",1)
        return pathname

    def log_message(self, fmt, *args):
        pass

    def send_json(self, status: int, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self, max_bytes=64 * 1024 * 1024):
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length < 0 or length > max_bytes:
            raise ValueError("文件体积超出上限（最大 64 MB）")
        return self.rfile.read(length) if length > 0 else b""

    def do_GET(self):
        try:
            parsed = urllib.parse.urlparse(self.path)
            pathname = self.route(parsed)
            if pathname is None:
                return
            if pathname == "/api/data":
                state, diary, home_state, has_home, home_ro, _ = load_all()
                return self.send_json(200, {
                    "ok": True, "state": state, "diary": diary,
                    "homeState": home_state, "hasHomeState": has_home, "homeReadOnly": home_ro,
                    "dataDir": "Community / custom" if CUSTOM_DIR else "./community-web-data",
                })
            if pathname == "/api/export-zip":
                state, diary, home_state, has_home, home_ro, home_raw_text = load_all()
                clean = sanitize_state(state)
                for name in ("TreePin", "TreeRoundSession", "TreeRoundMs"):
                    clean.pop(name, None)
                qs = urllib.parse.parse_qs(parsed.query)
                inc_param = (qs.get("includeProjects") or [""])[0].lower()
                inc_home_param = (qs.get("includeHome") or [""])[0].lower()
                include_home = inc_home_param in ("1", "true")
                if inc_param not in ("1", "true"):
                    clean.pop("ProjectBook", None)
                    clean.pop("DraftProjectChoice", None)
                    if isinstance(clean.get("NextWork"), dict):
                        clean["NextWork"].pop("ProjectChoice", None)
                    reports = clean.get("Digests", {}).get("Reports", [])
                    if isinstance(reports, list):
                        clean["Digests"]["Reports"] = [
                            row for row in reports
                            if not (isinstance(row, dict) and
                                    (row.get("UsesProjects") or
                                     (isinstance(row.get("Value"), dict) and row["Value"].get("UsesProjects"))))
                        ]
                for lk in HOME_LOCAL_ONLY_KEYS:
                    clean.pop(lk, None)
                if isinstance(clean.get("Cloud"), dict):
                    clean["Cloud"]["Enabled"] = False
                    clean["Cloud"]["PendingDiary"] = None
                if isinstance(clean.get("Timer"), dict) and clean["Timer"].get("State") == 1:
                    clean["Timer"]["State"] = 0
                    clean["Timer"]["IsBreak"] = False
                    clean["Timer"]["IsLongBreak"] = False
                    clean["Timer"]["IsBreakDelay"] = False
                    clean["Timer"]["IsReminderDelay"] = False
                clean["TravelerStyle"] = None
                clean["WalkFlightMode"] = None
                exported_home = home_state if (include_home and has_home) else None
                s = summarize(clean, diary, exported_home)
                manifest = {
                    "App": "Forestime", "Format": 1,
                    "ExportedUtc": datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z"),
                    "Trees": s["trees"], "Tasks": s["tasks"], "DiaryDays": s["diaryDays"],
                    "Places": s["places"], "Keepsakes": s["keepsakes"], "Waypoints": s["waypoints"],
                    "Projects": s["projects"], "ProjectAssignments": s["projectAssignments"],
                    "IncludesProjects": s["includesProjects"],
                    "Milestones": s["milestones"],
                    "NatureNotes": s["natureNotes"],
                    "ReadingReviews": s["readingReviews"],
                    "LeisureFieldGuide": s["leisureFieldGuide"],
                    "IncludesHome": s["includesHome"],
                }
                buf = io.BytesIO()
                with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                    zf.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False))
                    zf.writestr("state.json", json.dumps(clean, ensure_ascii=False))
                    zf.writestr("three-lines.json", json.dumps(diary, ensure_ascii=False))
                    if include_home and has_home:
                        zf.writestr("home-state.json", home_raw_text if (home_ro and home_raw_text) else json.dumps(home_state, ensure_ascii=False))
                data = buf.getvalue()
                stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
                self.send_response(200)
                self.send_header("Content-Type", "application/zip")
                self.send_header("Content-Disposition", f'attachment; filename="Forestime-backup-{stamp}.zip"')
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

            rel = "index.html" if pathname == "/" else pathname.lstrip("/")
            full = (APP_DIR / rel).resolve()
            if APP_DIR not in full.parents or not re.fullmatch(r"index\.html|style\.css|app\.js|walk/[A-Za-z0-9.-]+\.(?:js|css|html|ogg)",rel):
                self.send_error(403)
                return
            if not full.exists() or full.is_dir():
                self.send_error(404)
                return
            content = full.read_bytes()
            if rel.endswith(".html"):
                headers = f'<meta name="forestime-profile" content="{PROFILE}">'
                if rel=="index.html":
                    headers += f'<meta name="forestime-session" content="{SESSION}">'
                content=content.replace(b"<head>",("<head>"+headers).encode("utf8"),1)
            ctype = MIME.get(full.suffix.lower()) or mimetypes.guess_type(str(full))[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
        except Exception:
            self.send_json(400, {"ok": False, "error": "请检查社区档案、迁移文件版本或本机目录权限。"})

    def do_POST(self):
        try:
            parsed = urllib.parse.urlparse(self.path)
            pathname = self.route(parsed)
            if pathname is None:
                return
            if pathname == "/api/save":
                payload = clean_data(json.loads(self.read_body(32 * 1024 * 1024).decode("utf-8")))
                load_all()
                if payload.get("homeState") is not None:
                    cur_exists, cur_home, _ = load_home_raw()
                    if (cur_exists and is_home_read_only(cur_home)) or is_home_read_only(payload["homeState"]):
                        return self.send_json(409, {"ok": False, "readOnly": True, "error": "书房扩展数据来自更新版本，已开启只读保护，拒绝有损写回。"})
                    file = DATA_DIR / "home-state.json"
                    snapshot = DATA_DIR / "upgrade-backups" / "before-1.37" / "home-state.json"
                    if file.exists():
                        if not cur_exists:
                            return self.send_json(409, {"ok": False, "readOnly": True, "error": "原林地存档无法读取，已停止覆盖。"})
                        if not snapshot.exists():
                            atomic_write(snapshot, file.read_bytes().decode("utf-8"))
                    atomic_write(file, json.dumps(sanitize_home_state(payload["homeState"]), ensure_ascii=False))
                if payload.get("state") is not None:
                    atomic_write(DATA_DIR / "state.json", json.dumps(sanitize_state(payload["state"]), ensure_ascii=False))
                if payload.get("diary") is not None:
                    atomic_write(DATA_DIR / "three-lines.json", json.dumps(sanitize_diary(payload["diary"]), ensure_ascii=False))
                return self.send_json(200, {"ok": True})
            if pathname == "/api/import-preview":
                raw = self.read_body(64 * 1024 * 1024)
                fname = (self.headers.get("X-File-Name") or "").lower()
                state_obj, diary_obj, home_obj, has_diary, has_home = None, None, None, False, False
                if fname.endswith(".zip") or raw[:2] == b"PK":
                    with zipfile.ZipFile(io.BytesIO(raw), "r") as zf:
                        limits = {"manifest.json":1, "state.json":32, "three-lines.json":16, "home-state.json":8}
                        names = {}
                        for entry in zf.infolist():
                            name = entry.filename.lower()
                            if name not in limits or name in names or entry.flag_bits & 1 or entry.compress_type not in (0,8) or not (0 < entry.file_size <= limits[name]*1024*1024):
                                raise ValueError()
                            names[name] = entry.filename
                        manifest = json.loads(zf.read(names["manifest.json"]).decode("utf-8-sig"))
                        if manifest.get("App")!="Forestime" or manifest.get("Format")!=1:
                            raise ValueError()
                        state_key = names.get("state.json")
                        if not state_key:
                            return self.send_json(400, {"ok": False, "error": "压缩包内未找到 state.json"})
                        state_obj = transfer_state(json.loads(zf.read(state_key).decode("utf-8-sig")))
                        diary_key = names.get("three-lines.json")
                        if diary_key:
                            diary_obj = sanitize_diary(json.loads(zf.read(diary_key).decode("utf-8-sig")))
                            has_diary = True
                        home_key = names.get("home-state.json")
                        if home_key:
                            home_obj = sanitize_home_state(json.loads(zf.read(home_key).decode("utf-8-sig")))
                            has_home = True
                else:
                    parsed_obj = json.loads(raw.decode("utf-8-sig"))
                    if isinstance(parsed_obj, dict) and isinstance(parsed_obj.get("Entries"), list) and "Work" not in parsed_obj:
                        cur_state, _, _, _, _, _ = load_all()
                        state_obj = cur_state
                        diary_obj = sanitize_diary(parsed_obj)
                        has_diary = True
                    elif isinstance(parsed_obj, dict) and "Work" not in parsed_obj and not isinstance(parsed_obj.get("Entries"), list) and (
                        "homeLayout" in parsed_obj or "projectMilestones" in parsed_obj or "companionPrefs" in parsed_obj or "readingState" in parsed_obj or "leisurePrefs" in parsed_obj or isinstance(parsed_obj.get("schemaVersion"), int)
                    ):
                        cur_state, _, _, _, _, _ = load_all()
                        state_obj = cur_state
                        home_obj = sanitize_home_state(parsed_obj)
                        has_home = True
                    else:
                        state_obj = transfer_state(parsed_obj)
                state_obj = transfer_state(state_obj)
                clean_data(home_obj)
                _, cur_diary, _, _, _, _ = load_all()
                s = summarize(state_obj, diary_obj if has_diary else cur_diary, home_obj if has_home else None)
                return self.send_json(200, {
                    "ok": True, **s, "hasDiary": has_diary, "hasHomeState": has_home,
                    "state": state_obj, "diary": diary_obj if has_diary else None,
                    "homeState": home_obj if has_home else None,
                })
            if pathname == "/api/import-apply":
                payload = clean_data(json.loads(self.read_body(32 * 1024 * 1024).decode("utf-8")))
                if payload.get("state") is not None:
                    payload["state"] = transfer_state(payload["state"])
                stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S-%f")[:19]
                bak_dir = DATA_DIR / "import-backups" / stamp
                bak_dir.mkdir(parents=True, exist_ok=True)
                for fn in ("state.json", "three-lines.json", "home-state.json"):
                    src = DATA_DIR / fn
                    if src.exists():
                        shutil.copy2(src, bak_dir / fn)
                if payload.get("state") is not None:
                    clean_state = sanitize_state(payload["state"])
                    for name in ("TreePin", "TreeRoundSession", "TreeRoundMs"):
                        clean_state.pop(name, None)
                    atomic_write(DATA_DIR / "state.json", json.dumps(clean_state, ensure_ascii=False))
                if payload.get("diary") is not None:
                    atomic_write(DATA_DIR / "three-lines.json", json.dumps(sanitize_diary(payload["diary"]), ensure_ascii=False))
                if payload.get("homeState") is not None:
                    h_obj = payload["homeState"] if is_home_read_only(payload["homeState"]) else sanitize_home_state(payload["homeState"])
                    atomic_write(DATA_DIR / "home-state.json", json.dumps(h_obj, ensure_ascii=False))
                return self.send_json(200, {"ok": True, "backupDir": "import-backups/"+stamp})
            if pathname == "/api/shutdown":
                self.send_json(200, {"ok": True})
                threading.Timer(0.2, lambda: os._exit(0)).start()
                return
            self.send_error(404)
        except Exception:
            self.send_json(400, {"ok": False, "error":"请检查社区档案、迁移文件版本或本机目录权限。"})


def main():
    port = int(os.environ.get("FORESTIME_COMMUNITY_PORT") or "0")
    if "--port" in sys.argv:
        idx = sys.argv.index("--port")
        if idx + 1 < len(sys.argv):
            try:
                p = int(sys.argv[idx + 1], 10)
                if 0 <= p <= 65535:
                    port = p
            except ValueError:
                pass
    no_open = os.environ.get("FORESTIME_COMMUNITY_NO_OPEN") == "1" or "--no-open" in sys.argv
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    actual_port = srv.server_address[1]
    url = f"http://127.0.0.1:{actual_port}/"
    print("===============================================")
    print("  森时 Forestime Community · 社区版已启动")
    print(f"  访问地址: {url}")
    print("  数据目录: " + ("Community / custom" if CUSTOM_DIR else "community-web-data/"))
    print("  关闭此窗口即可退出森时（数据已自动保存在本机）")
    print("===============================================", flush=True)
    if not no_open:
        threading.Timer(0.35, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
