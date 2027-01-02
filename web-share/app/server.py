#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
# -*- coding: utf-8 -*-
"""森时 Forestime · 零依赖跨平台离线本地服务器 (Python 3 标准库)"""
import datetime
import atexit
import errno
import io
import json
import hashlib
import secrets
import tempfile
import time
import struct
import os
import re
import sys
import threading
import urllib.parse
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
ROOT_DIR = APP_DIR.parent
import uuid
CUSTOM_DIR = os.environ.get("FORESTIME_COMMUNITY_DATA_DIR")
DATA_DIR = Path(os.path.abspath(CUSTOM_DIR or ROOT_DIR / "community-web-data"))
MARKER = ".forestime-community-web"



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
            if re.fullmatch(r"__proto__|constructor|prototype|(?:mimo|openrouter|deepseek)?api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|password|secret|cloudpassword|privatekey|coachpreviewunreviewed|personaluse|trainingenabled|routerpermissions|deepseekgrants|previewunreviewed", k, re.I):
                del x[k]
            else:
                clean_data(x[k], depth+1)
    elif isinstance(x, list):
        for value in x:
            clean_data(value, depth+1)
    return x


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
    s["SyncPlanner"]=False
    s["Digests"]["NumbersOnly"]=True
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
    return out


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


MIB = 1024 * 1024
PARTS = {"state.json": 32*MIB, "three-lines.json": 16*MIB, "home-state.json": 8*MIB}
LIMITS = dict(PARTS, **{"manifest.json": 65536})
FIELDS = {"state.json": "state", "three-lines.json": "diary", "home-state.json": "homeState"}
SESSION = secrets.token_hex(32)
LOCK = threading.RLock()
PREVIEW = None
PENDING = DATA_DIR / ".web-pending.json"
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; "
       "frame-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; "
       "base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'self'")
PUBLIC = {"index.html", "app.js", "style.css", "walk/index.html", "walk/LICENSE", "walk/CREDITS.txt"}


class Rejected(Exception):
    def __init__(self, message, status=400):
        self.status = status
        super().__init__(message)


def require(ok, msg="文件格式、大小或校验值不符合要求，已取消操作。"):
    if not ok:
        raise Rejected(msg)


def pack(obj):
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")


def parse(raw):
    obj = json.loads(raw.decode("utf-8-sig"))
    require(isinstance(obj, dict))
    return clean_data(obj)


def digest(b):
    return hashlib.sha256(b).hexdigest()


def regular(file, root=DATA_DIR):
    # 文件名全部由程序指定，不把归档条目拼进文件系统路径。
    require(file.resolve() == file and root in file.parents and not file.is_symlink())
    try:
        info = file.stat()
    except FileNotFoundError:
        return False
    require(file.is_file())
    return info


def read(file, cap):
    info = regular(file)
    if not info:
        return None
    require(info.st_size <= cap)
    with file.open("rb") as stream:
        raw = stream.read(cap + 1)
    require(len(raw) <= cap and len(raw) == info.st_size)
    return raw


def atomic(file, data):
    regular(file)
    file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    regular(file)
    fd, tmp = tempfile.mkstemp(prefix=".write-", dir=str(file.parent))
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, file)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)


def sync_dir():
    if os.name != "nt":
        fd = os.open(str(DATA_DIR), os.O_RDONLY)
        try:
            os.fsync(fd)
        except OSError as exc:
            if exc.errno not in (errno.EINVAL, errno.ENOTSUP):
                raise
        finally:
            os.close(fd)


def recover():
    meta = read(PENDING, 4096)
    if meta is None:
        return
    old = parse(meta)
    require(old and set(old).issubset(PARTS))
    snapshots = {}
    for name, expected in old.items():
        saved = read(DATA_DIR / (".web-before-" + name), PARTS[name]) if expected is not None else None
        require(expected is None or saved is not None and digest(saved) == expected)
        snapshots[name] = saved
        regular(DATA_DIR / name)
    for name, saved in snapshots.items():
        dest = DATA_DIR / name
        if saved is not None:
            atomic(dest, saved)
        elif regular(dest):
            dest.unlink()
    sync_dir()
    PENDING.unlink()
    sync_dir()


