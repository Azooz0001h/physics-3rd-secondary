# Physics 3rd Secondary — Agent Guide

Egyptian 3rd-secondary physics, Unit 1 (Current Electricity & Electromagnetism), 12 lessons, ar + en.
Astro 7 static + MDX. NO React, NO Tailwind, NO CSS framework. Components are .astro with inline JS.
Deploy: GitHub Actions on push to main → GitHub Pages. Don't touch dist/ or .github/workflows.

## File map
- src/content/lessons/*.mdx      → Arabic lessons (collection "lessons")
- src/content/lessons-en/*.mdx   → English lessons (collection "lessonsEn") — canonical EN source
- src/content.config.ts          → frontmatter schema (source of truth)
- src/pages/index.astro + src/pages/en/index.astro → homepages (manual i18n duplication)
- src/pages/lessons/[slug].astro + src/pages/en/lessons/[slug].astro → lesson routes
- src/layouts/LessonLayout.astro → shared layout: RTL/LTR, prev/next nav, lang switch
- src/components/ → the 5 components below
- src/utils/mathjax.ts → renderLatexToSvg (build-time)

## Frontmatter (required unless marked)
title: string, unit: string, lesson: number (1-12), duration: string ("50 min"),
prerequisites: string[], tags: string[], simulationUrl?: URL, videoScript?: bool (default true)

## Component API (all accept lang?: 'ar'|'en', default 'ar')
- InteractiveFormula: formula (LaTeX containing "="), variables: {key: {label, unit, default?}}, constantValues?: {key: value}
- InteractiveQuiz: title?, questions: [{question, options: string[], correctIndex: number, explanation?}]
- LessonSummary: title, formulas: [{name, latex, note}], concepts: [{term, definition}], keyPoints: string[]
- SimulationEmbed: src (PhET embed URL), title, height? (default 500)
- VideoScript: lessonTitle, sections: [{title, duration, content, visualCue?}], totalMinutes: number

## Rules
- Every lesson uses all 5 components. Structural template = lesson-01 (read it ONLY when writing a new lesson).
- English lessons MUST pass lang="en" to EVERY component. Arabic: omit or lang="ar".
- Math: $...$ / $$...$$ (remark-math + rehype-mathjax, rendered at build).
- InteractiveFormula runtime supports: \frac, \sqrt, ^, \times, \cdot, \pi, sin/cos (degrees).
- Keep ar/en versions structurally in sync (same sections, same components).
- Content task = edit ONE .mdx file. Never read other lessons.
- Commands: npm run dev / npm run build. Node >= 22.

## DO NOT
- Read package-lock.json, dist/, node_modules/, .astro/ (huge, zero value)
- Browse docs.astro.build unless the task is Astro config itself
- Explore the repo. AGENTS.md + STATE.md is ALL the context you need
- Update STATE.md (5 lines: done / next / issues / last commit) before finishing any task
- Read package-lock.json, dist/, node_modules/, .astro/
- Explore the repo. AGENTS.md + STATE.md is ALL the context you need