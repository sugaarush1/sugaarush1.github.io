# Portfolio

Personal site with two sections — **Engineering** and **Economics** (Technical Projects, Theses & Write-ups).
Built with [Astro](https://astro.build); hosted free on GitHub Pages.

## Add a post from a Word document (easiest)

1. Write the article in Word (or Google Docs → File → Download → .docx):
   - **Title** style for the first line → the post title
   - **Subtitle** style for the line under it (optional) → the description on the card
   - A picture right after that (optional) → the card / header image
   - **Heading 1** / **Heading 2** for section titles
   - Pictures on their own line between paragraphs, wherever you want them
   - **Caption** style (References → Insert Caption) for a caption under a picture
   - Bullets, numbering, bold, italics, links, tables and the **Quote** style all carry over
2. Save the .docx into the `drafts/` folder.
3. Run `npm run import` and answer the questions (Engineering or Economics, and the economics category).
4. Open the new file in `src/content/...`, check the description and add tags.
5. Preview with `npm run dev`, then commit and push.

To update a post later, edit the Word doc and import it again. Say yes when asked to replace the post.

Notes: fonts, colours and page layout from Word aren't kept, because the site applies its own design.
Shapes and SmartArt drawn inside Word aren't pictures, so they get dropped. Right-click → Save as Picture, then insert the PNG instead.
Large images are resized automatically.

## Add a post by hand

1. Put your image in `public/images/` (e.g. `public/images/my-robot.jpg`). Landscape images (around 16:10) look best.
2. Copy a template from `templates/` into:
   - `src/content/engineering/` for engineering projects, or
   - `src/content/economics/` for economics posts (set `category: technical` or `category: thesis`).
3. Rename the file — the filename becomes the URL (`my-robot.md` → `/engineering/my-robot/`).
4. Fill in the fields at the top and write the article below in Markdown.
   To put a picture in the middle of the text, add `![description](/images/photo.jpg)` on its own line,
   and optionally `<p class="caption">Figure 1: ...</p>` right under it.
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
| `drafts/` | Word docs to import (stay on your computer, never uploaded) |
| `scripts/import-docx.mjs` | The Word → post importer |
| `public/images/` | Images |
| `src/site.config.ts` | Name, intro, links, section descriptions |
| `src/styles/global.css` | Colours, fonts, layout |
| `src/pages/` | Page routes |
| `src/components/`, `src/layouts/` | Card, feed, header, article layout |
