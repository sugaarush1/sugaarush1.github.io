import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../site.config';

export type Section = 'engineering' | 'economics';
export type AnyPost = CollectionEntry<'engineering'> | CollectionEntry<'economics'>;

/** Prefix a site path with the configured base (needed on GitHub Pages project sites). */
export function url(path: string): string {
  if (/^(https?:|mailto:)/.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

export async function getPosts<S extends Section>(section: S): Promise<CollectionEntry<S>[]> {
  const posts = (await getCollection(section, ({ data }) => !data.draft)) as CollectionEntry<S>[];
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function postUrl(post: AnyPost): string {
  return url(`/${post.collection}/${post.id}/`);
}

export function kicker(post: AnyPost): string {
  if (post.collection === 'economics') return site.economicsCategories[post.data.category].label;
  return post.data.tags[0] ?? 'Engineering';
}

export function formatDate(d: Date, style: 'short' | 'long' = 'short'): string {
  return d.toLocaleDateString('en-US', {
    month: style === 'short' ? 'short' : 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function readingTime(body: string | undefined): string {
  const words = (body ?? '').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 220))} min read`;
}
