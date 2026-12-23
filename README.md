# Face Value

Face Value is a coin roll hunting simulation. Order rolls at the bank, crack them open at your desk, and check both sides of each coin. Keep the dates and mint marks you're missing, then return the rest to file your finds. Values and odds are simulated.

Play on [itch.io](https://austinblundell.itch.io/face-value).

## IN PROGRESS

Realistic coin 3D models

## FUTURE PLANS + IDEAS

Tweak the odds, realistic coin wear, more special Marlene offers.

## Browser edition

The root `index.html`, `game.js`, `style.css`, `assets/` and `LICENSES.txt` are the playable itch.io 0.1.0 snapshot from December 23, 2026. The original browser project was recovered after that snapshot was committed. This updates the historical availability note in CONTRIBUTING.md. Its contribution requirements remain in effect.

Edit the game in [src/](src/main.js). [SOURCE.md](SOURCE.md) explains the recovered code, subsequent ports, tests and remaining limits. The new build has a different JavaScript bundle. Keep the root copy for comparison.

## Local build

Use Python 3.8+ and a local esbuild executable (tested with 0.28.2). The build uses the included Three.js files and makes no downloads. Run these commands from the repository root.

```sh
python3 build.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local game](http://127.0.0.1:8000/) in a WebGL 2 browser. Use HTTP so the detailed Wheat assets can load. To use an executable outside PATH, pass its path as the first argument to `build.py`.

- `python3 build.py --dev` writes readable code and a source map to `dist-dev/`. Serve that directory instead of `dist/` for debugging.
- `python3 build.py --test` runs the seeded 0.1.0 regression checks before building. This option also needs Node.js (tested with 26.4.0).
- Edit [version.json](version.json) to change the version displayed on the rebuilt home screen. Rebuild after changes. Browser saves belong to the origin, so use a separate port or profile for experiments.

Both output directories are ignored. Start with an empty output directory when comparing inventories because the build leaves extra files in place.

## License and contributions

Face Value is source-available, not open source. See LICENSE for the permissions and restrictions on the project, and LICENSES.txt for the separate terms of included third-party work. See CONTRIBUTING.md before submitting a contribution.