def validate(name, obj):
    require(isinstance(obj, dict))
    if name == "state.json":
        require(isinstance(obj.get("Work"), dict) and obj.get("Version", 1) == 1)
        require(all(isinstance(obj["Work"].get(k, []), list) for k in ("Days", "Trees", "RestDays")))
        require(all(isinstance(obj.get(k, {}), dict) and isinstance(obj.get(k, {}).get("Entries", []), list)
                    for k in ("Notebook", "Ideas")))
    elif name == "three-lines.json":
        require(isinstance(obj.get("Entries"), (list, dict)))
        require(len(sanitize_diary(obj)["Entries"]) == len(obj["Entries"]))
    else:
        require(any(k in obj for k in ("homeLayout", "projectMilestones", "companionPrefs", "readingState", "leisurePrefs", "schemaVersion")))
    return obj


def snapshot():
    check_profile()
    recover()
    raw = {n: read(DATA_DIR/n, cap) for n, cap in PARTS.items()}
    for n, b in raw.items():
        if b is not None:
            validate(n, parse(b))
    return raw


def revision(raw):
    return digest("|".join(digest(b) if b is not None else "-" for b in raw.values()).encode("ascii"))


def load_all(raw):
    state = sanitize_state(parse(raw["state.json"]) if raw["state.json"] is not None else default_state())
    diary = sanitize_diary(parse(raw["three-lines.json"]) if raw["three-lines.json"] is not None else default_diary())
    h = raw["home-state.json"]
    env = parse(h) if h is not None else None
    return state, diary, sanitize_home_state(env), h is not None, is_home_read_only(env)


def normalize(name, obj):
    validate(name, obj)
    if name == "state.json":
        return sanitize_state(obj)
    if name == "three-lines.json":
        return sanitize_diary(obj)
    return sanitize_home_state(obj)


def prepare(payload):
    require(set(payload).issubset(FIELDS.values()) and payload)
    parts = {}
    for name, field in FIELDS.items():
        if field in payload:
            obj = normalize(name, payload[field])
            contents = pack(obj)
            require(len(contents) <= PARTS[name])
            parts[name] = contents
    return parts


def commit(old, parts, importing=False):
    check_profile()
    if importing:
        stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(5)
        for n, b in old.items():
            if b is not None:
                atomic(DATA_DIR / "import-backups" / stamp / n, b)
    elif "home-state.json" in parts:
        h = old["home-state.json"]
        if (h is not None and is_home_read_only(parse(h))) or is_home_read_only(parse(parts["home-state.json"])):
            raise Rejected("林地存档来自更新版本，已启用只读保护。", 409)
        backup = DATA_DIR / "upgrade-backups" / "before-1.37" / "home-state.json"
        if h is not None and not regular(backup):
            atomic(backup, h)
    # 新文件都已完成校验。旧文件及其摘要一起落盘后才开始替换，未提交时可重复回滚。
    before = {}
    for n in parts:
        if old[n] is not None:
            atomic(DATA_DIR / (".web-before-" + n), old[n])
        before[n] = None if old[n] is None else digest(old[n])
    atomic(PENDING, pack(before))
    sync_dir()
    try:
        for n, blob in parts.items():
            atomic(DATA_DIR / n, blob)
        sync_dir()
    except Exception:
        recover()
        raise
    PENDING.unlink()
    sync_dir()
    return revision({**old, **parts})


