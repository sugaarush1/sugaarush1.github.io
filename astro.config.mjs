// @ts-check
import { defineConfig } from 'astro/config';

// When you deploy to GitHub Pages:
//  - If your repo is named  <username>.github.io  -> keep base: '/'
//  - If your repo has any other name (e.g. "portfolio") -> set base: '/portfolio'
export default defineConfig({
  site: 'https://sugaarush1.github.io',
  base: '/',
  trailingSlash: 'ignore',
});
