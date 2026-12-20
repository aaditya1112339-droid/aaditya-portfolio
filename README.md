# Aaditya Singh — portfolio

A swipeable 3D timeline of projects (Watch24, Spyder AI, Sarvaverse, Receipta).
Built with TanStack Start, React 19, three.js, GSAP and Tailwind CSS.

## Loading transition

The glass-shatter transition plays **once, when the page loads**. It does not replay when
you move along the timeline, and it is skipped for visitors who prefer reduced motion.
Moving between stops uses the halftone dot wipe (`HalftoneWipe` in `src/routes/index.tsx`).

## Run locally

```sh
bun install      # or: npm install
bun run dev      # or: npm run dev
```

Other scripts: `bun run build`, `bun run test`, `bun run lint`.

## Images

All images are plain files in `public/images/` (no external hosting needed):

- `watch24-*.jpg`, `spyder-*.jpg`, `sarvaverse-*.jpg`, `receipta-*.jpg` — project screenshots
- `aaditya-portrait.png` — the hero image that the 3D scene turns
  into the drifting dust hero on the first and last stops

To change or add projects, edit `src/data/portfolio.ts`.

## Deploying

This is a TanStack Start app with a server entry, so it is not a plain static site and cannot
be served as-is from GitHub Pages. Use a host that runs it (Cloudflare Workers/Pages, Vercel,
Netlify, or Lovable's Publish button). GitHub just stores the source.
