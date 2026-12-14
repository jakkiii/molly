# Molly 🐾

A desktop pet based on Molly, a brown tabby Maine Coon. She sits at her own little keyboard
and copies what you do. She's drawn as a doodle: marker outlines over color that's slightly
off the lines, and lines that wobble a little all the time, like hand-drawn animation.

- **Copies your typing:** her paw presses the same key on her keyboard, the key flashes,
  and a doodled keycap with that letter pops up, jiggles and floats away. It's the same color
  as the key you pressed on her keyboard.
- **Copies your mouse:** her mouse (the round puck on your left) moves and clicks with yours,
  and her eyes follow your pointer.
- **Her keyboard faces her, not you:** you're looking at it from across the desk, so it's backwards.
- **Idle moods:** after 20 seconds she zones out, and after a minute she falls asleep.
- **Pats:** click her head, or rub your pointer back and forth over it, and she purrs. Click her body and she meows.

## Controls

| What | How |
| --- | --- |
| Open the menu | Right-click Molly, click her icon in the system tray (check the **^** arrow by the clock), or press **Ctrl+Alt+M**. If another app already uses that, it's **Ctrl+Shift+Alt+M**, then **Ctrl+Alt+K**. The menu shows which one works under Molly's name. Click anywhere else or press **Esc** to close it. |
| Move her | Drag her body |
| Resize | Hold **Ctrl** and scroll over her, press **Ctrl+Alt+=** / **Ctrl+Alt+-** anywhere, or use the **Size** slider in the menu |
| Peek mode | **Ctrl+Alt+H**, or **Peek** in the menu. She ducks down behind the taskbar so only the top half of her head shows. Her eyes still follow you, and her ears twitch when you type. Press it again to bring her back up. |

The menu is a panel that opens beside Molly, drawn in her doodle style:

- **Top buttons:** Peek, Lock (clicks pass through her), Meow, and Hide/Show.
- **Look:** size and see-through sliders, 14 cats to choose from (brown, ginger, cream, silver and
  Russian blue tabbies, smoky black, snow white, tuxedo, orange & white, calico, tortoiseshell,
  Siamese, Ragdoll and a fantasy lilac), plus eye, keyboard and mouse colors (including Purple and
  an all-purple Grape).
- **Sound:** the sound settings described below.
- **More:** floating keys, wobbly lines, a typed-letters bubble, a green-screen background, staying
  above fullscreen apps, starting with your computer, reset position, what Molly can see, and Quit.

Right-clicking the tray icon gives a small backup menu (open the menu, hide/show Molly, quit).

## Sounds

On the **Sound** tab there's a switch for all sounds, plus three separate volume sliders, each with
a ▶ test button:

- **Cat:** meows and purrs. Meow voice: kitten, Molly or big cat. Purr: soft or deep.
- **Keyboard:** typing taps.
- **Mouse:** clicks. Click sound: soft, pop, tick or off.

The folder button next to each sound lets you use your own file, like a recording of the real Molly
(mp3, wav, ogg, m4a and more, up to 5 MB). Molly keeps a copy of the file, so it still works if
you move or delete the original. Picking any sound plays a preview.

## Running it while developing

You need [Node.js](https://nodejs.org/) 18 or newer.

```
git clone https://github.com/jakkiii/molly.git
cd molly
npm install
npm start
```

## Building it for other laptops

| Command | Output (in `dist/`) | Notes |
| --- | --- | --- |
| `npm run dist` | `Molly Setup 0.1.0.exe` (installer) and `Molly 0.1.0.exe` (portable, no install) | Build on Windows |
| `npm run dist:mac` | `.dmg` | Must be built on a Mac |
| `npm run dist:linux` | `.AppImage` | Build on Linux |

**First run on another PC:** the app isn't code-signed, so Windows SmartScreen will say
"Windows protected your PC". Click **More info → Run anyway**.

**Mac:** the first time, right-click the app and choose **Open**. Then allow Molly in
System Settings → Privacy & Security → **Accessibility** and **Input Monitoring**, and restart her.

**Linux:** copying your typing works on X11 sessions. Wayland blocks apps from seeing global key presses.

## Privacy

To copy you, Molly has to notice every key press. That's the same kind of access a keylogger has.
She only uses which key was pressed to move her paw and show the floating keycap. Keys are never
written to disk, and the app has no network code at all. Floating keys are visible on screen for
about a second, so turn them off (or use peek mode) while screen-sharing if you type passwords.

## Where things live

- `src/main.js`: the windows, global keyboard and mouse hooks, shortcuts, peek mode, the menu panel and tray, custom sounds
- `src/keymap.js`: maps key codes onto Molly's 65% keyboard
- `renderer/index.html` + `style.css`: Molly's drawing (SVG). Colors are CSS variables.
- `renderer/pet.js`: the animation: the perspective keyboard, paws, eyes, moods, pats, dragging
- `renderer/palettes.js`: coat, eye, keyboard and mouse colors (shared by Molly, the menu and main.js)
- `renderer/menu.html` + `menu.css` + `menu.js`, `src/menu-preload.js`: the menu panel
- `renderer/sound.js`: synthesized key taps, clicks, meows, purrs and chirps, plus your own sound files, each group with its own volume
- `src/icon.js`: draws the tray and app icon (`npm run icon` regenerates `build/icon.png`)
- `design-mockups/`: the style option boards (not part of the app)
