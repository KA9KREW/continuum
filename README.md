# Continuum

A real-time galaxy on one shared seed. The clock does not stop when a commander leaves the seat. This repository is the playable client: flight, a home colony, and the simulation rules for research, colonies, fittings, combat, and standings.

Placeholder meshes are intentional. The rules are the game.

## Run locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173/

## Tests and a production build

```bash
npm test
npm run build
npm run preview
```

The local preview is http://127.0.0.1:4173/

## GitHub Pages

The deployed client is https://ka9krew.github.io/continuum/

Pushes to `main` publish through GitHub Actions. The site is served from `/continuum/`.
