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
  videoScript: z.boolean().default(true)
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
