# STATE — updated: 2026-12-03
## Done
- Unit 1: 12 lessons ar+en, 5 interactive components, PhET + MathJax
- Lessons 1-6: full book content (OCR batches 001-0014)
- Removed 12 duplicated *-en.mdx; EN lessons now pass lang="en"
- **WelcomeOverlay component created** — first-visit overlay for ar/en homepages
- **Overlay shows on first visit only** (localStorage "physics-welcome-v1")
- **Confetti burst on CTA** (~120 particles, 1.5s, palette colors)
- **Hero greeting element** fills `data-hero-greeting` on every load
- **Accessibility**: focus trap, role=dialog, aria-modal, ESC/Skip/scrim close
- **Reduced motion**: no confetti, no entrance animation
- **Mobile responsive**: max-width 92vw, 16px input, 44px min-height buttons
- **All localStorage access in try/catch**
- **Unit tabs infrastructure** — UnitTabs, UnderConstruction, VideoEmbed components
- **Unit tabs on homepages** — 2 units (unit-1 live, unit-2 construction), tab/panel structure with slots, lang prop for i18n labels, unit.ar in / and unit.en in /en/, badge "قريبًا"/"Soon" per language
- **Regression fix** — restored tab/panel structure from 9050f90 (replaced navigation links), restored lesson listings inside slot="unit-1", restored old UnderConstruction design (yellow gradient #fefce8→#fef3c7, 2px dashed orange #f59e0b, 16px radius, 🚧 bounce icon)
- **Tab JS fixes kept** — document.querySelector('[data-unit-tabs]') instead of currentScript, hash priority over localStorage ((hashTab || savedTab)), localStorage in try/catch, prefers-reduced-motion for fadeIn/bounce
- **CSS typos fixed** — en/index.astro `font: size:` → `font-size:`, en/lessons/[slug].astro `flex-wrap;` → `flex-wrap: wrap;`
- **Video embeds** — lazy-load facade with i.ytimg.com thumbnail, click-to-load youtube-nocookie.com iframe, 16:9, full a11y, works in MDX
- **Content schema extended** — videos[] array in frontmatter (youtubeId, part, title, minutes)
- **Reduced motion support** — added @media (prefers-reduced-motion: reduce) to UnitTabs and UnderConstruction

## Next (priority)
1. Enrich lessons 7-12 with full book content (currently half size)
2. localStorage: quiz scores + lesson completion
3. Pagefind search
4. hreflang + OG tags in LessonLayout

## Known issues
- none open

## Last commit
- Unified both homepages: hero + greeting + <UnitTabs lang="ar|en"> (not self-closing) with slot="unit-1" lesson list and slot="unit-2" UnderConstruction; confirmed all hrefs use BASE_URL via prefix (no 404 on return to homepage); restored original 🚧 card design from 9050f90