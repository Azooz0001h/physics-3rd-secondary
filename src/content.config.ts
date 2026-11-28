import { defineCollection, z } from 'astro:content'
import { glob, file } from 'astro/loaders'

const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    unit: z.string(),
    lesson: z.number(),
    duration: z.string(),
    prerequisites: z.array(z.string()),
    tags: z.array(z.string()),
    simulationUrl: z.string().url().optional(),
    videoScript: z.boolean().default(true)
  })
})

export const collections = { lessons }