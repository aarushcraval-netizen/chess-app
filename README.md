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

Every push to `main` deploys the static site to GitHub Pages through `.github/workflows/pages.yml`.
