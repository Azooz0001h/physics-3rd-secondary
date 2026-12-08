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
    date: '2026-12-08',
    type: 'new',
    ar: 'فيديوهات الجزء الأول من الفصل الأول (مكتملة)',
    en: 'Videos for Lesson 1 of Chapter One (Completed)',
    lesson: 1,
  }, 
  {
    date: '2026-12-07',
    type: 'new',
    ar: 'فيديوهات شرح الجزء 4 والجزء 5 من الفصل الأول (المقاومة)',
    en: 'Explainer videos for Chapter 1 parts 4 & 5 (Resistance)',
    lesson: 1,
  },
  {
    date: '2026-12-06',
    type: 'new',
    ar: 'فيديوهات شرح الجزء 2 والجزء 3 من الفصل الأول (فرق الجهد واتجاهي التيار)',
    en: 'Explainer videos for Chapter 1 parts 2 & 3 (potential difference & current directions)',
    lesson: 1,
  },
  {
    date: '2026-12-06',
    type: 'new',
    ar: 'ملخص فيديو + شرائح شرح قابلة للتحميل للدرس الأول',
    en: 'Video summary + downloadable slides for Lesson 1',
    lesson: 1,
  },
  {
    date: '2026-12-06',
    type: 'soon',
    ar: 'باقي فيديوهات أجزاء الوحدة الأولى قيد التجهيز',
    en: 'Remaining Unit 1 part videos in progress',
  },
  {
    date: '2026-12-03',
    type: 'update',
    ar: 'الرئيسية بقت تبويبات: الوحدة 1 جاهزة والوحدة 2 قيد التجهيز',
    en: 'Homepage now tabbed: Unit 1 live, Unit 2 under construction',
  },
  {
    date: '2026-11-30',
    type: 'update',
    ar: 'دروس 1–6 بمحتوى الكتاب كامل + محاكاة PhET',
    en: 'Lessons 1–6 with full book content + PhET simulations',
  },
]

export const TYPE_COLORS: Record<UpdateType, string> = {
  new: '#22c55e',
  update: '#3b82f6',
  soon: '#f59e0b',
}

export const TYPE_LABELS: Record<UpdateType, { ar: string; en: string }> = {
  new: { ar: 'جديد', en: 'New' },
  update: { ar: 'تحديث', en: 'Update' },
  soon: { ar: 'قريبًا', en: 'Soon' },
}
