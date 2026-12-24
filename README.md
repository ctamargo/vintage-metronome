# Heirloom Metronome

A vintage mechanical-style pyramid metronome that runs as an offline PWA on iPhone Safari, Amazon Fire 7, and desktop browsers.

## Features

- Mahogany-and-brass pyramid case with a draggable sliding weight
- Sample-accurate Web Audio lookahead scheduler
- Synthesized Mechanical, Woodblock, Rim Click, and Studio Beep voices
- Built-in vintage drum grooves, including a Sheriff-style Reggae One-Drop at 94 BPM
- Time signatures, subdivisions, tap tempo, song presets, and screen wake lock

## Develop

```bash
npm install
npm test
npm run icons
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

Add to the iPhone Home Screen or open in Silk on Fire 7 for a full-screen studio metronome.

## GitHub Pages

The production build uses relative asset paths, so it can be served from `https://ctamargo.github.io/vintage-metronome/`. Publish the `dist/` folder, including `.nojekyll`, to the `gh-pages` branch.