def unzip(raw):
    # 先限制目录，再让标准库分块解压。只接收根目录或同一层文件夹中的备份。
    end = raw.rfind(b"PK\x05\x06", max(0, len(raw)-65557))
    require(end >= 0 and end+22 <= len(raw))
    disk, start, local, count, size, pos, extra = struct.unpack_from("<4H2IH", raw, end+4)
    require(not disk and not start and 0 < count == local <= 64 and size <= 65536 and
            pos+size == end and end+22+extra == len(raw))
    files, parent, remaining = {}, None, 57*MIB
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        require(len(archive.infolist()) == count)
        for entry in archive.infolist():
            label = entry.orig_filename.replace("\\", "/")
            pieces = label.rstrip("/").split("/")
            require(len(pieces) <= 3 and not any(x in ("", ".", "..") or "\0" in x or ":" in x for x in pieces))
            require(not (entry.flag_bits & 1) and entry.compress_type in (0, 8))
            require(entry.header_offset >= 0 and entry.header_offset+30+entry.compress_size <= pos)
            if entry.is_dir() or pieces[0] == "__MACOSX" or pieces[-1] == ".DS_Store":
                continue
            name = pieces[-1].lower()
            if name not in LIMITS:
                continue
            require(len(pieces) <= 2 and name not in files)
            if parent is None:
                parent = pieces[:-1]
            require(parent == pieces[:-1])
            cap = min(remaining, LIMITS[name])
            require(0 < entry.file_size <= cap)
            with archive.open(entry) as stream:
                data = bytearray()
                while True:
                    chunk = stream.read(min(65536, cap-len(data)+1))
                    if not chunk:
                        break
                    data.extend(chunk)
                    require(len(data) <= cap)
            require(len(data) == entry.file_size)
            remaining -= len(data)
            files[name] = bytes(data)
    require("state.json" in files)
    return files


def strip_device(state):
    for name in ("TreePin", "TreeRoundSession", "TreeRoundMs", "StickyWindow", "IdeaEditorWindow", "MiniNoteWindow"):
        state.pop(name, None)
    state["Cloud"] = default_state()["Cloud"]
    state.update(ShareDiary=False, SyncPlanner=False, DiaryForAi=False, Timer=None, MiniWidgetVisible=False,
                 MiniWidgetPositioned=False, MiniWidgetTop=0, MiniWidgetLeft=0)
    state["Digests"].update(Automatic=False, Weekly=False, Monthly=False)
    book = state.get("ProjectBook")
    if isinstance(book, dict) and isinstance(book.get("Flags"), dict):
        book["Flags"]["CoachPreviewUnreviewed"] = False
        book["Flags"]["IncludeProjectsInAiReport"] = False
    for note in state["Notebook"]["Entries"]:
        note.pop("PlanLinkOmitted", None)


def preview_import(raw, current):
    verified = False
    if raw.startswith(b"PK"):
        files = unzip(raw)
        if "manifest.json" in files:
            manifest = parse(files["manifest.json"])
            require(manifest.get("App") == "Forestime" and manifest.get("Format") == 1)
            if any(k in manifest for k in ("StateDigest", "DiaryDigest", "HomeDigest")):
                for name, key in zip(PARTS, ("StateDigest", "DiaryDigest", "HomeDigest")):
                    b = files.get(name)
                    expected = manifest.get(key)
                    require((b is None and expected is None) or
                            (b is not None and digest(b.decode("utf-8-sig").encode("utf-8")) == expected))
                verified = True
        payload = {field: parse(files[n]) for n, field in FIELDS.items() if n in files}
    else:
        obj = parse(raw)
        name = "state.json" if "Work" in obj else "three-lines.json" if "Entries" in obj else "home-state.json"
        require(len(raw) <= PARTS[name])
        payload = {FIELDS[name]: obj}
    if "state" in payload:
        payload["state"] = normalize("state.json", payload["state"])
        strip_device(payload["state"])
    parts = prepare(payload)
    state, diary, home, has, _ = load_all({**current, **parts})
    info = summarize(state, diary, home if "homeState" in payload else None)
    info.update(hasDiary="diary" in payload, hasHomeState="homeState" in payload, verified=verified)
    return parts, info


def static_content(pathname):
    rel = "index.html" if pathname == "/" else pathname[1:]
    if rel not in PUBLIC and not re.fullmatch(r"walk/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,80}\.(js|css|ogg)", rel):
        raise Rejected("找不到资源。", 404)
    file = APP_DIR / rel
    if not regular(file, APP_DIR):
        raise Rejected("找不到资源。", 404)
    data = file.read_bytes()
    if rel == "walk/index.html":
        data=data.replace(b"COMMUNITY_PROFILE_ID",PROFILE.encode("ascii"))
    if rel == "index.html":
        data = data.replace(b"FORESTIME_WEB_SESSION", SESSION.encode("ascii")).replace(b"COMMUNITY_PROFILE_ID", PROFILE.encode("ascii"))
    return MIME.get(file.suffix, "text/plain; charset=utf-8"), data


