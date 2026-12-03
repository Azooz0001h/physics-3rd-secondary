export type UnitStatus = 'live' | 'construction'

export interface Unit {
  id: string
  ar: string
  en: string
  status: UnitStatus
}

export const units: Unit[] = [
  {
    id: 'unit-1',
    ar: 'الوحدة 1: الكهربية التيارية والكهرومغناطيسية',
    en: 'Unit 1: Current Electricity & Electromagnetism',
    status: 'live'
  },
  {
    id: 'unit-2',
    ar: 'الوحدة 2: الموجات الكهرومغناطيسية',
    en: 'Unit 2: Electromagnetic Waves',
    status: 'construction'
  }
]