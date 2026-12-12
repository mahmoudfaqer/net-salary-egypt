// حساب الراتب الصافي في مصر: التأمينات الاجتماعية وضريبة كسب العمل.
//
// كل رقم هنا له مصدر رسمي مذكور في index.html وفي README.md.
// القاعدة الأساسية: ضريبة الدخل على المرتبات تُحسب سنويًا، والوعاء السنوي
// يُقرَّب لأقرب عشرة جنيهات أقل، ثم تُطبَّق شرائح العمود الذي يقع فيه الوعاء.

/** الإعفاء الشخصي السنوي للممول — المادة 13/1 من قانون 91/2005 كما عدّلته م.1 من قانون 7/2024. */
export const PERSONAL_EXEMPTION = 20000;

/** مساهمة صندوق تكريم الشهداء — 0.05% من الراتب، المادة 8/1 من قانون 16/2018. */
export const MARTYRS_RATE = 0.0005;

/**
 * شرائح المادة 8 من قانون 91/2005 كما استبدلتها المادة الأولى من قانون 7/2024.
 * الجدول ستة أعمدة: العمود يُحدَّد بصافي الدخل السنوي كله، والأعمدة الأعلى
 * تُسقط الشرائح الأدنى عن الدخل كله لا عن الزائد فقط.
 */
const COLUMNS = [
  {
    upTo: 600000,
    bands: [
      [0, 40000, 0],
      [40000, 55000, 0.10],
      [55000, 70000, 0.15],
      [70000, 200000, 0.20],
      [200000, 400000, 0.225],
      [400000, Infinity, 0.25],
    ],
  },
  {
    upTo: 700000,
    bands: [
      [0, 55000, 0.10],
      [55000, 70000, 0.15],
      [70000, 200000, 0.20],
      [200000, 400000, 0.225],
      [400000, Infinity, 0.25],
    ],
  },
  {
    upTo: 800000,
    bands: [
      [0, 70000, 0.15],
      [70000, 200000, 0.20],
      [200000, 400000, 0.225],
      [400000, Infinity, 0.25],
    ],
  },
  {
    upTo: 900000,
    bands: [
      [0, 200000, 0.20],
      [200000, 400000, 0.225],
      [400000, Infinity, 0.25],
    ],
  },
  {
    upTo: 1200000,
    bands: [
      [0, 400000, 0.225],
      [400000, Infinity, 0.25],
    ],
  },
  {
    upTo: Infinity,
    bands: [
      [0, 1200000, 0.25],
      [1200000, Infinity, 0.275],
    ],
  },
];

/**
 * قواعد السنة الواحدة.
 *
 * 2026: حدود أجر الاشتراك 2,700 و16,700 من إعلان الهيئة القومية للتأمين
 *       الاجتماعي بتاريخ 30 نوفمبر 2025، سارية من 1 يناير 2026.
 * 2027: حصة العامل ترتفع إلى 11.5% بالمادة 19 من قانون 148/2019 (زيادة نقطة
 *       مئوية كل سبع سنوات تُقسم مناصفة). الحدود 3,200 و19,300 محسوبة بقاعدة
 *       المادة 53 من اللائحة التنفيذية: زيادة 15% تُجبر لأقرب مائة جنيه،
 *       ولم يكن إعلان الهيئة السنوي لسنة 2027 قد صدر وقت النشر.
 */
export const YEARS = {
  2026: {
    year: 2026,
    employeeRate: 0.11,
    minWage: 2700,
    maxWage: 16700,
    limitsSource: 'official',
  },
  2027: {
    year: 2027,
    employeeRate: 0.115,
    minWage: 3200,
    maxWage: 19300,
    limitsSource: 'regulation',
  },
};

/** تقريب الوعاء لأقرب عشرة جنيهات أقل، كما ينص جدول المادة 8. */
export function roundBase(value) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value / 10) * 10;
}

/** شرائح العمود الذي يقع فيه الوعاء السنوي. */
export function bandsFor(base) {
  const column = COLUMNS.find((c) => base <= c.upTo) ?? COLUMNS[COLUMNS.length - 1];
  return column.bands.map(([from, to, rate]) => ({ from, to, rate }));
}

/** الضريبة السنوية على وعاء مُقرَّب بالفعل. */
export function taxForBase(base) {
  const rounded = roundBase(base);
  if (rounded <= 0) return 0;
  let tax = 0;
  for (const band of bandsFor(rounded)) {
    if (rounded <= band.from) break;
    const amount = Math.min(rounded, band.to) - band.from;
    if (amount > 0) tax += amount * band.rate;
  }
  return tax;
}

/** تفصيل الشرائح المستخدمة، للعرض على الصفحة. */
export function bandBreakdown(base) {
  const rounded = roundBase(base);
  if (rounded <= 0) return [];
  const rows = [];
  for (const band of bandsFor(rounded)) {
    if (rounded <= band.from) break;
    const amount = Math.min(rounded, band.to) - band.from;
    if (amount <= 0) continue;
    rows.push({ ...band, amount, tax: amount * band.rate });
  }
  return rows;
}

/**
 * الحساب الكامل.
 * @param {{gross:number, year?:number, martyrs?:boolean}} input
 *        gross: الراتب الإجمالي الشهري بالجنيه (يُفترض أنه خاضع للتأمينات بالكامل)
 */
export function compute({ gross, year = 2026, martyrs = false }) {
  const rules = YEARS[year];
  if (!rules) throw new Error(`سنة غير معروفة: ${year}`);

  const monthly = Number.isFinite(gross) && gross > 0 ? gross : 0;

  const insurableWage = Math.min(Math.max(monthly, rules.minWage), rules.maxWage);
  const insurance = monthly > 0 ? insurableWage * rules.employeeRate : 0;

  const annualGross = monthly * 12;
  const annualInsurance = insurance * 12;

  const taxableBaseRaw = annualGross - annualInsurance - PERSONAL_EXEMPTION;
  const taxableBase = roundBase(taxableBaseRaw);

  const bands = bandBreakdown(taxableBase);
  const annualTax = bands.reduce((sum, b) => sum + b.tax, 0);
  const monthlyTax = annualTax / 12;

  const martyrsMonthly = martyrs ? monthly * MARTYRS_RATE : 0;
  const martyrsAnnual = martyrsMonthly * 12;

  const netMonthly = monthly - insurance - monthlyTax - martyrsMonthly;
  const netAnnual = netMonthly * 12;

  return {
    year,
    rules,
    martyrs,
    gross: monthly,
    insurableWage,
    insurance,
    annualGross,
    annualInsurance,
    exemption: PERSONAL_EXEMPTION,
    taxableBaseRaw,
    taxableBase,
    bands,
    annualTax,
    monthlyTax,
    martyrsMonthly,
    martyrsAnnual,
    netMonthly,
    netAnnual,
    deductionShare: monthly > 0 ? 1 - netMonthly / monthly : 0,
    zeroBandDropped: monthly > 0 && bands.length > 0 && bands[0].rate > 0,
  };
}
