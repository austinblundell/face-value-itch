# Browser source and release history

## Recovered baseline

The December 16, 2026 browser project supplied the 17 original modules in `src/`, the mintage and note-run tables in `data/`, and the Three.js files and MIT notice in `vendor/three/`. The two JSON tables are unchanged. Whitespace-only cleanups affect props.js, HDRLoader.js and three.core.js. The application modules include the edits below. The original project predates the public itch.io snapshot.

Before porting, bundling the untouched modules and data with esbuild 0.28.2 reproduced the original browser JavaScript byte for byte. The original recipe bundled `src/main.js` as an ES2022 IIFE with minification, inline legal comments, and local aliases for Three.js and its addons. The new [build script](build.py) retains those settings, loads shader files as text, and assembles an independent playable directory.

| Reference | SHA-256 |
| --- | --- |
| December 16 baseline game.js | `1e3726d6b0b194523140edba8c4f642b22386e7e7424edc7d22e97d65f297184` |
| December 23 itch.io 0.1.0 HTML5 ZIP | `6ea65d23a2ee6fc9c0c163081b01cd7f2068480be44082538fd27f3fc0d404f2` |
| Shipped game.js at the repository root | `2427bcd341844dbc1965e609b4e46c1e048967d7afc9e575f148466b464ab1b5` |

## Later changes

The historical build scripts applied edits to compiled JavaScript. A source map from the verified baseline located those edits in the original modules. Readable functions and shader text inserted by the patches were checked against the shipped script, split into files, and connected through imports and explicit parameters. The build does not read or patch the root `game.js`.

| Release work | Where to edit |
| --- | --- |
| Album shelf, books, slots, manual placement and automatic collection of missing issues | `src/house.js`, `cabinet.js`, `book.js`, `catalogue.js`, `slots.js`, `placement.js`, `hunt.js` and the desk and menu callbacks |
| Deterministic circulated finishes, wear shaders, album lighting and descriptions | `src/finish.js`, `coins.js`, `cover.js`, `describe.js` |
| Compass date and mint position, customer-wrapped dollar correction, fictional Prairie & Main scrip and branch labels | `src/faces.js`, `odds.js`, `scrip.js`, `cash.js`, `notes.js`, `describe.js` |
| Teller playback and mouth cues, voice setting, removal of the continuous bank noise loop | `src/bank.js`, `audio.js`, `save.js`, `main.js` and the shipped player and cast in `assets/voices/` |
| Wheat and steel cent mesh, rim, wear, nearby row, photo and inspection paths | `src/wheat.js`, `src/wheat/`, `coins.js`, `desk.js`, `placement.js` and the packed `assets/wheat/` |
| Menu, keyboard focus, credits and version | `src/ui.js`, `main.js`, `LICENSES.txt` and `version.json`. The web version was copied from the release manifest used by the itch build. |

The shipped HTML, styles, credits and packed assets are shared build inputs. The earlier project's superseded art and release-independent tools are excluded. This tree does not regenerate the original models, textures, fonts, speech recordings or historical data tables from raw materials. It needs no private project or external patch directory.

## Verification and limits

The root snapshot matched all 97 files in the release ZIP. A clean source build produced the same inventory and 96 identical files. Rebundling the integrated modules changes JavaScript ordering, symbol names and constant folding. The shipped script remains the reference for 0.1.0.

[Regression tests](tests/regression.js) use SHA-256 digests computed from the shipped functions for fixed inputs. They compare issue pools and placements, rolls, finishes, captions, values, album layouts, automatic selection and serial-number generation. The sample covers 1,983 issue records, 6,000 rolls across six denominations, 2,000 additional customer-wrapped dollar rolls and 14,000 notes. Run with the tested Node version when investigating numerical differences. A changed digest calls for review against the reference.

Separate offline Chromium checks used isolated saves and local responses. They exercised the menu and version at four viewport sizes, ordering, turning and keeping coins and notes, automatic search, album filing, reloading and decoding 265 voice clips. The Wheat check covered 138 issues, the 1955 doubled die, the full mesh, 4K detail, nearby coins and switching designs. Nine coin shader sources submitted to WebGL matched the reference after whitespace normalization.

The browser checks are separate from the command-line regression tests. These are sampled comparisons. Exact JavaScript reproduction, pixel and audio equivalence across devices, every save path and a live-host deployment have not been verified.
