# The Quiet Move

A calm, responsive chess game for two people sharing one screen.

Play online: <https://aarushcraval-netizen.github.io/chess-app/>

## Play

Select one of your pieces, then choose a highlighted legal destination. The game supports castling, en passant, promotion, check and checkmate, stalemate, threefold repetition, and the fifty-move draw rule. Use **Undo** to take back a move, **Flip board** to change the view, or **New game** to start over.

## Run locally

Open `index.html` in a browser, or start a local static server:

```sh
python3 -m http.server 8000
```

Then visit <http://localhost:8000>. The chess engine tests run with `npm test` and require only Node.js; the app itself has no package dependencies.

## Deployment

For the first deployment, open the repository's **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The session that created this repo cannot change that GitHub setting. After it's enabled, run the **Deploy to GitHub Pages** workflow once (or push to `main`); every later push to `main` deploys automatically through `.github/workflows/pages.yml`.
