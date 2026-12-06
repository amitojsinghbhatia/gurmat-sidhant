import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const chapterSchema = z.object({
  title: z.string(),
  bookTitle: z.string().optional(),
  bookSlug: z.string().optional(),
  author: z.string().optional(),
  slug: z.string().optional(),
  legacyPath: z.string().optional(),
  lang: z.enum(['pa', 'hi']).optional(),
  order: z.coerce.number().default(99),
  panna: z.string().optional(),
  summary: z.string().optional(),
  visibility: z.enum(['public', 'private']).default('public'),
});

const pa = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pa' }),
  schema: chapterSchema,
});

const hi = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/hi' }),
  schema: chapterSchema,
});

export const collections = { pa, hi };
