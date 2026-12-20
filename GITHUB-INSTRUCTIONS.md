# Aaditya Singh portfolio

Glass shattering plays once per full page load. Timeline navigation keeps the original dot wipe without replaying the glass effect. Reduced-motion visitors skip glass shattering.

## Run locally

Install Bun, then open a terminal in this extracted folder:

```sh
bun install
bun run dev
```

## Push to a new, empty GitHub repository

Create an empty repository on GitHub without a README, license, or .gitignore. Replace the URL below with your repository URL:

```sh
git init
git add .
git commit -m "Add portfolio with loading-only glass transition"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

This source archive excludes repository history, dependencies, and generated build output. All images are included in `public/images/`. GitHub stores the source; publishing the website is separate. This TanStack Start app is not a plain static GitHub Pages site.

## Before you push

- `public/images/` already contains every screenshot and the cut-out portrait, so nothing else needs to be added.
- Run `bun install && bun run dev` once to check the site locally, then `bun run test`.
- `node_modules`, `dist` and `.output` are ignored by `.gitignore`, so they will not be committed.
