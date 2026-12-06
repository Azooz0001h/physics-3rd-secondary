<div align="center">

# ⚡ فيزياء ٣ ثانوي | Physics 3rd Secondary

**منهج الفيزياء للصف الثالث الثانوي المصري — شرح تفاعلي بالعربي والإنجليزي**
*The Egyptian 3rd-secondary physics curriculum, rebuilt as an interactive bilingual learning platform.*

[![Deploy](https://github.com/Azooz0001h/physics-3rd-secondary/actions/workflows/deploy.yml/badge.svg)](https://github.com/Azooz0001h/physics-3rd-secondary/actions/workflows/deploy.yml)
[![Live](https://img.shields.io/badge/Live-GitHub_Pages-22c55e?logo=github&logoColor=white)](https://azooz0001h.github.io/physics-3rd-secondary/)
[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build)
[![Node](https://img.shields.io/badge/Node-%E2%89%A522-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-3b82f6.svg)](https://github.com/Azooz0001h/physics-3rd-secondary/issues)

[🌐 الموقع بالعربي](https://azooz0001h.github.io/physics-3rd-secondary/) · [🌐 English version](https://azooz0001h.github.io/physics-3rd-secondary/en/) · [💡 اقترح تحسين](https://azooz0001h.github.io/physics-3rd-secondary/#feedback)

</div>

---

## ✨ ليه المنصة دي مختلفة؟

كل درس مش صفحة شرح — ده **مختبر صغير**: غيّر القيم في القانون وشوف النتيجة لحظيًا، شغّل محاكاة PhET، اختبر نفسك، واتفرج على فيديو شرح لكل جزء.

| للطالب | اللي بيحصل |
|---|---|
| 🧮 **صيغ تفاعلية** | حاسبات لحظية لكل قانون (أوم، فاراداي، المعاوقة…) بوحدات القياس |
| ✅ **اختبارات فورية** | تصحيح لحظي مع تفسير لكل إجابة |
| 🔬 **محاكاة PhET** | محاكات embedded مباشرة جوه الدرس |
| 🎬 **فيديو لكل جزء + شرائح** | ملخص فيديو وشرائح قابلة للتحميل، وفيديوهات شرح لكل جزء بتتنزل تدريجيًا |

وللمالك والمجتمع:

- 🆕 **شريط آخر التحديثات** في الرئيسية — كل جديد في المحتوى بتاريخه ونوعه.
- 💬 **فورم فييدباك** بيوصل مباشرة بالإيميل (اقتراحات، مشاكل تقنية، أخطاء علمية).
- 🤖 **مستودع صديق للـ AI agents**: خريطة مشروع في `AGENTS.md` وسجل حالة في `STATE.md` عشان أي agent يشتغل من غير ما يحرق توكنز في الاستكشاف.

> [!NOTE]
> المنصة static بالكامل: مفيش backend ولا حسابات ولا تتبع. كل التفاعل بيحصل في متصفح الطالب، والاستضافة مجانية على GitHub Pages.

---

## 📚 المنهج الحالي

| الوحدة / الفصل | الدروس | الحالة |
|---|---|---|
| ⚡ الفصل 1: التيار الكهربي وقانون أوم وقانونا كيرشوف | 1–3 | ✅ متاح |
| 🧲 الفصل 2: التأثير المغناطيسي وأجهزة القياس | 4–6 | ✅ متاح |
| 🔄 الفصل 3: الحث الكهرومغناطيسي | 7–9 | ✅ متاح |
| 〰️ الفصل 4: دوائر التيار المتردد | 10–12 | ✅ متاح |
| 🌊 الوحدة 2: الموجات الكهرومغناطيسية | — | 🚧 قيد التجهيز |

كل درس متاح بنسختين: **عربي (RTL)** و**إنجليزي (LTR)** بنفس البنية والمكونات.

---

## 🧱 Tech stack

- **[Astro 7](https://astro.build)** — static output, zero JS by default
- **MDX** — الشرح مكتوب كمحتوى مش كود، مع components تفاعلية جواه
- **MathJax (build-time)** — المعادلات بتترندر SVG وقت البناء، مش في المتصفح
- **PhET simulations** — via lazy iframes
- **GitHub Actions → GitHub Pages** — نشر تلقائي مع كل push

---

## 🚀 شغّلها محليًا

```bash
git clone https://github.com/Azooz0001h/physics-3rd-secondary.git
cd physics-3rd-secondary
npm install
npm run dev      # http://localhost:4321/physics-3rd-secondary/
```

```bash
npm run build    # ناتج static في dist/
npm run preview  # معاينة الناتج قبل النشر
```

> [!IMPORTANT]
> الموقع بيتنشر تحت base path `/physics-3rd-secondary/` — أي رابط أو أصل جوه الكود لازم يتبنى من `import.meta.env.BASE_URL`.

---

## 📁 هيكل المشروع

```text
src/
├── content/
│   ├── lessons/          # 12 درس عربي (MDX)
│   └── lessons-en/       # 12 درس إنجليزي (MDX)
├── content.config.ts     # schema الـ frontmatter (مصدر الحقيقة)
├── data/
│   ├── units.ts          # الوحدات وحالتها (live / construction)
│   └── updates.ts        # شريط آخر التحديثات
├── components/           # الصيغ، الاختبارات، المحاكاة، الفيديو، الترحيب، الفييدباك…
├── layouts/              # LessonLayout: RTL/LTR + تنقل السابق/التالي
├── pages/                # الرئيسية باللغتين + مسارات الدروس
└── utils/mathjax.ts      # LaTeX → SVG وقت البناء
```

---

## ✍️ إضافة محتوى (للمساهمين والـ agents)

1. **درس جديد:** ملف MDX في `lessons/` و`lessons-en/` بنفس الاسم والبنية، والـ frontmatter حسب `content.config.ts`.
2. **فيديو لجزء:** ارفعه YouTube unlisted وضيف عنصر في `videos:` في frontmatter الدرس (`part`, `youtubeId`, `title`, `minutes`).
3. **تحديث محتوى:** أي فيديو/شرائح/درس جديد = سطر مطابق في `src/data/updates.ts` **في نفس الـ commit**.
4. **وحدة جديدة:** سطر واحد في `src/data/units.ts`.

> [!TIP]
> بتستخدم coding agent؟ خليّه يقرا `AGENTS.md` + `STATE.md` بس، ويشتغل على الملفات المحددة في المهمة. مفيش استكشاف للريبو = استهلاك توكنز أقل بكتير.

---

## 🗺️ Roadmap

- [ ] الوحدة 2: الموجات الكهرومغناطيسية
- [ ] فيديوهات شرح لكل جزء في كل الدروس
- [ ] بحث static (Pagefind)
- [ ] حفظ تقدم الطالب ودرجات الاختبارات محليًا
- [ ] SEO: hreflang + Open Graph

---

## 💬 الفييدباك والمساهمة

لقيت خطأ علمي؟ عندك اقتراح تحسين؟ استخدم [فورم الفييدباك في الموقع](https://azooz0001h.github.io/physics-3rd-secondary/#feedback) أو افتح [issue](https://github.com/Azooz0001h/physics-3rd-secondary/issues). المساهمات بالمحتوى أو الكود مرحب بها.

---

<div align="center">

صنع بـ ⚡ بواسطة **Eng. Abdelrhman Azooz**
لو المنصة شايفها مفيدة، نجمة للمستودع بتوصلها لطلاب أكتر ⭐

</div>