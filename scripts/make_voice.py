"""Vyrobí české a anglické nahrávky všemi hlasy appky modelem Supertonic 3.

Použití: python scripts/make_voice.py M1 F1 ...   (z kořene projektu)
Potřebuje: pip install supertonic imageio-ffmpeg faster-whisper
Na slabším počítači trvá hodiny, proto běží na GitHubu, viz .github/workflows/voice.yml.
Model: https://huggingface.co/Supertone/supertonic-3 (OpenRAIL-M, výstupy smíme použít)
"""
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from faster_whisper import WhisperModel
from supertonic import TTS

LIMBS = {"lh": "Levá ruka", "rh": "Pravá ruka", "lf": "Levá noha", "rf": "Pravá noha"}
COLORS = {"red": "na červenou", "blue": "na modrou", "yellow": "na žlutou", "green": "na zelenou"}

CLIPS = {f"{l}-{c}": f"{lt} {ct}." for l, lt in LIMBS.items() for c, ct in COLORS.items()}
CLIPS |= {
    f"player-{i}": f"{w} hráč."
    for i, w in enumerate(["První", "Druhý", "Třetí", "Čtvrtý", "Pátý", "Šestý"], 1)
}
CLIPS |= {
    "start": "Hra začíná!",
    "out": "Vypadává ze hry.",
    "winner": "Konec hry! Vyhrává",
    "solo-end": "Konec hry!",
    "test": "Zvuk funguje. Můžeme hrát!",
    "listen": "Teď mluv.",
    "swap": "Výměna míst!",
    "and": "a",
    "tournament": "Konec turnaje! Celkovým vítězem je",
    "record": "Nový rekord!",
    "custom": "Úkol si přečti na displeji.",
}
CLIPS |= {f"{l}-air": f"{lt} do vzduchu!" for l, lt in LIMBS.items()}
CLIPS |= {f"{l}-joker": f"{lt} na barvu, kterou si vybereš." for l, lt in LIMBS.items()}
CLIPS |= {
    f"vanish-{c}": f"{t} mizí na tři tahy! Kdo na ní je, zůstává."
    for c, t in {"red": "Červená", "blue": "Modrá", "yellow": "Žlutá", "green": "Zelená"}.items()
}


def read(path: str):
    return json.loads(Path(path).read_text(encoding="utf8"))


CLIPS |= {f"tasks/{i}": text for i, text in enumerate(read("src/game/tasks.json"))}
CLIPS |= {
    f"quips/{kind}-{i}": text
    for kind, texts in read("src/audio/quips.json").items()
    for i, text in enumerate(texts)
}


def slug(name: str) -> str:
    """Musí odpovídat funkci strip v src/audio/names.ts."""
    return "".join(c for c in unicodedata.normalize("NFD", name.lower()) if not unicodedata.combining(c))


for name in read("src/audio/names.json"):
    CLIPS[f"names/{slug(name)}"] = f"{name}!"

# Angličtina má stejné názvy souborů. Jména používá česká, protože je říká stejný hlas.
EN_LIMBS = {"lh": "Left hand", "rh": "Right hand", "lf": "Left foot", "rf": "Right foot"}
EN = {f"{l}-{c}": f"{t} on {c}." for l, t in EN_LIMBS.items() for c in COLORS}
EN |= {f"player-{i}": f"Player {w}." for i, w in enumerate(["one", "two", "three", "four", "five", "six"], 1)}
EN |= {
    "start": "The game begins!",
    "out": "is out of the game.",
    "winner": "Game over! The winner is",
    "solo-end": "Game over!",
    "test": "The sound works. Let's play!",
    "listen": "Speak now.",
    "swap": "Swap places!",
    "and": "and",
    "tournament": "The tournament is over! The champion is",
    "record": "A new record!",
    "custom": "Read your task on the screen.",
}
EN |= {f"{l}-air": f"{t} in the air!" for l, t in EN_LIMBS.items()}
EN |= {f"{l}-joker": f"{t} on any color you like." for l, t in EN_LIMBS.items()}
EN |= {f"vanish-{c}": f"{c.capitalize()} is gone for three turns! If you are on it, stay there." for c in COLORS}
EN |= {f"tasks/{i}": text for i, text in enumerate(read("src/game/tasks.en.json"))}
EN |= {
    f"quips/{kind}-{i}": text
    for kind, texts in read("src/audio/quips.en.json").items()
    for i, text in enumerate(texts)
}

# Uřízne ticho na krajích, srovná a zvýrazní hlasitost, přidá krátký doběh.
FILTER = (
    "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
    "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,"
    "loudnorm=I=-14:TP=-1.5:LRA=7,adelay=40,apad=pad_dur=0.1"
)

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
tts = TTS(auto_download=True)
listener = WhisperModel("small", device="cpu", compute_type="int8")


def plain(text: str) -> str:
    return re.sub(r"[^a-z ]", "", slug(text)).strip()


def heard(mp3: Path, lang: str) -> str:
    """Přepis nahrávky, aby se poznalo vynechané nebo zkomolené slovo."""
    pcm = subprocess.run(
        [ffmpeg, "-loglevel", "error", "-i", str(mp3), "-f", "s16le", "-ar", "16000", "-ac", "1", "-"],
        check=True, capture_output=True,
    ).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    segments, _ = listener.transcribe(audio, language=lang, beam_size=3)
    return " ".join(s.text.strip() for s in segments)


def make(text: str, style, target: Path, lang: str):
    """Zkusí to až čtyřikrát a nechá nejsrozumitelnější pokus."""
    target.parent.mkdir(parents=True, exist_ok=True)
    best = (-1.0, "")
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(4):
            wav, mp3 = Path(tmp) / f"{i}.wav", Path(tmp) / f"{i}.mp3"
            audio, _ = tts.synthesize(text, voice_style=style, lang=lang, total_steps=10, speed=1.0)
            tts.save_audio(audio, str(wav))
            subprocess.run(
                [ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-af", FILTER,
                 "-ar", "44100", "-ac", "1", "-b:a", "64k", str(mp3)],
                check=True,
            )
            transcript = heard(mp3, lang)
            score = SequenceMatcher(None, plain(text), plain(transcript)).ratio()
            if score > best[0]:
                best = (score, transcript)
                target.write_bytes(mp3.read_bytes())
            if score > 0.95:
                break
    return best


for voice in sys.argv[1:]:
    style = tts.get_voice_style(voice_name=voice)
    for lang, clips in (("cs", CLIPS), ("en", EN)):
        out = Path("public/audio") / lang / voice
        # Hotové nahrávky nechá být. Po změně textu starý soubor nejdřív smaž.
        todo = {n: t for n, t in clips.items() if not (out / f"{n}.mp3").exists()}
        results = {n: make(t, style, out / f"{n}.mp3", lang) for n, t in todo.items()}
        for kind, chosen in (
            ("pokyny", [n for n in todo if not n.startswith("names/")]),
            ("jména", [n for n in todo if n.startswith("names/")]),
        ):
            if not chosen:
                continue
            scores = [results[n][0] for n in chosen]
            print(f"SKÓRE {voice} {lang} {kind}: {np.mean(scores):.3f}, nejhorší:")
            for n in sorted(chosen, key=lambda n: results[n][0])[:8]:
                print(f"   {results[n][0]:.2f} {clips[n]} -> {results[n][1]}")
