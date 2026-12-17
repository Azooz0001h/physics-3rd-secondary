export type UnitStatus = 'live' | 'construction'

export interface Unit {
  id: string
  ar: string
  en: string
  shortAr: string
  shortEn: string
  status: UnitStatus
}

export const units: Unit[] = [
  {
    id: 'unit-1',
    ar: 'الوحدة 1: الكهربية التيارية والكهرومغناطيسية',
    en: 'Unit 1: Current Electricity & Electromagnetism',
    shortAr: 'الوحدة 1',
    shortEn: 'Unit 1',
    status: 'live'
  },
  {
    id: 'unit-2',
    ar: 'الوحدة 2: الموجات الكهرومغناطيسية',
    en: 'Unit 2: Electromagnetic Waves',
    shortAr: 'الوحدة 2',
    shortEn: 'Unit 2',
    status: 'construction'
  }
]