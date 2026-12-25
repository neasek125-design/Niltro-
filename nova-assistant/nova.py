"""Nova — a voice AI assistant for your laptop.  Run:  python nova.py   (add --text to type instead of talk)"""
import json
import math
import queue
import sys
import threading
import time
from pathlib import Path

import anthropic

import tools
from brain import Brain
from voice import Speaker

HERE = Path(__file__).parent
S = json.loads((HERE / "settings.json").read_text(encoding="utf-8"))
TEXT_MODE = "--text" in sys.argv
if "--no-hud" in sys.argv:
    S["show_hud"] = False

state = {"mode": "idle", "heard": "", "said": ""}
COLORS = {"idle": "#2aa8ff", "listening": "#00ffd0", "thinking": "#ffb020",
          "working": "#ff7a30", "speaking": "#e8f6ff", "error": "#ff3355"}


def set_state(mode):
    state["mode"] = mode


speaker = Speaker(S, on_state=lambda m: set_state(
    "speaking" if m == "speaking" else ("thinking" if thinking.is_set() else "idle")))
brain = Brain(S, on_state=set_state)
inbox: "queue.Queue[str]" = queue.Queue()  # everything the user says or types
thinking = threading.Event()   # brain is working on a request
awaiting = threading.Event()   # brain asked a yes/no question and waits for the answer


def say(text):
    state["said"] = text
    print(f"🤖 {text}")
    speaker.say(text)


def confirm(question):
    """Ask the user a yes/no question by voice or keyboard."""
    say(question + " כן או לא?")
    speaker.wait()
    awaiting.set()
    try:
        answer = inbox.get(timeout=20)
    except queue.Empty:
        return False
    finally:
        awaiting.clear()
    return any(w in answer.lower() for w in ("כן", "בטח", "תריץ", "yes", "sure"))


tools.hooks["say"] = say
tools.hooks["confirm"] = confirm


def wake_strip(text):
    """If the text contains the wake word, return what came after it (may be ''), else None."""
    low = text.lower()
    for w in S["wake_words"]:
        i = low.find(w.lower())
        if i != -1:
            return text[i + len(w):].strip(" ,.!?")
    return None


def ears():
    """Microphone loop: waits for the wake word, then forwards the request."""
    from voice import Listener
    try:
        lis = Listener(S)
    except Exception as e:
        print(f"⚠ אין מיקרופון ({e}). אפשר להקליד במקום.")
        return
    follow_until = 0.0
    print(f"🎙 מקשיב. תגיד \"{S['wake_words'][0]}\" ואז את הבקשה.")
    while True:
        if speaker.busy.is_set() or (thinking.is_set() and not awaiting.is_set()):
            time.sleep(0.1)
            continue
        awake = awaiting.is_set() or time.time() < follow_until
        if state["mode"] in ("idle", "listening"):
            set_state("listening" if awake else "idle")
        heard = lis.listen(timeout=5 if awake else None)
        if not heard or speaker.busy.is_set():
            continue
        state["heard"] = heard
        rest = wake_strip(heard)
        if rest is None and not awake:
            continue  # not talking to us
        command = heard if rest is None else rest
        if command in ("עצור", "שקט", "stop"):
            speaker.stop()
            continue
        if not command:
            say(f"כן, {S['call_user']}?")
            speaker.wait()
            follow_until = time.time() + S["follow_up_seconds"]
            continue
        print(f"🗣 {command}")
        if not awaiting.is_set():
            thinking.set()  # set here so we don't listen before the worker picks it up
        inbox.put(command)
        while thinking.is_set() and not awaiting.is_set():
            time.sleep(0.1)
        speaker.wait()
        follow_until = time.time() + S["follow_up_seconds"]


def keyboard():
    while True:
        try:
            line = input()
        except EOFError:
            return
        if line.strip():
            inbox.put(line.strip())


