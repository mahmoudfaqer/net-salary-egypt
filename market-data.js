// قراءة وتحليل data/market.csv: كل سطر إعلان وظيفة مصري فيه رقم مرتب معلن.
//
// الملف بيتظبط بـ scripts/validate_market.py، والمراجعة بتشتغل على GitHub
// Actions مع كل تحديث. الكود هنا مفيش فيه أرقام: كل حاجة جاية من الملف.

/** المسميات متجمعة في عائلات، عشان الرقم يبقى له معنى بدل مسمى واحد لكل سطر. */
export const FAMILIES = [
  { name: 'كول سنتر ودعم عملاء', keys: ['call center', 'customer support', 'customer service'] },
  { name: 'مبيعات', keys: ['sales', 'telesales', 'business developer', 'account manager'] },
  { name: 'إدخال بيانات', keys: ['data entry'] },
  { name: 'تصميم', keys: ['graphic', 'motion', 'video editor'] },
  { name: 'تسويق', keys: ['marketing', 'e-commerce'] },
  { name: 'برمجة و IT', keys: ['software', 'developer', 'it specialist', 'seo'] },
  { name: 'هندسة', keys: ['engineer'] },
  { name: 'جودة وإدارة تشغيل', keys: ['quality', 'manager', 'lead'] },
  { name: 'صيدلة', keys: ['pharmacist'] },
];

export const OTHER_FAMILY = 'مسميات تانية';

/** عائلة المسمى الوظيفي من نص المسمى. */
export function familyOf(title) {
  const text = String(title || '').toLowerCase();
  for (const family of FAMILIES) {
    if (family.keys.some((key) => text.includes(key))) return family.name;
  }
  return OTHER_FAMILY;
}

/** CSV بسيط: فواصل، علامات تنصيص، وسطور جوّه الخانات. بيرجع مصفوفة كائنات. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  const source = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  if (rows.length === 0) return [];

  const header = rows[0].map((cell) => cell.trim());
  return rows
    .slice(1)
    .filter((cells) => cells.some((cell) => cell.trim() !== ''))
    .map((cells) => {
      const record = {};
      header.forEach((name, index) => {
        record[name] = (cells[index] ?? '').trim();
      });
      return record;
    });
}

/** الرقم الشهري من سطر: بيرجّع {from, to} أو null لو الأرقام مش سليمة. */
export function monthlyRange(row) {
  const from = Number(String(row.salary_from || '').replace(/,/g, ''));
  const to = Number(String(row.salary_to || '').replace(/,/g, ''));
  if (!Number.isFinite(from) || !Number.isFinite(to) || from <= 0 || to <= 0) return null;
  const factor = String(row.period || 'monthly').toLowerCase() === 'annual' ? 1 / 12 : 1;
  return { from: from * factor, to: to * factor };
}

/** الوسيط: الرقم اللي في النص، أو متوسط الرقمين اللي في النص. */
export function median(values) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * ملخص العينة.
 * @param {Array<object>} rows سطور الملف بعد parseCsv
 * @param {(gross:number)=>number} netOf دالة الحاسبة: إجمالي شهري → صافي شهري
 */
export function summarize(rows, netOf) {
  const usable = [];
  for (const row of rows) {
    const range = monthlyRange(row);
    if (!range) continue;
    const mid = (range.from + range.to) / 2;
    const isNet = String(row.salary_type || '').toLowerCase() === 'net';
    const net = isNet ? mid : netOf(mid);
    usable.push({
      row,
      gross: isNet ? null : mid,
      net,
      family: familyOf(row.title),
    });
  }

  const families = new Map();
  const points = [];
  for (const item of usable) {
    if (!families.has(item.family)) families.set(item.family, { name: item.family, nets: [] });
    families.get(item.family).nets.push(item.net);
    if (item.gross !== null) points.push({ gross: item.gross, net: item.net, title: item.row.title });
  }

  const familyRows = [...families.values()]
    .map((family) => ({
      name: family.name,
      count: family.nets.length,
      medianNet: median(family.nets),
      minNet: Math.min(...family.nets),
      maxNet: Math.max(...family.nets),
    }))
    .sort((a, b) => b.count - a.count || a.medianNet - b.medianNet);

  const dates = rows
    .map((row) => String(row.date_collected || '').trim())
    .filter(Boolean)
    .sort();

  return {
    rows: usable,
    count: usable.length,
    netCount: usable.filter((item) => item.gross === null).length,
    points: points.sort((a, b) => a.gross - b.gross),
    families: familyRows,
    topFamilies: familyRows.slice(0, 5),
    medianNet: median(usable.map((item) => item.net)),
    medianGross: median(points.map((point) => point.gross)),
    companies: new Set(rows.map((row) => String(row.company || '').trim()).filter(Boolean)).size,
    sources: [...new Set(rows.map((row) => String(row.source || '').trim()).filter(Boolean))],
    lastDate: dates.length ? dates[dates.length - 1] : '',
  };
}
