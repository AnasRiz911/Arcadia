<p align="center"><img src="docs/images/logo.svg" alt="Arcadia logo" width="120"></p>

# Arcadia

**Free mini-games for the web and Android.** Twelve games, no ads, no tracking.

- **Play on the web:** <https://anasriz911.github.io/Arcadia/> (GitHub Pages, from the `site/` folder)
- **Android app:** download the APK from [Releases](https://github.com/AnasRiz911/Arcadia/releases/latest). Material 3 Expressive, spring animations, floating pill dock, favourites, settings, update check and bug report.

## Games
2048 · Snake · Memory Match · Tic Tac Toe (vs AI) · Whack-a-Mole · Flap · Minesweeper · Connect Four (vs AI) · Breakout · Simon · Blocks · **Arcadia Wilds** (3D open world)

## How it is built
The games are plain HTML/JS in `site/`. The same folder is published as the website and bundled into the app, so web and app always match. Pushing to `main` builds the APK (bump `version.properties` and add a `CHANGELOG.md` entry); changes in `site/` redeploy the website.

**Enable the website once:** repository Settings → Pages → Source: *GitHub Actions* (the repository must be public for free GitHub Pages).

**Signing:** add repository secrets `KEYSTORE_B64` and `KEY_PASS` to sign with your own key; without them the APK uses a debug key.

## Developer
**Anas Rizwan** · [@AnasRiz911](https://github.com/AnasRiz911) · [anasrizz@proton.me](mailto:anasrizz@proton.me)

## Legal
MIT licence ([LICENSE](LICENSE)). See [PRIVACY.md](PRIVACY.md). Provided "as is" without warranty. Copyright © 2026 Anas Rizwan.
