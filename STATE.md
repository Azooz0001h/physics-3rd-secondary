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

## Next (priority)
1. Enrich lessons 7-12 with full book content (currently half size)
2. localStorage: quiz scores + lesson completion
3. Pagefind search
4. hreflang + OG tags in LessonLayout

## Known issues
- none open

## Last commit
- Added WelcomeOverlay component and integrated into both homepages