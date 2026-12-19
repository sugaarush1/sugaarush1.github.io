import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Fields every post has (the block between the --- lines at the top of each .md file).
const common = z.object({
  title: z.string(),
  date: z.coerce.date(),
  description: z.string(),
  image: z.string(), // path inside /public, e.g. /images/my-robot.jpg
  imageAlt: z.string().optional(),
  tags: z.array(z.string()).default([]),
  links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  draft: z.boolean().default(false), // true = hidden from the site
});

const engineering = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/engineering' }),
  schema: common,
});

const economics = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/economics' }),
  schema: common.extend({
    // technical = Technical Projects, thesis = Theses & Write-ups
    category: z.enum(['technical', 'thesis']),
    ticker: z.string().optional(),
  }),
});

export const collections = { engineering, economics };
