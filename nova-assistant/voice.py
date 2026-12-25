"""Ears and voice: speech recognition (microphone) and neural text-to-speech."""
import asyncio
import os
import queue
import re
import tempfile
import threading
import time

HEB = re.compile(r"[\u0590-\u05FF]")
MD = re.compile(r"[*_#`>|\[\]]+")


def clean_for_speech(text: str) -> str:
    text = re.sub(r"https?://\S+", "", text)
    text = MD.sub("", text)
    return re.sub(r"\s+", " ", text).strip()


class Speaker:
    """Speaks sentences in order on a background thread (Microsoft neural voices via edge-tts)."""

    def __init__(self, settings, on_state=lambda s: None):
        self.s = settings
        self.q: "queue.Queue[str|None]" = queue.Queue()
        self.on_state = on_state
        self.busy = threading.Event()
        self._stop = threading.Event()
        self._mixer = None
        self._fallback = None
        threading.Thread(target=self._run, daemon=True).start()

    def say(self, text: str):
        text = clean_for_speech(text)
        if text:
            self.busy.set()
            self.q.put(text)

    def stop(self):
        """Cut off what is being spoken right now and drop the queue."""
        self._stop.set()
        while not self.q.empty():
            try:
                self.q.get_nowait()
            except queue.Empty:
                break
        if self._mixer:
            self._mixer.music.stop()

    def wait(self):
        while self.busy.is_set():
            time.sleep(0.05)

    def _voice_for(self, text):
        return self.s["voice_hebrew"] if HEB.search(text) else self.s["voice_english"]

    def _synth(self, text, path):
        import edge_tts
        asyncio.run(edge_tts.Communicate(text, self._voice_for(text), rate="+8%").save(path))

    def _play(self, path):
        if self._mixer is None:
            os.environ.setdefault("PYGAME_HIDE_SUPPORT_PROMPT", "1")
            import pygame
            pygame.mixer.init()
            self._mixer = pygame.mixer
        self._mixer.music.load(path)
        self._mixer.music.play()
        while self._mixer.music.get_busy() and not self._stop.is_set():
            time.sleep(0.03)
        self._mixer.music.unload()

    def _offline(self, text):
        # Used only when there is no internet for the neural voice.
        if self._fallback is None:
            import pyttsx3
            self._fallback = pyttsx3.init()
        self._fallback.say(text)
        self._fallback.runAndWait()

    def _run(self):
        while True:
            text = self.q.get()
            self._stop.clear()
            self.on_state("speaking")
            path = os.path.join(tempfile.gettempdir(), f"nova_{time.time_ns()}.mp3")
            try:
                self._synth(text, path)
                if not self._stop.is_set():
                    self._play(path)
            except Exception as e:  # no internet / missing audio device
                print(f"[קול] {e}")
                try:
                    self._offline(text)
                except Exception:
                    pass
            finally:
                try:
                    os.remove(path)
                except OSError:
                    pass
            if self.q.empty():
                self.busy.clear()
                self.on_state("idle")


class Listener:
    """Microphone -> text (Google speech recognition, supports Hebrew and English)."""

    def __init__(self, settings):
        import speech_recognition as sr
        self.sr = sr
        self.s = settings
        self.r = sr.Recognizer()
        self.r.pause_threshold = 0.7
        self.r.dynamic_energy_threshold = True
        self.mic = sr.Microphone()
        with self.mic as src:
            print("מכייל רעשי רקע… שקט רגע")
            self.r.adjust_for_ambient_noise(src, duration=1.2)

    def listen(self, timeout=None, limit=12):
        """Returns recognized text, or '' on silence / not understood."""
        sr = self.sr
        try:
            with self.mic as src:
                audio = self.r.listen(src, timeout=timeout, phrase_time_limit=limit)
        except sr.WaitTimeoutError:
            return ""
        try:
            return self.r.recognize_google(audio, language=self.s["language"])
        except sr.UnknownValueError:
            return ""
        except sr.RequestError as e:
            print(f"[זיהוי דיבור] אין חיבור: {e}")
            time.sleep(2)
            return ""
