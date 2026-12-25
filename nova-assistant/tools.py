"""Things Nova can do on this computer. Each tool: schema for Claude + a Python function."""
import base64
import datetime as dt
import io
import json
import os
import platform
import re
import shutil
import subprocess
import threading
import webbrowser
from pathlib import Path
from urllib.parse import quote_plus

OS = platform.system()  # "Windows" | "Darwin" | "Linux"
HOME = Path.home() / "Nova"
HOME.mkdir(exist_ok=True)
MEMORY = HOME / "memory.json"
NOTES = HOME / "notes.md"

# Hooks the main program fills in (speak a line / ask the user yes-no).
hooks = {"say": print, "confirm": lambda q: False}

APPS = {  # spoken name -> per-OS launch target
    "chrome": {"Windows": "chrome", "Darwin": "Google Chrome", "Linux": "google-chrome"},
    "כרום": {"Windows": "chrome", "Darwin": "Google Chrome", "Linux": "google-chrome"},
    "spotify": {"Windows": "spotify", "Darwin": "Spotify", "Linux": "spotify"},
    "ספוטיפיי": {"Windows": "spotify", "Darwin": "Spotify", "Linux": "spotify"},
    "notepad": {"Windows": "notepad", "Darwin": "TextEdit", "Linux": "gedit"},
    "פנקס רשימות": {"Windows": "notepad", "Darwin": "TextEdit", "Linux": "gedit"},
    "calculator": {"Windows": "calc", "Darwin": "Calculator", "Linux": "gnome-calculator"},
    "מחשבון": {"Windows": "calc", "Darwin": "Calculator", "Linux": "gnome-calculator"},
    "vscode": {"Windows": "code", "Darwin": "Visual Studio Code", "Linux": "code"},
    "word": {"Windows": "winword", "Darwin": "Microsoft Word", "Linux": "libreoffice"},
    "excel": {"Windows": "excel", "Darwin": "Microsoft Excel", "Linux": "libreoffice"},
    "explorer": {"Windows": "explorer", "Darwin": "Finder", "Linux": "nautilus"},
    "קבצים": {"Windows": "explorer", "Darwin": "Finder", "Linux": "nautilus"},
    "settings": {"Windows": "ms-settings:", "Darwin": "System Settings", "Linux": "gnome-control-center"},
    "הגדרות": {"Windows": "ms-settings:", "Darwin": "System Settings", "Linux": "gnome-control-center"},
}
SAFE_NAME = re.compile(r"^[\w\s.\-:+\u0590-\u05FF]{1,60}$")


def _tool(name, description, props=None, required=None):
    return {
        "name": name,
        "description": description,
        "eager_input_streaming": True,
        "input_schema": {
            "type": "object",
            "properties": props or {},
            "required": required or [],
            "additionalProperties": False,
        },
    }


SCHEMAS = [
    _tool("open_app", "Open an application on the computer (e.g. chrome, spotify, calculator, word, explorer, settings).",
          {"name": {"type": "string", "description": "App name, English or Hebrew"}}, ["name"]),
    _tool("open_url", "Open a web page in the default browser.",
          {"url": {"type": "string", "description": "Full http(s) URL"}}, ["url"]),
    _tool("play_youtube", "Open YouTube search results for a song/video so the user can watch or listen.",
          {"query": {"type": "string"}}, ["query"]),
    _tool("system_status", "Battery, CPU, memory and disk status of the computer."),
    _tool("set_volume", "Set the system speaker volume.",
          {"percent": {"type": "integer", "description": "0-100"}}, ["percent"]),
    _tool("media_key", "Press a media key: control music/video playing on the computer.",
          {"action": {"type": "string", "enum": ["play_pause", "next", "previous", "mute", "volume_up", "volume_down"]}},
          ["action"]),
    _tool("look_at_screen", "Take a screenshot of the user's screen so you can see it. Use when the user asks about "
          "what is on the screen, wants help with an error, a page, a game, etc."),
    _tool("set_timer", "Start a timer/reminder; you will announce it out loud when time is up.",
          {"seconds": {"type": "integer"}, "label": {"type": "string", "description": "What to say when it ends"}},
          ["seconds", "label"]),
    _tool("take_note", "Save a note to the user's notes file.", {"text": {"type": "string"}}, ["text"]),
    _tool("read_notes", "Read the user's saved notes."),
    _tool("remember", "Permanently remember a fact about the user (name, preferences, people, plans). "
          "Use whenever the user tells you something worth knowing later.",
          {"fact": {"type": "string"}}, ["fact"]),
    _tool("lock_computer", "Lock the computer screen."),
    _tool("run_command", "Run a terminal command on the computer. The user is always asked to approve it first. "
          "Only for things no other tool can do.",
          {"command": {"type": "string"}, "why": {"type": "string", "description": "Short explanation for the user"}},
          ["command", "why"]),
]

TYPES = {"string": str, "integer": int}


def validate(name, args):
    """Check tool input against its schema (eager streaming means the server doesn't)."""
    schema = next((t["input_schema"] for t in SCHEMAS if t["name"] == name), None)
    if schema is None:
        return f"unknown tool {name}"
    if not isinstance(args, dict):
        return "input is not an object"
    for key in schema["required"]:
        if key not in args:
            return f"missing {key}"
    for key, val in args.items():
        spec = schema["properties"].get(key)
        if spec is None:
            return f"unexpected field {key}"
        if not isinstance(val, TYPES[spec["type"]]) or (spec["type"] == "integer" and isinstance(val, bool)):
            return f"{key} must be {spec['type']}"
        if "enum" in spec and val not in spec["enum"]:
            return f"{key} must be one of {spec['enum']}"
    return None


