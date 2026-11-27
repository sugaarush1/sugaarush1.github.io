# Portfolio

Personal site with two sections — **Engineering** and **Finance** (Technical Projects, Theses & Write-ups).
Built with [Astro](https://astro.build); hosted free on GitHub Pages.

## Add a new post

1. Put your image in `public/images/` (e.g. `public/images/my-robot.jpg`). Landscape images (around 16:10) look best.
2. Copy a template from `templates/` into:
   - `src/content/engineering/` for engineering projects, or
   - `src/content/finance/` for finance posts (set `category: technical` or `category: thesis`).
3. Rename the file — the filename becomes the URL (`my-robot.md` → `/engineering/my-robot/`).
4. Fill in the fields at the top and write the article below in Markdown.
5. Commit and push. The site rebuilds automatically in about a minute.

Cards are sorted by `date`, newest first. Set `draft: true` to hide a post.

## Edit your name, intro and links

Everything lives in `src/site.config.ts`.

## Preview locally

```
npm install
npm run dev
```

Then open http://localhost:4321.

## First-time deploy to GitHub Pages

1. Create a GitHub repo. Naming it `<username>.github.io` gives you the URL `https://<username>.github.io`.
2. In `astro.config.mjs`, set `site` to your URL. If the repo has any other name, also set `base: '/<repo-name>'`.
3. Push this folder to the repo's `main` branch.
4. On GitHub: **Settings → Pages → Source: GitHub Actions**.

## Where things are

| Path | What it is |
| --- | --- |
| `src/content/` | Your posts (Markdown) |
| `public/images/` | Images |
| `src/site.config.ts` | Name, intro, links, section descriptions |
| `src/styles/global.css` | Colours, fonts, layout |
| `src/pages/` | Page routes |
| `src/components/`, `src/layouts/` | Card, feed, header, article layout |
