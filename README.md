# Super Fake Box

You are an egg. The kitchen is full of angry forks. Grab the Maggi bottles: each one is a point and a new weapon. Don't touch the forks, the flies, the fire, or your own disc.

![Screenshot](docs/screenshot.png)

Runs in any modern browser, on phones with touch controls, and as an Android app.

| | Keyboard | Touch |
|---|---|---|
| Move | Left / Right (or A / D) | left thumb |
| Jump, hold to jump higher | Up (or W / Space) | right thumb |
| Shoot | X (or K) | right thumb |
| Pause, mute | P, M | buttons in the corner |

## Development

Needs Node 24 or newer.

```sh
npm install
npm run dev      # play at http://localhost:5173, also reachable from a phone in the same network
npm test
npm run build    # static site in dist/
```

The build is a static site that works from any folder and offline once visited. The *Publish to GitHub Pages* workflow puts it online when started by hand. Pages has to be set to deploy from GitHub Actions once, in the repository settings.

### Android

The app is the same web build wrapped with [Capacitor](https://capacitorjs.com). CI attaches a debug APK to every run. To build it yourself, with JDK 21 and the Android SDK installed:

```sh
npm run android:apk   # android/app/build/outputs/apk/debug/app-debug.apk
```

## How it works

- `src/game` holds the rules and all game state. It never touches the browser, so the tests play it directly.
- `src/physics` is a small box physics module. Every moving thing is only checked against what it can actually hit, and shots are swept along their path.
- `src/render`, `src/input` and `src/audio` connect the game to canvas, keyboard, touch and speakers.
- `src/main.ts` ties it together: 60 fixed ticks per second, drawn at whatever rate the screen has.

Speeds are in pixels per tick, taken over from the original.

## The original

`legacy` contains the original C++/SFML version from 2017.
