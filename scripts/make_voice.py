"""Vyrobí hlasové nahrávky appky programem Piper.

Použití: python make_voice.py <hlas.onnx> <výstupní složka>
Potřebuje: pip install piper-tts imageio-ffmpeg
Hlas: cs_CZ-jirka-medium (data CC0), https://huggingface.co/rhasspy/piper-voices
"""
import subprocess
import sys
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import imageio_ffmpeg
from piper_tts import PiperVoice, SynthesisConfig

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
    "winner": "Konec hry! Vyhrává:",
    "solo-end": "Konec hry!",
    "test": "Zvuk funguje. Můžeme hrát!",
    "listen": "Teď mluv.",
}

# Uřízne ticho na krajích, srovná a zvýrazní hlasitost, přidá krátký doběh.
FILTER = (
    "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
    "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,"
    "loudnorm=I=-14:TP=-1.5:LRA=7,adelay=40,apad=pad_dur=0.12"
)

voice = PiperVoice.load(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
config = SynthesisConfig(length_scale=1.1, noise_scale=0.5, noise_w_scale=0.333)


def encode(wav: Path):
    subprocess.run(
        [ffmpeg, "-y", "-loglevel", "error", "-i", str(wav), "-af", FILTER,
         "-ar", "44100", "-ac", "1", "-b:a", "64k", str(out / f"{wav.stem}.mp3")],
        check=True,
    )


with tempfile.TemporaryDirectory() as tmp, ThreadPoolExecutor(4) as pool:
    jobs = []
    for name, text in CLIPS.items():
        wav = Path(tmp) / f"{name}.wav"
        with wave.open(str(wav), "wb") as f:
            voice.synthesize_wav(text, f, syn_config=config)
        jobs.append(pool.submit(encode, wav))
    for job in jobs:
        job.result()
print(len(CLIPS), "nahrávek")
