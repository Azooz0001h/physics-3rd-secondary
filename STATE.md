# STATE — updated: 2026-11-30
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
- **Unit tabs on homepages** — 2 units (unit-1 live, unit-2 construction), navigation links (not client-side tabs), a11y: standard link behavior, lang prop for i18n labels, language-specific unit-1 paths (/unit-1 ar, /en/unit-1 en)
- **Unit 1 dedicated pages** — `/unit-1` (ar) + `/en/unit-1` (en) with all 12 lessons across 4 chapters, back-to-home link returning to tabs page
- **Video embeds** — lazy-load facade with i.ytimg.com thumbnail, click-to-load youtube-nocookie.com iframe, 16:9, full a11y, works in MDX
- **Content schema extended** — videos[] array in frontmatter (youtubeId, part, title, minutes)
- **Fixed UnitTabs** — replaced currentScript with querySelector, localStorage read in try/catch, hash priority over saved tab, added lang prop for i18n tab labels
- **Fixed VideoEmbed** — removed currentScript, now uses querySelectorAll to handle multiple video embeds per page
- **Reduced motion support** — added @media (prefers-reduced-motion: reduce) to UnitTabs and UnderConstruction
- **UnderConstruction redesigned** — green gradient theme, animated badge + icon, cooler visual design

## Next (priority)
1. Enrich lessons 7-12 with full book content (currently half size)
2. localStorage: quiz scores + lesson completion
3. Pagefind search
4. hreflang + OG tags in LessonLayout

## Known issues
- none open

## Last commit
- Fixed unit tab language routing (ar→/unit-1, en→/en/unit-1), added back-to-home links, redesigned UnderConstruction with green gradient theme