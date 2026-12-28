export type UpdateType = 'new' | 'update' | 'soon'

export interface Update {
  date: string // 'YYYY-MM-DD'
  type: UpdateType
  ar: string
  en: string
  lesson?: number
}

export const updates: Update[] = [
  {
    date: '2026-12-28',
    type: 'update',
    ar: 'تحسينات الدروس: إزالة العنوان المكرر وتصحيح لغة المكونات والمحاكاة في النسخة الإنجليزية',
    en: 'Lesson polish: removed duplicate headings and fixed component/simulation language on English pages',
  },
  {
    date: '2026-12-26',
    type: 'new',
    ar: 'مقدمة قانون أول للدائرة المغلقة',
    en: 'Ohm\'s law for a closed circuit Intro',
  },
  {
    date: '2026-12-23',
    type: 'new',
    ar: 'التوصيل المركب الفصل الأول الدرس الثاني',
    en: 'Compound Connection video Chapter1-lesson2',
    lesson: 2,
  },
  {
    date: '2026-12-23',
    type: 'new',
    ar: 'التوصيل على التوازي الفصل الأول الدرس الثاني',
    en: 'Parallel Connection video Chapter1-lesson2',
    lesson: 2,
  },
  {
    date: '2026-12-16',
    type: 'new',
    ar: 'التوصيل على التوالي الفصل الأول الدرس الثاني',
    en: 'Series connection Chapter1-lesson2',
    lesson: 2,
  },
  {
    date: '2026-12-16',
    type: 'new',
    ar: 'مقدمة بالمحاكي للفصل الأول الدرس الثاني',
    en: 'Simulation Introduction for chapter1-lesson 2',
    lesson: 2,
  },
  {
    date: '2026-12-12',
    type: 'new',
    ar: 'ملخص للمراجعة فقط للدرس الثاني — الفصل الأول',
    en: 'Chapter1, Lesson 2 summary video',
    lesson: 2,
  },
  {
    date: '2026-12-06',
    type: 'soon',
    ar: 'باقي فيديوهات أجزاء الوحدة الأولى قيد التجهيز',
    en: 'Remaining Unit 1 part videos in progress',
  }
]

export const TYPE_COLORS: Record<UpdateType, string> = {
  new: 'var(--update-new)',
  update: 'var(--update-update)',
  soon: 'var(--update-soon)',
}

export const TYPE_LABELS: Record<UpdateType, { ar: string; en: string }> = {
  new: { ar: 'جديد', en: 'New' },
  update: { ar: 'تحديث', en: 'Update' },
  soon: { ar: 'قريبًا', en: 'Soon' },
}
