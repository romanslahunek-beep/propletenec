# Propletenec

Mobilní webová appka (PWA), která losuje a hlásí tahy při hře na barevné podložce.
Běží celá v telefonu, bez serveru a přihlášení.

- `npm run dev` spustí appku na počítači
- `npm test` spustí testy
- `npm run build` vyrobí verzi k nasazení

Každý push do větve `main` projde testy a nasadí se na GitHub Pages.

## Offline a aktualizace

`src/sw.js` uloží appku do telefonu, nahrávky zvoleného hlasu stahuje na pozadí `src/offline.ts`.
Nová verze se použije jen na úvodní obrazovce. Když přepíšeš existující nahrávku, zvyš číslo v `src/audioCache.ts`.

QR kódy: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) a [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0).

## Hlas

Hlasy jsou vytvořené počítačem.
České i anglické pokyny a jména vyrábí `scripts/make_voice.py` modelem
[Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (licence OpenRAIL-M).
Spouští se na GitHubu pushem do větve `hlasy`, hotové nahrávky jsou ke stažení u běhu.

Nové jméno: doplň ho do `src/audio/names.json` a nech nahrávky vyrobit znovu.

Hudbu a zvukové efekty skládá přímo kód v `src/audio/music.ts`, nejsou v nich žádné cizí nahrávky.

Texty na displeji jsou v `src/texts.ts`, česky i anglicky.

Ikony a záložní video vyrábí `scripts/make_media.py`.
