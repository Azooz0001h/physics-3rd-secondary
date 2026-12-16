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
    date: '2026-12-16',
    type: 'new',
    ar: 'مقدمة بالمحاكي للفصل الأول الدرس الثاني',
    en: 'Simulation Introduction for chapter1-lesson 2',
    lesson: 2,
  },    
  {
    date: '2026-12-12',
    type: 'new',
    ar: 'ملخص للمراجعة فقط للدرس الثاني شابتر 2',
    en: 'Chapter1, Lesson 2 summary video',
    lesson: 2,
  },    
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
  }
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
