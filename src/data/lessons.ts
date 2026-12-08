export interface Lesson {
  num: number
  slug: string
  title: { ar: string; en: string }
  topics: { ar: string[]; en: string[] }
  duration: { ar: string; en: string }
}

export const lessons: Lesson[] = [
  {
    num: 1,
    slug: 'lesson-01-current-ohms-law',
    title: {
      ar: 'المفاهيم الأساسية للتيار الكهربي وقانون أوم',
      en: 'Basic Concepts of Electric Current & Ohm\'s Law'
    },
    topics: {
      ar: ['شدة التيار', 'فرق الجهد', 'أوم', 'المقاومة النوعية'],
      en: ['Current', 'Potential', 'Ohm\'s Law', 'Resistivity']
    },
    duration: { ar: '٤٥ د', en: '45 min' }
  },
  {
    num: 2,
    slug: 'lesson-02-resistors-closed-circuit',
    title: {
      ar: 'توصيل المقاومات وقانون أوم للدائرة المغلقة',
      en: 'Resistors Combination & Ohm\'s Law for Closed Circuits'
    },
    topics: {
      ar: ['توالي', 'توازي', 'دائرة مغلقة', 'VB و r'],
      en: ['Series', 'Parallel', 'Closed Circuit', 'EMF & r']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 3,
    slug: 'lesson-03-kirchhoff-laws',
    title: {
      ar: 'قانونا كيرشوف',
      en: 'Kirchhoff\'s Laws'
    },
    topics: {
      ar: ['حفظ الشحنة', 'حفظ الطاقة', 'عقدة', 'مسار مغلق'],
      en: ['Charge Conservation', 'Energy Conservation', 'Junction', 'Loop']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 4,
    slug: 'lesson-04-magnetic-fields-currents',
    title: {
      ar: 'المجال المغناطيسي للتيار الكهربي',
      en: 'Magnetic Field of Electric Current'
    },
    topics: {
      ar: ['سلك مستقيم', 'ملف دائري', 'ملف لولبي', 'البريمة اليمنى'],
      en: ['Straight Wire', 'Circular Coil', 'Solenoid', 'Right-Hand Rule']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 5,
    slug: 'lesson-05-magnetic-force-torque',
    title: {
      ar: 'القوى المغناطيسية وعزم الازدواج',
      en: 'Magnetic Force & Magnetic Torque'
    },
    topics: {
      ar: ['فلمنج لليد اليسرى', 'سلكين متوازيين', 'عزم الازدواج', 'ثنائي القطب'],
      en: ['Fleming\'s Left Hand', 'Parallel Wires', 'Torque', 'Dipole Moment']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 6,
    slug: 'lesson-06-measuring-instruments',
    title: {
      ar: 'أجهزة القياس الكهربي التناظرية',
      en: 'Analog Electrical Measuring Instruments'
    },
    topics: {
      ar: ['الجلفانومتر', 'الأميتر', 'الفولتميتر', 'الأوميتر'],
      en: ['Galvanometer', 'Ammeter', 'Voltmeter', 'Ohmmeter']
    },
    duration: { ar: '٥٥ د', en: '55 min' }
  },
  {
    num: 7,
    slug: 'lesson-07-faraday-lenz-induction',
    title: {
      ar: 'قانون فاراداي وقاعدة لنز والسلك المتحرك',
      en: "Faraday's Law, Lenz's Rule & Moving Wire"
    },
    topics: {
      ar: ['فاراداي', 'لينز', 'سلك متحرك', 'فلمنج لليد اليمنى'],
      en: ["Faraday's Law", "Lenz's Rule", 'Moving Wire', "Fleming's Right Hand"]
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 8,
    slug: 'lesson-08-mutual-self-induction',
    title: {
      ar: 'الحث المتبادل والحث الذاتي',
      en: 'Mutual & Self Induction'
    },
    topics: {
      ar: ['الحث المتبادل', 'الحث الذاتي', 'ملف لولبي', 'معامل الحث'],
      en: ['Mutual Induction', 'Self Induction', 'Solenoid', 'Inductance']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 9,
    slug: 'lesson-09-dynamo-transformer-motor',
    title: {
      ar: 'الدينامو والمحول والمحرك الكهربي',
      en: 'Dynamo, Transformer & Electric Motor'
    },
    topics: {
      ar: ['الدينامو', 'المحول', 'المحرك', 'التيار المتردد'],
      en: ['Dynamo', 'Transformer', 'Motor', 'AC Current']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 10,
    slug: 'lesson-10-ac-ammeter-simple-circuits',
    title: {
      ar: 'الأميتر الحراري والدوائر البسيطة للتيار المتردد',
      en: 'Thermal Ammeter & Simple AC Circuits'
    },
    topics: {
      ar: ['الأميتر الحراري', 'الدوائر البسيطة', 'التيار المتردد', 'المقاومة'],
      en: ['Thermal Ammeter', 'Simple Circuits', 'AC Current', 'Resistance']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 11,
    slug: 'lesson-11-ac-impedance-rlc',
    title: {
      ar: 'المقاومة الكلية (المعاوقة) ودوائر RLC',
      en: 'Impedance & RLC Circuits'
    },
    topics: {
      ar: ['المعاوقة', 'دوائر RLC', 'التردد', 'الرنين'],
      en: ['Impedance', 'RLC Circuits', 'Frequency', 'Resonance']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  },
  {
    num: 12,
    slug: 'lesson-12-oscillating-resonance',
    title: {
      ar: 'الدوائر المتذبذبة والرنين',
      en: 'Oscillating Circuits & Resonance'
    },
    topics: {
      ar: ['الدوائر المتذبذبة', 'الرنين', 'التردد الذاتي', 'عامل الجودة'],
      en: ['Oscillating Circuits', 'Resonance', 'Natural Frequency', 'Quality Factor']
    },
    duration: { ar: '٥٠ د', en: '50 min' }
  }
]