def worker():
    while True:
        text = inbox.get()
        thinking.set()
        state["heard"] = text
        try:
            brain.ask(text, say)
        except anthropic.AuthenticationError:
            set_state("error")
            say("אין לי מפתח גישה ל-Claude. תריץ ant auth login או תגדיר ANTHROPIC_API_KEY.")
        except anthropic.APIConnectionError:
            set_state("error")
            say("אין חיבור לאינטרנט.")
        except anthropic.RateLimitError:
            say("יותר מדי בקשות, נסה שוב בעוד רגע.")
        except anthropic.APIStatusError as e:
            set_state("error")
            print(f"API error {e.status_code}: {e.message}")
            say("הייתה תקלה בשרת. נסה שוב.")
        speaker.wait()
        thinking.clear()
        if state["mode"] != "error":
            set_state("idle")


def hud():
    """Small always-on-top animated reactor that shows what Nova is doing."""
    import tkinter as tk
    root = tk.Tk()
    root.title(S["assistant_name"])
    root.configure(bg="#02060c")
    root.attributes("-topmost", True)
    W, H = 340, 420
    root.geometry(f"{W}x{H}-30+40")
    c = tk.Canvas(root, width=W, height=H, bg="#02060c", highlightthickness=0)
    c.pack()
    t0 = time.time()

    def draw():
        c.delete("all")
        t = time.time() - t0
        col = COLORS.get(state["mode"], "#2aa8ff")
        cx, cy = W / 2, 165
        speed = {"thinking": 3.0, "working": 4.0, "speaking": 1.5, "listening": 1.0}.get(state["mode"], 0.4)
        pulse = 1 + (0.06 * math.sin(t * 9) if state["mode"] == "speaking" else 0.02 * math.sin(t * 2))
        for i, (r, ext, w) in enumerate([(120, 70, 3), (100, 110, 6), (80, 40, 2), (62, 200, 4)]):
            r *= pulse
            base = (t * speed * 60 * (1 if i % 2 else -1)) % 360
            for k in range(3):
                c.create_arc(cx - r, cy - r, cx + r, cy + r, start=base + k * 120, extent=ext / 3,
                             style="arc", outline=col, width=w)
        for k in range(24):  # tick ring
            a = math.radians(k * 15 + t * 10)
            r1, r2 = 132, 140 if k % 3 else 146
            c.create_line(cx + r1 * math.cos(a), cy + r1 * math.sin(a), cx + r2 * math.cos(a),
                          cy + r2 * math.sin(a), fill=col)
        core = 34 * pulse
        c.create_oval(cx - core, cy - core, cx + core, cy + core, outline=col, width=3)
        c.create_oval(cx - core / 2, cy - core / 2, cx + core / 2, cy + core / 2, fill=col, outline="")
        label = {"idle": "ממתין", "listening": "מקשיב…", "thinking": "חושב…", "working": "מבצע…",
                 "speaking": "מדבר", "error": "תקלה"}[state["mode"]]
        c.create_text(cx, 330, text=f"{S['assistant_name']} · {label}", fill=col, font=("Segoe UI", 15, "bold"))
        c.create_text(cx, 362, text=state["heard"][-60:], fill="#7a9bb5", font=("Segoe UI", 10), width=W - 30)
        c.create_text(cx, 395, text=state["said"][-70:], fill="#cfe6ff", font=("Segoe UI", 10), width=W - 30)
        root.after(33, draw)

    draw()
    root.mainloop()


def main():
    print(f"═══ {S['assistant_name']} מופעל · מודל {S['model']} ═══")
    threading.Thread(target=worker, daemon=True).start()
    threading.Thread(target=keyboard, daemon=True).start()
    if not TEXT_MODE:
        threading.Thread(target=ears, daemon=True).start()
    else:
        print("מצב הקלדה: כתוב בקשה ולחץ Enter.")
    say(f"שלום {S['call_user']}. {S['assistant_name']} מחובר ומוכן.")
    if S["show_hud"]:
        try:
            hud()
            return
        except Exception as e:
            print(f"(אין חלון גרפי: {e})")
    while True:
        time.sleep(1)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nלהתראות.")
