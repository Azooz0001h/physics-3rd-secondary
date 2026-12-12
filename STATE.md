# STATE — updated: 2026-12-08
## Done
- Corrected Arabic language in all 12 lessons (hamza/tanween/grammar/typos: أثلاث→ثلاثة, مضخافات→مضاعفات, جداً→جدًا, يلقاها→يلاقيها, بقاء→حفظ, etc.) and removed non-Arabic artifacts.
- Merged each ar/en pair as a union: added Arabic-only content to English and English-only content to Arabic (examples, sections, simulations, quizzes, summaries, video scripts); both directions fully translated.
- Structural parity verified across all 12 pairs (headings, component counts, quiz counts, summary formulas/concepts, video sections/totalMinutes); build passes 26 pages.
- Added UpdatesBar (src/data/updates.ts + src/components/UpdatesBar.astro) above UnitTabs on both homepages: latest update with Intl.DateTimeFormat date per language, "جديد/New" badge for updates within 14 days, and expandable "كل التحديثات (N)" panel. Adding an update is one line in updates.ts.
- Fixed UpdatesBar overlap: removed `flex-wrap: wrap` from `.updates-main` so the text properly ellipsizes on narrow screens instead of the "All updates (N)" button overlapping it (both ar/en).
- **Fixed UpdatesBar empty-state crash: `sorted[0]!` → `sorted[0] ?? null` with fallback text "مفيش تحديثات منشورة لسه." / "No updates published yet." and panel hidden when no updates.**
- Added FeedbackForm (src/components/FeedbackForm.astro) in the #feedback section below UnitTabs on both homepages: optional name, type/lesson selects, required message (≥10 chars) with counter, Web3Forms JSON submission with sending/success/error states (aria-live="polite"), 60-second localStorage cooldown, and mailto fallback when WEB3FORMS_KEY is unset. "اقترح تحسين / Suggest improvement" hero button scrolls smoothly to #feedback.
- Fixed FeedbackForm bugs: form submit handler now binds to id="feedback-form" (was fb-form, causing full page reload), config JSON now rendered via set:html (no JSON.parse exception), real WEB3FORMS_KEY / OWNER_EMAIL set, cooldown constants read from config inside client script, all localStorage calls wrapped in try/catch.
- **Added email empty check in mailto path: if OWNER_EMAIL not set, redirects to GitHub Issues with pre-filled body instead of breaking mailto.**
- Added first updates entry (2026-12-06, new, explainer videos Chapter 1 parts 2 & 3, lesson 1) and updated the soon entry to "Remaining Unit 1 part videos in progress".
- AGENTS.md: added rule "Any new content (video, slides, lesson edit) MUST add a matching entry to src/data/updates.ts in the SAME commit."
- **Extracted pure logic to src/utils/updates.ts (sortUpdates, isRecent) and src/utils/feedback.ts (validateFeedback, cooldownRemaining) with unit tests in tests/ (node:test runner, npm test passes).**
- **Added PUBLIC_OWNER_EMAIL to .env.example (key stays in code per AGENTS.md — frontend-only).**
- **Created src/data/lessons.ts with 12 lessons (num, slug, title:{ar,en}, topics:{ar,en}) and wired into both homepages grouped by unit/chapter.**
- **Fixed build crash (TypeError: Cannot read properties of null reading '4' from mathjax-full BaseConfiguration.Other): root cause was $$ inside LessonSummary latex values passing bare $ to MathJax TeX parser. Fixed by removing $$ from latex values in lesson-02 EN LessonSummary, wrapping renderLatexToSvg in try/catch returning escaped raw LaTeX <code> tag, adding English consistency fixes (heading, VideoEmbed lang=en, SimulationEmbed src=_en.html, removed stray ---).**
## Next
1. Enrich lessons 7-12 further with full book detail if desired (now structurally paired).
2. localStorage: quiz scores + lesson completion.
3. Pagefind search; hreflang + OG tags in LessonLayout.
## Issues
- WEB3FORMS_KEY موجود في الكود (public key بالتصميم، وليس secret). OWNER_EMAIL نُقل إلى .env (مستبعد من git عبر .gitignore، مثال في .env.example). mailto fallback يشتغل لو المفتاح غير مضبوط أو الإيميل غير مضبوط.
## Last commit
- (uncommitted) Arabic corrections + ar/en content merge across lessons 1-12; both versions structurally identical. UpdatesBar empty-state fix, FeedbackForm mailto email guard, pure logic extraction with tests, lessons data consolidation.
