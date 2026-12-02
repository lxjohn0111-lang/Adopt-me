# CrazyGames upload kit – Pawtopia

Everything needed for the CrazyGames Developer Portal submission.

| File | What it is | Spec |
|---|---|---|
| `index.html` | **The whole game in one file**: JS, CSS and fonts are embedded, so there's no `assets/` folder. Only the CrazyGames SDK script is loaded from CrazyGames | HTML5, CrazyGames SDK v3, ~940 KB |
| `pawtopia-crazygames.zip` | The same `index.html`, zipped (the zip contains only that one file) | ~240 KB |
| `videos/pawtopia-landscape-1920x1080.mp4` | Landscape preview video | 1920×1080 (16:9), 18 s, 30 fps, H.264, silent |
| `videos/pawtopia-portrait-1080x1620.mp4` | Portrait preview video | 1080×1620 (2:3), 18 s, 30 fps, H.264, silent |
| `covers/cover-landscape-1920x1080.png` | Landscape cover | 1920×1080 |
| `covers/cover-portrait-800x1200.png` | Portrait cover | 800×1200 |
| `covers/cover-square-800x800.png` | Square cover | 800×800 |
| `listing.md` | Description, controls and submission-form answers | copy & paste |

The videos are real-speed gameplay (no fast-forward), recorded frame by frame from the game itself.

## Submission checklist

1. Upload `pawtopia-crazygames.zip` (or `index.html` directly) as an HTML5 game.
2. In the form, set **"Does your game save progress?" → Yes**. Progress is stored with the CrazyGames Data module, which is disabled if this is off (the game then falls back to browser storage only).
3. Mobile: the game supports both landscape and portrait.
4. Paste the description and controls from `listing.md`.
5. Upload the two videos and three covers.
6. Run the portal's SDK test / QA preview: check the loading bar, ads (rewarded buttons such as "2x Coins" and "Hatch now") and that progress survives a reload.

## Rebuilding the zip

```bash
npm install
npm run zip      # builds the single-file crazygames-upload/index.html and pawtopia-crazygames.zip
```