def export_zip(raw, query):
    state, diary, home_state, has_home, home_ro = load_all(raw)
    clean = sanitize_state(state)
    for name in ("TreePin", "TreeRoundSession", "TreeRoundMs"):
        clean.pop(name, None)
    qs = urllib.parse.parse_qs(query)
    inc_param = (qs.get("includeProjects") or [""])[0].lower()
    inc_home_param = (qs.get("includeHome") or [""])[0].lower()
    include_home = inc_home_param in ("1", "true")
    if inc_param not in ("1", "true"):
        clean.pop("ProjectBook", None)
        clean.pop("DraftProjectChoice", None)
        if isinstance(clean.get("NextWork"), dict):
            clean["NextWork"].pop("ProjectChoice", None)
        for row in (clean.get("Planner") or {}).get("Items", []):
            if isinstance(row, dict) and isinstance(row.get("Value"), dict):
                row["Value"].pop("ProjectId", None)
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
    strip_device(clean)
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
        "IncludesLocalExtensions": s["includesHome"],
    }
    contents = {"state.json": pack(clean), "three-lines.json": pack(diary)}
    if include_home and has_home:
        contents["home-state.json"] = raw["home-state.json"].decode("utf-8-sig").encode("utf-8") if home_ro else pack(home_state)
    for name, key in zip(PARTS, ("StateDigest", "DiaryDigest", "HomeDigest")):
        if name in contents:
            require(len(contents[name]) <= PARTS[name])
            manifest[key] = digest(contents[name])
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", pack(manifest))
        for name, blob in contents.items():
            archive.writestr(name, blob)
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    server_version = "Forestime"
    sys_version = ""

    def log_message(self, fmt, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(20)

    def end_headers(self):
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, status, content, mime="application/json; charset=utf-8", stamp=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        if stamp:
            self.send_header("X-Forestime-Revision", stamp)
        if mime == "application/zip":
            filename = datetime.datetime.now().strftime("Forestime-backup-%Y%m%d-%H%M%S.zip")
            self.send_header("Content-Disposition", 'attachment; filename="' + filename + '"')
        self.end_headers()
        self.wfile.write(content)

    def allow(self, route):
        def header(name):
            vals = self.headers.get_all(name, [])
            if len(vals) > 1:
                raise Rejected("无效请求。", 400)
            return vals[0] if vals else ""
        host = "127.0.0.1:" + str(self.server.server_port)
        origin = header("Origin")
        site = header("Sec-Fetch-Site")
        api = route.startswith("/api/community/")
        if (header("Host") != host or not self.path.startswith("/") or header("Transfer-Encoding") or
                ((origin or self.command == "POST") and origin != "http://" + host) or
                site not in ("", "same-origin", "none") or
                api and (site == "none" or not secrets.compare_digest(header("X-Forestime-Community"), SESSION))):
            raise Rejected("本机会话无效，请从启动窗口重新打开。", 403)
        if self.command == "POST":
            expected = "application/octet-stream" if route == "/api/community/import-preview" else "application/json"
            if header("Content-Type").partition(";")[0].strip().lower() != expected:
                raise Rejected("不支持的文件类型。", 415)
            cap = 64*MIB if route in ("/api/community/save", "/api/community/import-preview") else 4096
            length = header("Content-Length")
            require(re.fullmatch(r"[0-9]{1,8}", length) and 0 < int(length) <= cap)
            body = self.rfile.read(int(length))
            require(len(body) == int(length))
            return body
        return None

    def local(self, route, query, body):
        global PREVIEW
        if self.command == "POST" and route == "/api/community/shutdown":
            threading.Thread(target=self.server.shutdown, daemon=True).start()
            return 200, pack({"ok": True})
        raw = snapshot()
        rev = revision(raw)
        if self.command == "GET" and route == "/api/community/data":
            state, diary, home, has, ro = load_all(raw)
            info = dict(ok=True, state=state, diary=diary, homeState=home, hasHomeState=has, homeReadOnly=ro)
            return 200, pack(info), "application/json; charset=utf-8", rev
        if self.headers.get("X-Forestime-Revision") != rev:
            raise Rejected("数据已更新，请保留尚未保存的内容，重新载入后再试。", 409)
        if self.command == "GET" and route == "/api/community/export-zip":
            return 200, export_zip(raw, query), "application/zip"
        if self.command == "POST" and route == "/api/community/import-preview":
            PREVIEW = None
            parts, info = preview_import(body, raw)
            receipt = secrets.token_hex(24)
            PREVIEW = (receipt, rev, time.monotonic()+600, parts)
            return 200, pack(dict(info, ok=True, receipt=receipt))
        if self.command == "POST" and route in ("/api/community/save", "/api/community/import-apply"):
            payload = parse(body)
            importing = route == "/api/community/import-apply"
            if importing:
                if (not PREVIEW or PREVIEW[0] != payload.get("receipt") or
                        PREVIEW[1] != rev or PREVIEW[2] < time.monotonic()):
                    raise Rejected("备份预览已过期，请重新选择。", 409)
                parts = PREVIEW[3]
            else:
                parts = prepare(payload)
            stamp = commit(raw, parts, importing)
            if importing or stamp != rev:
                PREVIEW = None
            return 200, pack({"ok": True}), "application/json; charset=utf-8", stamp
        raise Rejected("找不到资源。", 404)

    def do_GET(self):
        try:
            parsed = urllib.parse.urlsplit(self.path)
            route = parsed.path
            body = self.allow(route)
            if route.startswith("/api/community/"):
                with LOCK:
                    response = self.local(route, parsed.query, body)
            elif self.command == "GET":
                mime, content = static_content(route)
                response = (200, content, mime)
            else:
                raise Rejected("找不到资源。", 404)
        except Rejected as exc:
            response = (exc.status, pack({"ok": False, "error": str(exc)}))
        except Exception:
            response = (400, pack({"ok": False, "error": "未能安全读写，请检查本机数据、备份文件或可用空间。"}))
        try:
            self.reply(*response)
        except OSError:
            pass

    do_POST = do_GET


def process_active(pid):
    # Windows 上 os.kill(pid, 0) 并非只读查询，改用有限的进程存活检查。
    if os.name == "nt":
        import ctypes
        api = ctypes.WinDLL("kernel32", use_last_error=True)
        api.OpenProcess.restype = ctypes.c_void_p
        handle = api.OpenProcess(0x100000, 0, pid)
        if not handle:
            return ctypes.get_last_error() != 87
        try:
            return api.WaitForSingleObject(ctypes.c_void_p(handle), 0) != 0
        finally:
            api.CloseHandle(ctypes.c_void_p(handle))
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def own_folder():
    # Python 与 Node 共享独占标记。两种启动器不能同时写一个数据目录。
    file = DATA_DIR / ".web-owner"
    mine = pack({"pid": os.getpid(), "nonce": secrets.token_hex(12)})
    def release():
        if read(file, 512) == mine:
            file.unlink()
    for _ in range(2):
        try:
            with file.open("xb") as f:
                f.write(mine)
            atexit.register(release)
            return
        except FileExistsError:
            old = read(file, 512)
            if old is None:
                continue
            if not old:
                break
            pid = parse(old).get("pid")
            if type(pid) is not int or not (0 < pid < 2147483647) or process_active(pid) or old != read(file, 512):
                break
            file.unlink()
    raise SystemExit("此数据目录已由另一个森时服务使用。请先关闭原服务。")


def main():
    own_folder()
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
    srv.daemon_threads = False
    actual_port = srv.server_address[1]
    url = f"http://127.0.0.1:{actual_port}/"
    print("===============================================")
    print("  森时 · 社区离线版已启动 / Forestime Community is running")
    print(f"  访问地址: {url}")
    print("  默认数据目录为 community-web-data，自定义路径以启动配置为准。Default folder unless overridden: community-web-data.")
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
