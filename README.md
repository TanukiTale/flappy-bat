# Flappy Bat

A static HTML5 Canvas game (vanilla JS, no bundler required) designed to run locally, on GitHub Pages, and as an installable Progressive Web App (PWA).

## Asset Placement
Put your PNG/WAV files in these relative paths:

- `assets/sprites/bat_up.png`
- `assets/sprites/bat_mid.png`
- `assets/sprites/bat_down.png`
- Optional powerup bat sprites:
  - `assets/sprites/bat_armor_up.png`
  - `assets/sprites/bat_armor_mid.png`
  - `assets/sprites/bat_armor_down.png`
- `assets/sprites/bat_crash.png` (optional grounded crash pose)
- `assets/obstacles/spider.png`
- `assets/obstacles/barn_roof.png`
- `assets/backgrounds/sky_loop.png`
- `assets/backgrounds/title_screen.png` (title menu art)
- Optional audio: `assets/sfx/title_loop.mp3`, `assets/sfx/gameplay_loop.mp3`, `assets/sfx/power_mode_loop.mp3`, `assets/sfx/flap.wav`, `assets/sfx/score.wav`, `assets/sfx/hit.wav`, `assets/sfx/powerup.wav`

If files are missing, the game falls back to placeholder drawing and silent audio handling.

## Run Locally (Warp)
Use a local server (not `file://`):

```bash
python3 -m http.server 5173
```

Then open `http://127.0.0.1:5173`.

Alternative:

```bash
npx serve
```

## Deploy to GitHub Pages
- Push this project to your GitHub repo.
- In GitHub repo settings, enable Pages and select your deployment branch/folder.
- This project uses **relative paths only**, so it works from a Pages subpath (for example `https://user.github.io/repo-name/`).

## PWA Install
- The app includes `manifest.webmanifest` and `service-worker.js`.
- Open the deployed site in Chrome/Edge/Safari on phone.
- Use browser install options (for example, Add to Home Screen / Install app).
- After first load, core files are cached for faster repeat loads and basic offline support.

## Tuning Constants
Adjust constants in `src/game.js`:

- `TUNING.gravity`
- `TUNING.flapImpulse`
- `TUNING.maxFallSpeed`
- `TUNING.gapSize`
- `TUNING.obstacleSpeed`
- `TUNING.spawnIntervalMs`
