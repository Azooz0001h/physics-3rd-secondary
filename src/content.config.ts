import { defineCollection, z } from 'astro:content'
import { glob } from 'astro/loaders'

const lessonSchema = z.object({
  title: z.string(),
  unit: z.string(),
  lesson: z.number(),
  duration: z.string(),
  prerequisites: z.array(z.string()),
  tags: z.array(z.string()),
  simulationUrl: z.string().url().optional(),
  videoScript: z.boolean().default(true),
  videos: z.array(z.object({
    part: z.string(),
    youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
    title: z.string().optional(),
    minutes: z.number().optional()
  })).optional()
})

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: lessonSchema
})

const lessonsEn = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons-en' }),
  schema: lessonSchema
})

export const collections = { lessons, lessonsEn }
