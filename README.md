# 🐾 Pawtopia — Adopt & Raise Pets

A cozy 3D pet-raising game built for **CrazyGames**. Hatch eggs, care for your pets until they grow up, fuse them into glowing versions, decorate your house and explore an island town. The CrazyGames HTML5 SDK v3 is integrated.

Everything is procedural: every pet, building, prop, sound effect and song is generated in code. The game downloads no asset files apart from the font, so it loads in a second or two.

## Quick start

```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # production build -> dist/
npm run zip        # single-file crazygames-upload/index.html + zip
```

## Uploading to CrazyGames

Everything for the submission is in **[`crazygames-upload/`](crazygames-upload/)**:

- `index.html`: the whole game in a single file, with JS, CSS and fonts embedded and no `assets/` folder
- `pawtopia-crazygames.zip`: the same `index.html`, zipped
- `videos/`: 18-second preview videos, landscape 1920×1080 (16:9) and portrait 1080×1620 (2:3)
- `covers/`: landscape 1920×1080, portrait 800×1200 and square 800×800
- `listing.md`: the description, controls text and submission-form answers

`npm run zip` rebuilds both (`scripts/build-single.mjs`). In the submission form, set **"Does your game save progress?" → Yes**. Otherwise CrazyGames disables the Data module that the save system uses.

### SDK integration (`src/sdk.js`)

| Feature | Where |
|---|---|
| `SDK.init()` + `environment` | `sdk.init()` at boot |
| `loadingStart()` / `loadingStop()` | Around world generation in `main.js` |
| `gameplayStart()` / `gameplayStop()` | Start of play; stopped while any menu, the hatch cinematic or an ad is open |
| `happytime()` | Legendary/Ultra-Rare hatches, level ups, glow fusions, wheel jackpot |
| Midgame ads | Only at natural breaks: teleporting via the map, entering your house, after a hatch celebration (from the 3rd hatch on). Our own 3.5-minute cooldown and a 2.5-minute grace period at session start apply on top of CrazyGames' own pacing |
| Rewarded ads | 2× coins for 10 minutes, +5 free gems (5 per day), double the daily login reward, extra wheel spins (5 per day), instant egg hatch (once per egg), new trader stock, ×3 offline earnings |
| Audio | Muted during ads; follows `settings.muteAudio` and its change listener |
| Data module | Progress is saved **only** through `SDK.data` on CrazyGames. It syncs to the cloud for logged-in players, and CrazyGames keeps guest saves itself. An older browser-storage save is migrated into it once. Plain `localStorage` is used only when the SDK is absent (local dev, artifact build) or the Data module is disabled |
| User module | A fresh save uses the player's CrazyGames username as their in-game name |

The game also runs without the SDK, for example offline or in local dev. When the SDK is missing, rewarded ads are simulated so every flow can be tested.

## Game design

**Core loop.** Your egg or pet shows needs (tasks) every 20–35 seconds, such as Hungry, Sleepy, School, Camping or Beach Day. Glowing arrows guide you to the right place in town. Each finished task earns coins and XP and grows the pet. Coins buy new eggs, and every egg is a gamble on rarity. New pets bring more tasks.

**Long-term goals**
- 61 original species across 7 eggs, in 5 rarities (Common → Legendary)
- 6 growth stages from Baby to Majestic
- Fuse 4 Majestic pets into a **Glow** pet, then 4 Glow pets into a rainbow **Prism** pet
- Saddle and Wing potions let you ride your pet, or fly it around the island through Sky Rings
- Your own house, with 30+ furniture pieces, wallpapers, floors and 3 house sizes. Useful furniture (beds, baths, food bowls) completes pet tasks
- Trading with 3 NPC traders, each with a different personality and stock that rotates
- A Pet Journal collection book, with bonus gems for completing each egg's set
- 30 hidden Star Shards, 24 achievements and a player level that unlocks more eggs and pet slots

### Engagement design (and why)

These are standard retention mechanics, used in a kid-friendly way. There is no real-money spending and no fake scarcity.

| Mechanic | Psychology |
|---|---|
| Egg rarity reveal with anticipation, tap-to-crack, a rarity flash and a "NEW!" badge | Variable-ratio reward, the strongest habit loop |
| Pity timer (guaranteed Legendary every 40 hatches) and a guaranteed Rare+ starter | Keeps the variable reward from feeling unfair |
| Tasks appear on a steady rhythm, each with its own reward | Short feedback loops; there is always a next small goal |
| Growth bars, "1 more task to grow up!" and level XP bars | Goal-gradient effect: effort speeds up near the finish |
| Pet Journal silhouettes and egg-set rewards | Zeigarnik effect: unfinished collections nag |
| Daily login calendar with a streak, daily quests and a bonus chest, and a daily "Lucky Egg" | Appointment mechanics and a reason to return tomorrow |
| Free wheel spin every 3 hours, gift drops every few minutes | Session pacing and surprise rewards |
| Coins fly to the counter, confetti, sounds, pets bounce and show hearts | Juicy feedback makes every action feel rewarding |
| NPCs riding and flying rare glowing pets | Aspiration and social proof |
| Offline earnings ("your pets found coins!") | Turns returning into a reward |
| Onboarding that drops you straight into play, with an egg that hatches within about a minute | Fast first reward. There are no menus before gameplay |

## Controls

| Action | Desktop | Mobile |
|---|---|---|
| Move | WASD / arrows | Left joystick |
| Camera | Drag with the mouse, wheel to zoom | Drag the screen, pinch to zoom |
| Jump / fly up | Space | ⬆️ button |
| Fly down | Shift / C | ⬇️ button |
| Interact | E | Tap the prompt |
| Throw toy | Q | 🎾 button |
| Board / scooter | F | Gear button |
| Ride or fly your pet | G | Ride button on the pet card |
| Pet your pet | Click it | Tap it |

## Project structure

```
src/
  main.js            boot, CrazyGames lifecycle, main loop, glue
  sdk.js             CrazyGames SDK v3 wrapper (safe fallbacks)
  save.js            save data (SDK data module + localStorage)
  audio.js           synthesized SFX + generative music
  data/              pets, eggs, items, furniture, quests, achievements
  gfx/               static batcher, sky/day-night, water, thumbnail renderer
  world/             terrain, buildings, props, town layout, navigation (A*)
  models/            procedural pets, eggs, avatars, hats, furniture
  game/              player, pets, tasks, hatching, house, NPCs, trading, quests, fx
  ui/                HUD, panels, modal framework, styles
```
