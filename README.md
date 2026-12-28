# Propletenec

Mobilní webová appka (PWA), která losuje a hlásí tahy při hře na barevné podložce.
Běží celá v telefonu, bez serveru a přihlášení.

- `npm run dev` spustí appku na počítači
- `npm test` spustí testy
- `npm run build` vyrobí verzi k nasazení

Každý push do větve `main` projde testy a nasadí se na GitHub Pages.

## Hlas

Nahrávky vyrábí `scripts/make_voice.py` programem [Piper](https://github.com/OHF-Voice/piper1-gpl)
s hlasem [cs_CZ-jirka-medium](https://huggingface.co/rhasspy/piper-voices/blob/main/cs/cs_CZ/jirka/medium/MODEL_CARD)
(data CC0, základní model hifi_tts_92). Ikony a záložní video vyrábí `scripts/make_media.py`.