# ---------------------------------------------------------------- tool functions

def open_app(name):
    key = name.strip().lower()
    target = APPS.get(key, {}).get(OS, name.strip())
    if not SAFE_NAME.match(target):
        return "Refused: unusual app name."
    if OS == "Windows":
        subprocess.Popen(["cmd", "/c", "start", "", target], shell=False)
    elif OS == "Darwin":
        r = subprocess.run(["open", "-a", target], capture_output=True, text=True)
        if r.returncode:
            return f"Could not open {target}: {r.stderr.strip()}"
    else:
        exe = shutil.which(target)
        if not exe:
            return f"{target} is not installed."
        subprocess.Popen([exe], start_new_session=True)
    return f"Opened {target}."


def open_url(url):
    if not re.match(r"^https?://", url):
        return "Only http(s) links are allowed."
    webbrowser.open(url)
    return f"Opened {url}"


def play_youtube(query):
    webbrowser.open("https://www.youtube.com/results?search_query=" + quote_plus(query))
    return f"Opened YouTube results for '{query}'. Tell the user to pick a video."


def system_status():
    import psutil
    out = {
        "cpu_percent": psutil.cpu_percent(interval=0.4),
        "memory_percent": psutil.virtual_memory().percent,
        "disk_free_gb": round(shutil.disk_usage(Path.home()).free / 1e9, 1),
    }
    bat = psutil.sensors_battery()
    if bat:
        out["battery_percent"] = round(bat.percent)
        out["charging"] = bat.power_plugged
        if bat.secsleft and bat.secsleft > 0 and not bat.power_plugged:
            out["battery_minutes_left"] = bat.secsleft // 60
    return json.dumps(out)


def set_volume(percent):
    p = max(0, min(100, percent))
    if OS == "Windows":
        from pycaw.pycaw import AudioUtilities
        speakers = AudioUtilities.GetSpeakers()
        try:
            vol = speakers.EndpointVolume  # pycaw >= 2024
        except AttributeError:
            from ctypes import POINTER, cast
            from comtypes import CLSCTX_ALL
            from pycaw.pycaw import IAudioEndpointVolume
            iface = speakers.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
            vol = cast(iface, POINTER(IAudioEndpointVolume))
        vol.SetMasterVolumeLevelScalar(p / 100, None)
    elif OS == "Darwin":
        subprocess.run(["osascript", "-e", f"set volume output volume {p}"])
    else:
        subprocess.run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{p}%"])
    return f"Volume set to {p}%."


def media_key(action):
    import pyautogui
    key = {"play_pause": "playpause", "next": "nexttrack", "previous": "prevtrack", "mute": "volumemute",
           "volume_up": "volumeup", "volume_down": "volumedown"}[action]
    pyautogui.press(key, presses=5 if action.startswith("volume") else 1)
    return f"Pressed {action}."


def look_at_screen():
    from PIL import ImageGrab
    img = ImageGrab.grab()
    img.thumbnail((1568, 1568))
    buf = io.BytesIO()
    img.convert("RGB").save(buf, "JPEG", quality=80)
    data = base64.standard_b64encode(buf.getvalue()).decode()
    return [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}},
        {"type": "text", "text": "This is the user's screen right now."},
    ]


def set_timer(seconds, label):
    if seconds <= 0 or seconds > 86400:
        return "Timer must be between 1 second and 24 hours."
    threading.Timer(seconds, lambda: hooks["say"](label)).start()
    end = dt.datetime.now() + dt.timedelta(seconds=seconds)
    return f"Timer set, ends at {end:%H:%M:%S}."


def take_note(text):
    with NOTES.open("a", encoding="utf-8") as f:
        f.write(f"- [{dt.datetime.now():%d/%m/%Y %H:%M}] {text}\n")
    return "Saved."


def read_notes():
    if not NOTES.exists():
        return "No notes yet."
    return NOTES.read_text(encoding="utf-8")[-6000:]


def load_memory():
    if MEMORY.exists():
        return json.loads(MEMORY.read_text(encoding="utf-8"))
    return []


def remember(fact):
    facts = load_memory()
    facts.append(fact)
    MEMORY.write_text(json.dumps(facts, ensure_ascii=False, indent=1), encoding="utf-8")
    return "Remembered."


def lock_computer():
    if OS == "Windows":
        subprocess.run(["rundll32.exe", "user32.dll,LockWorkStation"])
    elif OS == "Darwin":
        subprocess.run(["pmset", "displaysleepnow"])
    else:
        subprocess.run(["loginctl", "lock-session"])
    return "Locked."


def run_command(command, why):
    if not hooks["confirm"](f"{why}. להריץ את הפקודה: {command} ?"):
        return "The user declined. Do not run it."
    r = subprocess.run(command, shell=True, capture_output=True, text=True, timeout=60)
    return (f"exit {r.returncode}\n{r.stdout[-3000:]}\n{r.stderr[-1500:]}").strip()


FUNCS = {f.__name__: f for f in [open_app, open_url, play_youtube, system_status, set_volume, media_key,
                                 look_at_screen, set_timer, take_note, read_notes, remember, lock_computer,
                                 run_command]}


def execute(name, args):
    """Run a tool; returns (content, is_error)."""
    problem = validate(name, args)
    if problem:
        return json.dumps({"INVALID_JSON": json.dumps(args, ensure_ascii=False), "problem": problem}), True
    try:
        return FUNCS[name](**args), False
    except Exception as e:
        return f"Error: {type(e).__name__}: {e}", True
