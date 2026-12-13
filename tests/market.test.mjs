import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { compute } from '../calc.js';
import { parseCsv, familyOf, median, monthlyRange, summarize } from '../market-data.js';

const netOf = (gross) => compute({ gross, year: 2026 }).netMonthly;

test('parseCsv بيتعامل مع علامات التنصيص والفواصل جوّه الخانة', () => {
  const text = 'a,b,c\n1,"نص, فيه فاصلة",3\n4,"سطر\nجديد",6\n';
  const rows = parseCsv(text);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].b, 'نص, فيه فاصلة');
  assert.equal(rows[1].b, 'سطر\nجديد');
  assert.equal(rows[1].c, '6');
});

test('parseCsv بيفوّت السطور الفاضية وبيشيل BOM', () => {
  const rows = parseCsv('\uFEFFa,b\n1,2\n\n');
  assert.deepEqual(rows, [{ a: '1', b: '2' }]);
});

test('familyOf بيجمع المسميات المتقاربة', () => {
  assert.equal(familyOf('Call Center Agent (B1+ // B2 English)'), 'كول سنتر ودعم عملاء');
  assert.equal(familyOf('Customer Support Specialist'), 'كول سنتر ودعم عملاء');
  assert.equal(familyOf('Graphic Designer'), 'تصميم');
  assert.equal(familyOf('Data Entry Clerk – Accounting (Fresh Graduate)'), 'إدخال بيانات');
  assert.equal(familyOf('Senior Quality Manager'), 'جودة وإدارة تشغيل');
  assert.equal(familyOf('حاجة ملهاش علاقة'), 'مسميات تانية');
});

test('median بيشتغل على العدد الفردي والزوجي', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
});

test('monthlyRange بيحوّل السنوي لشهري وبيرفض الأرقام الغلط', () => {
  assert.deepEqual(monthlyRange({ salary_from: '6000', salary_to: '8000', period: 'monthly' }), {
    from: 6000,
    to: 8000,
  });
  assert.deepEqual(monthlyRange({ salary_from: '120000', salary_to: '120000', period: 'annual' }), {
    from: 10000,
    to: 10000,
  });
  assert.equal(monthlyRange({ salary_from: '', salary_to: '8000' }), null);
  assert.equal(monthlyRange({ salary_from: '0', salary_to: '8000' }), null);
});

test('summarize بيحسب الصافي بالحاسبة ويجمع العائلات', () => {
  const rows = [
    { title: 'Graphic Designer', company: 'أ', city: 'القاهرة', salary_from: '10000', salary_to: '10000', salary_type: 'gross', period: 'monthly', date_collected: '2026-12-13', source: 'Wuzzuf' },
    { title: 'Graphic Designer', company: 'ب', city: 'الجيزة', salary_from: '20000', salary_to: '20000', salary_type: 'gross', period: 'monthly', date_collected: '2026-12-12', source: 'Wuzzuf' },
    { title: 'Data Entry Clerk', company: 'ج', city: 'القاهرة', salary_from: '9000', salary_to: '9000', salary_type: 'net', period: 'monthly', date_collected: '2026-12-11', source: 'Wuzzuf' },
  ];
  const summary = summarize(rows, netOf);

  assert.equal(summary.count, 3);
  assert.equal(summary.netCount, 1);
  assert.equal(summary.companies, 3);
  assert.equal(summary.lastDate, '2026-12-13');
  assert.deepEqual(summary.sources, ['Wuzzuf']);

  const design = summary.families.find((f) => f.name === 'تصميم');
  assert.equal(design.count, 2);
  const expected = median([netOf(10000), netOf(20000)]);
  assert.equal(design.medianNet, expected);

  // السطر اللي مكتوب صافي بيدخل بالرقم زي ما هو
  const entry = summary.families.find((f) => f.name === 'إدخال بيانات');
  assert.equal(entry.medianNet, 9000);

  // النقط بتحتوي الإجمالي بس
  assert.equal(summary.points.length, 2);
});

test('بيانات العينة الحقيقية بتعدّي الشروط', () => {
  const csv = readFileSync(new URL('../data/market.csv', import.meta.url), 'utf8');
  const rows = parseCsv(csv);
  assert.ok(rows.length >= 30, 'العينة لازم تكون 30 سطر على الأقل');

  const summary = summarize(rows, netOf);
  assert.equal(summary.count, rows.length);

  for (const item of summary.rows) {
    assert.ok(item.net > 0 && item.net < 200000, 'صافي بره المدى: ' + item.net);
    assert.ok(item.net <= (item.gross ?? item.net) + 0.01, 'الصافي أكبر من الإجمالي');
  }

  for (const family of summary.topFamilies) {
    assert.ok(family.medianNet > 0);
  }
});
