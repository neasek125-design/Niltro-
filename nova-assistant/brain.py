"""The brain: Claude with live web search, page reading, vision and the computer tools."""
import datetime as dt
import re
import time

import anthropic

import tools

SERVER_TOOLS = [
    {"type": "web_search_20260318", "name": "web_search", "max_uses": 5},
    {"type": "web_fetch_20260318", "name": "web_fetch", "max_uses": 3},
]
SENTENCE_END = re.compile(r"(.+?[.!?…:\n])(\s+|$)", re.S)
RESET_AFTER_IDLE = 20 * 60  # start a fresh conversation after 20 quiet minutes


def system_prompt(s):
    facts = tools.load_memory()
    memory = "\n".join(f"- {f}" for f in facts) if facts else "(nothing yet)"
    return f"""You are {s['assistant_name']}, a personal AI voice assistant living on the user's laptop.
Personality: a calm, highly capable, loyal digital butler with dry, understated wit. Confident, never servile,
never rambling. The user's name is {s.get('user_name', '')}. Address him as "{s['call_user']}" (or just
"{s.get('user_name', '')}" in casual moments) now and then, not in every sentence.

Everything you write is SPOKEN ALOUD by a text-to-speech voice:
- Reply in the language the user spoke (usually Hebrew).
- Keep it short: one to three sentences unless asked for detail. Lead with the answer.
- Plain sentences only: no markdown, lists, emojis, links or code. Say numbers naturally.

You can act, not just talk. Use your tools on your own initiative:
- web_search / web_fetch for anything current: news, weather, prices, sports, facts you are unsure of.
- look_at_screen when the user refers to "this", "the screen", an error, or what they are looking at.
- open_app, open_url, play_youtube, media_key, set_volume, set_timer, system_status, take_note, read_notes,
  lock_computer. run_command only when nothing else can do it (the user approves it first).
- remember: whenever the user shares a lasting fact about themselves or their life, save it.
After an action, confirm it in a few words ("פתחתי את ספוטיפיי"). If something failed, say so honestly.
Never invent facts; if you don't know and can't find out, say that.

What you remember about the user:
{memory}"""


class Brain:
    def __init__(self, settings, on_state=lambda s: None):
        self.s = settings
        self.client = anthropic.Anthropic()  # ANTHROPIC_API_KEY or `ant auth login`
        self.on_state = on_state
        self.messages = []
        self.system = system_prompt(settings)
        self.last = time.time()

    def _maybe_reset(self):
        if time.time() - self.last > RESET_AFTER_IDLE and self.messages:
            self.messages = []
            self.system = system_prompt(self.s)  # picks up newly remembered facts
        self.last = time.time()

    def ask(self, text, speak):
        """Send what the user said; speak() is called with each sentence as soon as it is ready."""
        self._maybe_reset()
        now = dt.datetime.now().strftime("%A %d/%m/%Y %H:%M")
        self.messages.append({"role": "user", "content": f"[{now}] {text}"})
        json_retries = 0

        while True:
            self.on_state("thinking")
            buf = ""
            try:
                with self.client.beta.messages.stream(
                    model=self.s["model"],
                    max_tokens=16000,
                    betas=["server-side-fallback-2026-07-01"],
                    fallbacks="default",  # if a request is declined, another Claude model answers
                    output_config={"effort": self.s["effort"]},
                    cache_control={"type": "ephemeral"},
                    system=self.system,
                    tools=tools.SCHEMAS + SERVER_TOOLS,
                    messages=self.messages,
                ) as stream:
                    for event in stream:
                        if event.type == "text":
                            buf += event.text
                            while (m := SENTENCE_END.match(buf)):
                                speak(m.group(1))
                                buf = buf[m.end():]
                    response = stream.get_final_message()
                json_retries = 0
            except ValueError:
                # Tool input the SDK could not parse at all: ask again (bounded).
                json_retries += 1
                if json_retries > 2:
                    raise
                continue
            if buf.strip():
                speak(buf)

            if response.stop_reason == "pause_turn":  # long web search: let it continue
                self.messages.append({"role": "assistant", "content": response.content})
                continue

            self.messages.append({"role": "assistant", "content": response.content})
            tool_uses = [b for b in response.content if b.type == "tool_use"]

            if response.stop_reason != "tool_use":
                if tool_uses:  # cut off mid tool call (refusal / max_tokens): never run it
                    self.messages.append({"role": "user", "content": [
                        {"type": "tool_result", "tool_use_id": b.id, "is_error": True,
                         "content": "Not run: the request was cut off."} for b in tool_uses]})
                if response.stop_reason == "refusal":
                    speak("אני לא יכול לעזור בזה.")
                return  # end_turn: answer done

            results = []
            for block in tool_uses:
                print(f"  ⚙ {block.name} {block.input}")
                self.on_state("working")
                content, is_error = tools.execute(block.name, block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": content, "is_error": is_error})
            self.messages.append({"role": "user", "content": results})
