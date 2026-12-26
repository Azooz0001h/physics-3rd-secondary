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
- src/pages/story/chapter-01.astro + src/pages/en/story/chapter-01.astro → 12-page illustrated story reader (ar/en)
- src/components/StoryEntry.astro → "Illustrated Story" entry card on both homepages, placed between `<UpdatesBar>` and `<UnitTabs>` (above the unit tabs)
- src/components/HeroBackdrop.astro → decorative inline SVG circuit motif behind the homepage `<header class="hero">` (no props; `aria-hidden`, `pointer-events:none`, `stroke: var(--primary)`, opacity .07 light / .10 dark)
- src/components/Lightbox.astro → site-wide zoomable image overlay (zoom/pan/pinch), included ONCE from `LessonLayout.astro` so homepages, lessons and story readers all share it
- src/data/story.ts → storyPages metadata (n, src800, src1600, w=1600, h=842, captionAr/En) for the 12 story pages
- assets-src/story-originals/ → 12 source story JPGs (page-01.jpg … page-12.jpg), NOT published; re-export source only
- scripts/optimize-story.mjs → ffmpeg/libwebp pipeline: reads assets-src story originals, writes page-NN-800.webp (≤300KB) + page-NN-1600.webp (≤700KB) to public/images/chapter-01-story/, q72 → q65 → q60 retries, prints size table
- src/layouts/LessonLayout.astro → shared layout: RTL/LTR, prev/next nav, lang switch, SEO, theme init, mounts SearchBox, sticky lesson TOC
- src/components/ → components below (incl. SearchBox, Figure)
- public/images/<lesson-slug>/ → lesson figures (use with Figure component)
- public/images/chapter-01/ → Chapter 1 per-section visual catalog: 17 SVG diagrams (current-flow, potential-hill, direction-loop, resistance-factors, ohm-vi-graph, temp-lattice, series-circuit, parallel-circuit, compound-circuit, closed-circuit-emf, terminal-voltage-cases, kirchhoff-junction, kirchhoff-loop, sign-convention, worked-example-01/02/03) + portraits (portrait-ampere/volta/kirchhoff .jpg from Wikimedia Commons, portrait-ohm.svg)
- public/images/chapter-01-story/ → Chapter 1 story WebP pairs `page-NN-800.webp` + `page-NN-1600.webp` (natural numeric order, lowercase/kebab dir, no spaces; never serve JPGs; dimensions in `src/data/story.ts`)
- src/styles/theme.css → all colour tokens (:root light + [data-theme="dark"]), imported by LessonLayout
- src/data/units.ts / lessons.ts / updates.ts → units tabs, homepage lesson cards, updates feed
- tests/*.test.mjs → node:test suite for src/utils/*.ts
- src/utils/mathjax.ts → renderLatexToSvg (build-time)
- src/utils/progress.ts → localStorage progress helpers (physics-progress / physics-last-lesson)

## Frontmatter (required unless marked)
title: string, unit: string, lesson: number (1-12),
prerequisites: string[], tags: string[], simulationUrl?: URL, videoScript?: bool (default true),
videos?: array of { part: string, youtubeId: string (11 chars), title?: string, minutes?: number }

## Component API (all accept lang?: 'ar'|'en', default 'ar')
- InteractiveFormula: formula (LaTeX containing "="), variables: {key: {label, unit, default?}}, constantValues?: {key: value}; renders a copy-LaTeX button (original `formula` prop)
- InteractiveQuiz: title?, questions: [{question, options: string[], correctIndex: number, explanation?}]; saves the finished score for the current lesson ID and dispatches `quiz-finished` with `{ lessonId, score, total }`
- LessonSummary: title, formulas: [{name, latex, note}], concepts: [{term, definition}], keyPoints: string[]; one copy-LaTeX button per formula (original `latex` prop)
- SimulationEmbed: src (PhET embed URL), title, height? (default 500)
- VideoScript: lessonTitle, sections: [{title, duration, content, visualCue?}], totalMinutes: number
- VideoEmbed: youtubeId (string), title (string), lang?: 'ar'|'en', minutes?: number; facade img uses the highest-quality thumbnail chain stored as `data-srcs` JSON (see Videos rules) with 1280×720 `object-fit: cover`, decorative `alt=""`, lazy/async loading.
- UnitTabs: no props (reads from src/data/units.ts)
- UnderConstruction: lang: 'ar'|'en'
- SearchBox: lang?: 'ar'|'en', variant?: 'header' | 'hero' (lazy-loads Pagefind UI from `${BASE_URL}pagefind/`, no props needed for indexing)
- Figure: src, alt (required), caption?, size?: 'full' | 'half' | 'third' (default 'full'), align?: 'center' | 'start' | 'end' (default 'center'), width?, height?; base-path-safe `<figure>` with lazy image and caption, `clear: both` own-row block (no floats), collapses to full-width below 640px; img gets `class="zoomable"` + `tabindex="0"` + `cursor: zoom-in` so clicking opens the Lightbox
- StoryEntry: lang?: 'ar'|'en'; gradient-bordered book-icon card linking to `/story/chapter-01` (en: `/en/story/chapter-01`), with a lazy 96×128 cover thumbnail (`story-cover`, first flex child, `src` from `storyPages[0].src800` under base path; 72×96 ≤640px), 12-page badge, bilingual title/subtitle (subtitle hidden ≤640px) and RTL-flipped logical-end arrow; sits between UpdatesBar and UnitTabs on both homepages
- Lightbox: lang?: 'ar'|'en' (labels; defaults ar). No props needed from pages. Delegated `document` click (and Enter/Space on focused `img.zoomable`) opens `[data-lightbox]` with the img alt caption and src from `data-full` when present (crisp 1600w story zoom), else `currentSrc`/`src`.

- public/logo.webp + public/logo.png + public/favicon-logo.png → Physics Orbit brand mark: 44px header logo next to site title on all pages, 36px ≤768px, PNG favicon/apple-touch-icon (optimized from the source logo, no new colors/tokens).

## Build & Search
- `npm run build` = `astro build && pagefind --site dist` (pagefind is the only devDependency for search; output in dist/pagefind/).
- Indexing: only lesson pages have `data-pagefind-body` (on `<article>` in LessonLayout when `!isHome`); homepages and all chrome/nav/footer/header/feedback updates carry `data-pagefind-ignore`.
- Pagefind auto-detects language from `<html lang>` (ar/en); SearchBox passes matching translations and a base-path-prefixed `bundlePath` + `baseUrl` so results work under `/physics-3rd-secondary/`.
- Search UI is themed via Pagefind CSS variables mapped to theme.css tokens; no backend needed.

## Units
- src/data/units.ts — single source of truth for units. Each unit: { id, ar, en, shortAr, shortEn, status: 'live' | 'construction' }.
- Add a new unit = add one object to the `units` array. No other files need changes.
- Homepages use `<UnitTabs>` with named slots `unit-1`, `unit-2` (matching `id`).
- "Construction" units show a badge and render `<UnderConstruction lang=... />` in their slot.

## Videos
- Host unlisted videos on YouTube → copy the 11-char ID from `youtu.be/ID` or `watch?v=ID`.
- Add to lesson frontmatter (both ar/en):
  ```yaml
  videos:
    - part: "Part 1: Ohm's Law Basics"
      youtubeId: "dQw4w9WgXcQ"
      title: "Ohm's Law Explained"
      minutes: 8
    - part: "Part 2: Resistance Calculations"
      youtubeId: "abcdefghijk"
      minutes: 12
  ```
- Validation: youtubeId must be 11 chars [A-Za-z0-9_-].
- In lesson page: renders a `<details>` block after meta tags, before `<Content />`.
- `<VideoEmbed youtubeId="..." title="..." lang="ar|en" minutes={N} />` works anywhere in MDX too (under any section heading).
- Thumbnail chain rule (VideoEmbed facade): the img `src` starts at candidate 1 and `data-srcs` stores the JSON array in order: `https://i.ytimg.com/vi_webp/{id}/maxresdefault.webp` → `https://i.ytimg.com/vi/{id}/maxresdefault.jpg` → `https://i.ytimg.com/vi/{id}/sddefault.jpg` → `https://i.ytimg.com/vi/{id}/hqdefault.jpg`. An `error` listener advances to the next entry and stops after the last one (guarded, no retry loop). Keep img 1280×720, `loading="lazy"`, `decoding="async"`, decorative `alt=""`, `object-fit: cover` (kills letterbox bars), brightness filter, hover zoom, play button, and meta overlay. `LessonLayout` head includes `<link rel="preconnect" href="https://i.ytimg.com" crossorigin>`.

## Rules
- Every lesson uses all 5 components. Structural template = lesson-01 (read it ONLY when writing a new lesson).
- English lessons MUST pass lang="en" to EVERY component. Arabic: omit or lang="ar".
- Math: $...$ / $$...$$ (remark-math + rehype-mathjax, rendered at build).
- InteractiveFormula runtime supports: \frac, \sqrt, ^, \times, \cdot, \pi, sin/cos (degrees).
- Keep ar/en versions structurally in sync (same sections, same components).
- Content task = edit ONE .mdx file through the Content Studio (`npm run studio`); never hand-edit MDX directly. Never read other lessons.
- Commands: npm run dev / npm run build / npm run test. Node >= 22.
- Any new content (video, slides, lesson edit) MUST add a matching entry to src/data/updates.ts in the SAME commit.
- Pure logic goes in src/utils/*.ts (sortUpdates/isRecent in updates.ts; validateFeedback/cooldownRemaining in feedback.ts) with tests in tests/*.test.mjs using node:test runner.
- Lesson metadata for homepages lives in src/data/lessons.ts (array of {num, slug, title:{ar,en}, topics:{ar,en}}); import and slice by unit/chapter in both index.astro files.
- قيم latex في JSX attributes (LessonSummary) تستخدم backslash مزدوجة (\\frac، \\dots) وبدون $$، لأن MDX بيعالج الـ escapes.
- معادلات جسم الـ MDX ($$...$$) تستخدم backslash واحدة عادي.
- أي تغيير في LaTeX أو MDX لازم يعدّي npm run build محليًا قبل الـ push.
- كل الألوان عبر tokens من src/styles/theme.css (يوستوردها LessonLayout) — ممنوع hex جديد في المكونات/الصفحات. الاستثناءات المقصودة فقط: كارت PhET (#fff ثابت) وواجهة YouTube (#000/#111 والأحمر).
- SEO كله في LessonLayout: canonical + hreflang (ar/en/x-default من switchHref) + OG/Twitter. الصفحات بتعدّي `title` و`description` بس وممنوع تضيف meta جواها. صورة المشاركة `public/og.png` (1200×630) لازم تكون موجودة.
- إتاحة (a11y): سكيب لينك أول عنصر جوه `<body>` بيروح لـ `<main id="main">`، و`:focus-visible` عام واحد في LessonLayout (2px primary + offset 2px) مع الحفاظ على قواعد المكونات. أي زر أيقونة لازم `aria-label`، واللينك النشط في الهيدر وآخر crumb في الـ breadcrumb لازم `aria-current="page"`، والـ disclosures `aria-expanded`. ممنوع `outline: none` من غير بديل واضح.
- أي `<iframe>` لازم له `width`/`height` صريحين (أو aspect-ratio) + `title` + `loading="lazy"` علشان مفيش CLS.
- **جدول المحتويات (TOC):** بيتبني client-side في `LessonLayout` من كل `h2`/`h3` جوه `<article data-pagefind-body>` (بيرقم الـ ids الناقصة بـ slugify + dedupe). على `>=1024px` بيظهر sticky `<aside>` في عمود جنبي (RTL-aware grid)، وعلى الأصغر `<details>` collapsible فوق المحتوى — الاتنين shell ثابت في HTML فمفيش CLS. الـ scroll offset بيحسب ارتفاع الهيدر، والـ active highlight بـ IntersectionObserver + scroll fallback (`is-active` + `aria-current="location"`).
- **نسخ LaTeX:** زراير النسخ في `LessonSummary` و`InteractiveFormula` بتنسخ الـ prop الأصلي (`latex` / `formula`) عن طريق delegated click listener واحد (guard على `document.documentElement.dataset.formulaCopyBound`)، بـ `navigator.clipboard.writeText` وfallback `execCommand('copy')`، وتوست `role="status" aria-live="polite"` ("Copied"/"اتنسخ"). الزراير عليها `data-pagefind-ignore`.
- **موبايل (320–768px):** تحت `480px` الهيدر بيلتف (`.logo` 1.05rem، `.header-nav` gap .5rem) وكل عنصر تفاعلي >=44×44px (أزرار الهيدر/البحث/المظهر/اللغة، تابس الوحدات، اختيارات الكويز، أزرار النسخ والـ nav، summary/link الـ TOC، أزرار الفورم). `UnitTabs` بتعرض `shortAr`/`shortEn` تحت 480px والـ `full` label من 480px، والـ badge ظاهر دايمًا، والـ no-JS fallback لازم يستخدم `:global(html:not(.js-tabs-ready))` علشان Astro scoping ميدوسش على `.unit-tabs` نفسه. جدول `LessonSummary` جوه `.table-scroll` (`overflow-x:auto` تحت 1024px + تلميح "اسكرول الجدول ↔" تحت 640px)، جداول الـ MDX المباشرة (`article > table`) بتسكرول تحت 768px، و`mjx-container` `max-width:100%; overflow-x:auto`. لوحة بحث الهيدر متثبتة جوه الكونتيرنر تحت 768px ونتايجها بتلتف. `SimulationEmbed` `320px` عند `<=360` و`350px` عند `<=640`. أوامر `<meta name="theme-color">` light/dark في `LessonLayout`.
- **حفظ التقدم محليًا (localStorage):** `src/utils/progress.ts` بيخزن `physics-progress` (`{[lessonId]: {completed, quiz: {score, total, at}}}`) و`physics-last-lesson`، وكل localStorage calls ملفوفة في try/catch. `InteractiveQuiz` بيحفظ النتيجة عبر `setQuizScore` ويرسل `CustomEvent("quiz-finished", {detail: {lessonId, score, total}})` لما آخر سؤال يتحل، ويعرض ملاحظة "تم حفظ النتيجة محليًا ✓". صفحة الدرس (ar/en) بتسجل آخر درس عند التحميل، فيها زر "إنهاء الدرس"/"Mark lesson complete"، وبتعمل auto-complete عند `quiz-finished`. الرئيسيتين بيضيفوا badge "✓ تم الإنهاء"/"✓ Completed" للكروت المكتملة وزر "كمّل من حيث وقفت"/"Continue where you left off" بيشاور على `getResumeLesson` (أول درس غير مكتمل، وإلا آخر درس)؛ ولو مفيش أي progress محفوظ النص بيبقى "ابدأ من الدرس 1"/"Start from Lesson 1" وبيوصل لأول درس.
- **أكسنت الفصول + حلقات التقدم على كروت الدروس:** tokens في `theme.css`: `--ch-1:#3b82f6; --ch-2:#8b5cf6; --ch-3:#10b981; --ch-4:#f59e0b` (الداكن: `#60a5fa,#a78bfa,#34d399,#fbbf24`) و`--ch-ink` (أسود في الفاتح، `#0b1220` في الداكن) لضمان تباين AA على `.lesson-num` (≥4.5:1). الفصل = `num<=3?1:num<=6?2:num<=9?3:4` وبيتحدد على الكارت بـ `data-chapter` و`style="--ch:var(--ch-N)"`؛ `.lesson-num` خلفيته `var(--ch)`، الكارت `border-top:3px solid var(--ch)`، والـ hover shadow `color-mix(in srgb, var(--ch) 25%, transparent)`. `.lesson-num` ملفوف في `span.ring` مع SVG دائرة `r=16` ومحيط `100.53` (`stroke-dasharray="100.53"`, `stroke:var(--ch)`, track `var(--border)`), و`stroke-dashoffset = 100.53 * (1 - p)` حيث `p = completed ? 1 : (quiz ? score/total : 0)` (مقصوصة 0..1). السكريبت بيحسبها من `readProgress()` عند التحميل وحدث `storage` وبيضيف/يشيل الـ completed badge كمان. حلقات 12 كارت في اللغتين.
- **الرئيسية (hero عام):** الهيرو فوق التابات لازم يكون عام على الموقع كله: h2 "📚 فيزياء ٣ ثانوي" / "📚 3rd Sec Physics" + سطر واحد "منهج الفيزياء للثانوية العامة المصرية — شرح تفاعلي بالعربي والإنجليزي" / "Egyptian 3rd-secondary physics — interactive explanations in Arabic & English". ممنوع أي كلام خاص بوحدة معينة فوق التابات؛ عنوان الوحدة الأولى + وصف المنهج بيتحطوا في أول `slot="unit-1"` جوه `UnitTabs` فوق الفصول (و`slot="unit-2"` يفضل زي ما هو). ترتيب الهيرو: h2، الوصف، greeting، زر الاقتراحات، زر resume، `UpdatesBar`، `UnitTabs`. الهيرو ملفوف في `<header class="hero">` ومعه `<HeroBackdrop />` (SVG دائرة كهربية بخطوط `polyline`/بطارية/مقاومة/نودز، `aria-hidden`, `pointer-events:none`, `inset:0`, `z-index:0`, opacity .07 في الفاتح و.10 في الداكن)؛ `.hero` عندها `position:relative; padding-block:2.5rem 1.5rem` و`::before` radial-gradient بـ `color-mix(in srgb, var(--primary) 8%, transparent)`، والمحتوى فوقه `z-index:1`؛ عنوان الهيرو `clamp(1.75rem, 4.5vw + 1rem, 2.75rem)` والوصف `clamp(1rem, 1.5vw + .8rem, 1.25rem)` بلون `var(--muted)`.
- **الصور (Figure):** أي صورة داخل الدروس تتعمل عبر `src/components/Figure.astro` بس — ممنوع مسارات صور Markdown مباشرة (بتكسر تحت base path على GitHub Pages). خزّن الصور في `public/images/<lesson-slug>/`، و`alt` إلزامي، وابعت `width`/`height` لحجز المساحة (CLS). فضّل SVG أو WebP ≤150KB. `size` (`full`/`half`/`third`) و`align` (`center`/`start`/`end`)؛ ممنوع float نهائيًا: `.fig` عليها `clear: both` و`margin: 1.5rem auto` وكل صورة في صف مستقل، والـ half/third بتتحول full-width تحت `640px`.
- **صورة لكل قسم (Chapter 1):** كل قسم محتوى غير محذوف (مش محاكاة/اختبار/ملخص) لازم يكون فيه `<Figure>` واحد على الأقل من كتالوج `public/images/chapter-01/`، بيتحط بعد أول فقرة في القسم وقبل المعادلات؛ الـ diagrams `size="full" align="center"` والصور الشخصية `size="third" align="center"` والـ worked examples `full align="center"`. لازم `alt` و`caption` بلغة الصفحة + `width`/`height` مطابقين لأبعاد الأصل. الصور المنزّلة من Wikimedia Commons لازم credit "Public domain / Wikimedia Commons". الكتالوج: lesson-01 → current-flow/potential-hill/direction-loop/resistance-factors/temp-lattice/ohm-vi-graph/worked-example-01 + portrait-ampere/volta/ohm؛ lesson-02 → series/parallel/compound-circuit، closed-circuit-emf، terminal-voltage-cases، worked-example-02؛ lesson-03 → kirchhoff-junction، kirchhoff-loop، sign-convention، worked-example-03 + portrait-kirchhoff.
- **قواعد رسم SVG (chapter-01):** `viewBox="0 0 800 450"` بخلفية شفافة؛ الأسلاك `#3b82f6` عرض 6، الـ accent `#f59e0b`، والنصوص `#64748b` font-size 26 sans-serif `text-anchor="middle"`. النصوص فقط في الـ lane العلوي `y=45` أو السفلي `y=420` أو داخل فراغ الحلقة بعيد >=40px عن أي سلك/عنصر؛ مقاومة = rect 90×44 متمركز على السلك، بطارية = خطين متوازيين (طويل 40 وقصير 20) عموديين على السلك، ورؤوس الأسهم عبر `<marker ... orient="auto">`. ممنوع أي نص يتقاطع مع سلك أو صندوق أو سهم — اعمل تحقق رقمي للإحداثيات قبل الكتابة.
- **القصة المصورة (Chapter 1 Story):** الأصل في `assets-src/story-originals/page-01.jpg … page-12.jpg` (مش بيتنشر)؛ السكربت `node scripts/optimize-story.mjs` بيتحول بـ ffmpeg/libwebp (scale 800/1600، quality 72 وبإعادة محاولة q65/q60 لو زادت عن 300KB/700KB) إلى `public/images/chapter-01-story/page-NN-800.webp` + `page-NN-1600.webp` (natural numeric order، dir lowercase/kebab بدون مسافات). متسجلين في `src/data/story.ts` بـ `n/src800/src1600/w/h/captionAr/captionEn` (w/h = أبعاد 1600). `StoryEntry` في الرئيسيتين بين `<UpdatesBar>` و`<UnitTabs>` فوق التابات (مش جوه بلوك الفصل الأول) وعنده صورة غلاف `<img class="story-cover">` أول عنصر flex (من `storyPages[0].src800` تحت base path، 96×128 و72×96 تحت 640px، lazy/async، `object-fit:cover`, border-radius 10px, border `var(--border)`). الراوتر `/story/chapter-01` (ar) و`/en/story/chapter-01` (en) بيستخدم `LessonLayout lessonNumber={0} totalLessons={12}`؛ الراوتر فيه `.story-bar` sticky تحت الهيدر (عنوان + تلميح "دوس على أي صفحة للتكبير" / "Tap any page to zoom" + عداد "صفحة N / 12" / "Page N of 12" + شريط تقدم + أزرار السابق/التالي + لينك الرئيسية)، 12 `<figure id="page-N">` بصور `class="zoomable" tabindex="0"` و`src`=800w + `srcset` (800w/1600w) + `sizes="(max-width: 960px) 100vw, 900px"` + `width/height` (منع CLS) + `data-full`=1600w للـ Lightbox؛ صفحة 1 `loading="eager" fetchpriority="high"` وصفحات 2–12 `loading="lazy" decoding="async"`، وكل صورة ليها loading chip (`جاري التحميل…`/`Loading…`) بيتخفى على `load` (والـ img-complete فورًا). التنقل بـ IntersectionObserver + كيبورد (ArrowLeft/ArrowRight بيتقلبوا في RTL، وبيتجاهلوا لما الـ Lightbox مفتوح عبر `html.lb-open`) + تحديث `location.hash` عبر `replaceState` من غير jump؛ الصور full-content-width على 320px بدون horizontal body scroll.
- **عارض الصور (Lightbox):** `src/components/Lightbox.astro` بيتحط مرة واحدة في `LessonLayout` بعد الفوتر (فكل الصفحات — الرئيسيتين والدروس والقصة — عندها `<div class="lb" hidden role="dialog" aria-modal="true">` واحد). أي `<img class="zoomable">` (من `Figure` أو صور القصة) بيفتحه بـ click أو Enter/Space، مع `cursor: zoom-in`. المكوّن: backdrop `rgba(0,0,0,.85)`، صورة `.lb-img` بيتطبق عليها `translate3d(...) scale(...)` فقط مع `will-change: transform`، ومصدرها `data-full` لو موجود (1600w للقصة) وإلا `currentSrc`/`src`، شريط أزرار ≥44×44px (تصغير/إعادة ضبط بتعرض النسبة/تكبير/إغلاق) بألوان توكنز `--surface`/`--text`/`--border` و`aria-label` ثنائي اللغة + كابشن من `alt`. السلوك: zoom 1..6 (أزرار ×1.25، عجلة حول المؤشر، pinch بإصبعين، reset 100% متمركز، double-click/double-tap تبديل 1↔2.5)، سحب pan لما scale>1، إغلاق بـ Esc/backdrop/زر الإغلاق، قفل scroll مع `scrollbar-gutter: stable` (مفيش shift)، focus trap جوه اللوحة ويرجع للصورة اللي فتحته عند الإغلاق، ومحتاج `npm run build` + اختبار browser بعد أي تعديل.

- **Type + spacing scale (authoritative; supersedes older hardcoded rem values):** `theme.css` defines fluid type `--fs-0:clamp(.85rem,.8vw+.7rem,.95rem)`, `--fs-1:clamp(1rem,1vw+.85rem,1.125rem)`, `--fs-2:clamp(1.15rem,1.8vw+.9rem,1.35rem)`, `--fs-3:clamp(1.35rem,2.5vw+1rem,1.75rem)` and 8pt spacing `--space-1:.5rem; --space-2:1rem; --space-3:1.5rem; --space-4:2rem; --space-5:2.5rem; --space-6:3rem`. Lesson content: Arabic body `line-height:1.8` (`body:not(.lang-en)`), English `1.7`; paragraphs `max-width:65ch; font-size:var(--fs-1)`; `h2` `var(--fs-3)` with section `margin-top:var(--space-5)`, `h3` `var(--fs-2)`; hero/lesson titles `>=var(--fs-3)`. Homepages, lesson routes and layout margins/paddings use `--space-*`; no new colors from this change. Mobile: 320px no overflow/clipping.

- **Content Studio (local admin): all content edits go through the Content Studio; MDX is never hand-edited.** Run `npm run studio` -> `http://127.0.0.1:4322` (binds 127.0.0.1 only, zero deps, not part of Astro build). `scripts/studio.mjs` serves one embedded dark UI + JSON API (`GET /api/tree`, `GET /api/file?path=`, `POST /api/save`, `POST /api/commit`, `POST /api/push`, `GET /api/status`, `GET /api/backups`, `POST /api/restore`). Writes are restricted to `src/content/**`, `src/data/updates.ts`, `src/data/story.ts`; before every write the original is copied to `.studio-backup/<ISO timestamp>/<relpath>` (ignored via `.git/info/exclude`). Lesson save keeps frontmatter key order/quotes/inline arrays and preserves untouched blocks/body byte-identically, including CRLF vs LF line endings (parser accepts both); lint blocks missing/incorrect `---` fences, chat-paste artifacts at line 1, missing keys, duplicate lesson numbers per collection, invalid `youtubeId`, odd `$$` counts, and non-ISO update dates. UI is a polished dark admin with animated centered success/error flash for Commit, Push and Commit & Push + bottom-right toasts, sidebar search (title/slug), structured lesson form + videos table + raw MDX textarea + cursor snippets for all 7 components, live preview URLs (`http://localhost:4321/physics-3rd-secondary/[en/]lessons/<slug>/`), updates/story editors, git panel (Commit & Push button → `POST /api/commit-push`: prompts for commit title, runs `git add -A`, commits and pushes), backup restore, toasts, Ctrl+S, dir=auto on Arabic inputs, #0b1220/#101a2c/#3b82f6/#f59e0b/#4ade80/#f87171 palette and 8px scrollbars. `scripts/launch-studio.ps1` starts the studio if port 4322 is closed and opens `http://127.0.0.1:4322` (used by the Desktop shortcut "Physics Content Studio", `-NoBrowser` for testing).

## DO NOT
- Read package-lock.json, dist/, node_modules/, .astro/ (huge, zero value)
- Browse docs.astro.build unless the task is Astro config itself
- Explore the repo. AGENTS.md + STATE.md is ALL the context you need
- Update STATE.md (5 lines: done / next / issues / last commit) before finishing any task
- Read package-lock.json, dist/, node_modules/, .astro/
- Explore the repo. AGENTS.md + STATE.md is ALL the context you need