// اختبارات تثبّت الحساب على حالات محسوبة باليد من نصوص القانون.
// التشغيل: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  compute,
  taxForBase,
  bandsFor,
  roundBase,
  PERSONAL_EXEMPTION,
  MARTYRS_RATE,
} from '../calc.js';

const near = (actual, expected, message) => {
  assert.ok(
    Math.abs(actual - expected) < 0.005,
    `${message}: expected ${expected}, got ${actual}`,
  );
};

test('الإعفاء الشخصي 20,000 جنيه ومساهمة الشهداء 0.05%', () => {
  assert.equal(PERSONAL_EXEMPTION, 20000);
  assert.equal(MARTYRS_RATE, 0.0005);
});

test('الوعاء يُقرَّب لأقرب عشرة جنيهات أقل', () => {
  assert.equal(roundBase(86436), 86430);
  assert.equal(roundBase(86430), 86430);
  assert.equal(roundBase(9), 0);
  assert.equal(roundBase(-500), 0);
});

test('عمود الوعاء يتحدد بالدخل كله، والشرائح الأدنى تسقط فوق 600,000', () => {
  // 600,000 جنيه: الشريحة الصفرية سارية على أول 40,000
  near(taxForBase(600000), 124750, 'ضريبة وعاء 600,000');
  // 600,010 جنيه: الوعاء انتقل لعمود أعلى فسقطت شريحة الصفر عن الدخل كله
  near(taxForBase(600010), 128752.5, 'ضريبة وعاء 600,010');
  assert.equal(bandsFor(600000)[0].rate, 0);
  assert.equal(bandsFor(600010)[0].rate, 0.1);
});

test('حدود الأعمدة الأخرى', () => {
  // 800,000 جنيه: لا يزال في عمود «أكثر من 700,000 حتى 800,000» الذي يبدأ بسعر 15%
  near(taxForBase(800000), 70000 * 0.15 + 130000 * 0.20 + 200000 * 0.225 + 400000 * 0.25, 'ضريبة وعاء 800,000');
  // 800,010 جنيه: انتقل لعمود 20% فسقطت شريحة الـ15%
  near(taxForBase(800010), 200000 * 0.20 + 200000 * 0.225 + 400010 * 0.25, 'ضريبة وعاء 800,010');
  // 900,000 جنيه: عمود «أكثر من 800,000 حتى 900,000» يبدأ بسعر 20%
  near(taxForBase(900000), 200000 * 0.20 + 200000 * 0.225 + 500000 * 0.25, 'ضريبة وعاء 900,000');
  // 1,000,000 جنيه: عمود 22.5% — 240,000 جنيه (مثال منشور على نصوص المادة 8)
  near(taxForBase(1000000), 400000 * 0.225 + 600000 * 0.25, 'ضريبة وعاء 1,000,000');
  // 1,200,000 جنيه: لا يزال في عمود 22.5% — أول 400,000 بـ22.5% والباقي 25%
  near(taxForBase(1200000), 400000 * 0.225 + 800000 * 0.25, 'ضريبة وعاء 1,200,000');
  // 1,200,010 جنيه: انتقل لعمود 25% ثم 27.5% على الزائد
  near(taxForBase(1200010), 1200000 * 0.25 + 10 * 0.275, 'ضريبة وعاء 1,200,010');
  assert.equal(bandsFor(1200010)[0].rate, 0.25);
});

test('راتب 5,000: أقل من أي ضريبة، التأمينات 11%', () => {
  const r = compute({ gross: 5000 });
  assert.equal(r.insurableWage, 5000);
  near(r.insurance, 550, 'تأمينات شهرية');
  assert.equal(r.taxableBase, 33400);
  near(r.annualTax, 0, 'الضريبة السنوية');
  near(r.netMonthly, 4450, 'الصافي الشهري');
});

test('راتب 10,000: أول ضريبة فعلية', () => {
  const r = compute({ gross: 10000 });
  near(r.insurance, 1100, 'تأمينات شهرية');
  assert.equal(r.annualGross, 120000);
  assert.equal(r.annualInsurance, 13200);
  assert.equal(r.taxableBase, 86800);
  near(r.annualTax, 7110, 'الضريبة السنوية');
  near(r.monthlyTax, 592.5, 'الضريبة الشهرية');
  near(r.netMonthly, 8307.5, 'الصافي الشهري');
});

test('راتب 25,000: التأمينات تتوقف عند الحد الأقصى 16,700', () => {
  const r = compute({ gross: 25000 });
  assert.equal(r.insurableWage, 16700);
  near(r.insurance, 1837, 'تأمينات شهرية');
  assert.equal(r.annualInsurance, 22044);
  assert.equal(r.taxableBase, 257950);
  near(r.annualTax, 42788.75, 'الضريبة السنوية');
  near(r.netMonthly, 25000 - 1837 - 42788.75 / 12, 'الصافي الشهري');
});

test('راتب 55,000: الوعاء في عمود 600,000–700,000', () => {
  const r = compute({ gross: 55000 });
  assert.equal(r.taxableBase, 617950);
  near(r.annualTax, 133237.5, 'الضريبة السنوية');
  near(r.monthlyTax, 11103.125, 'الضريبة الشهرية');
});

test('راتب 150,000: الشريحة العليا 27.5%', () => {
  const r = compute({ gross: 150000 });
  assert.equal(r.taxableBase, 1757950);
  near(r.annualTax, 453436.25, 'الضريبة السنوية');
  near(r.monthlyTax, 37786.3541666667, 'الضريبة الشهرية');
});

test('راتب 2,500: أقل من الحد الأدنى لأجر الاشتراك 2,700', () => {
  const r = compute({ gross: 2500 });
  assert.equal(r.insurableWage, 2700);
  near(r.insurance, 297, 'تأمينات شهرية');
  assert.equal(r.taxableBase, 6430);
  near(r.annualTax, 0, 'الضريبة السنوية');
  near(r.netMonthly, 2203, 'الصافي الشهري');
});

test('بدون راتب: كله أصفار بلا قسمة على صفر', () => {
  const r = compute({ gross: 0 });
  assert.equal(r.insurance, 0);
  assert.equal(r.annualTax, 0);
  assert.equal(r.netMonthly, 0);
  assert.equal(r.deductionShare, 0);
});

test('مساهمة صندوق الشهداء تُخصم من الصافي ولا تُخصم من الوعاء الضريبي', () => {
  const plain = compute({ gross: 10000 });
  const withFund = compute({ gross: 10000, martyrs: true });
  near(withFund.martyrsMonthly, 5, 'مساهمة الشهداء');
  assert.equal(withFund.annualTax, plain.annualTax);
  near(withFund.netMonthly, plain.netMonthly - 5, 'الصافي بعد المساهمة');
});

test('2027: حصة العامل 11.5% وحدود الأجر 3,200 و19,300', () => {
  const r = compute({ gross: 25000, year: 2027 });
  assert.equal(r.rules.employeeRate, 0.115);
  assert.equal(r.insurableWage, 19300);
  near(r.insurance, 2219.5, 'تأمينات شهرية');
  assert.equal(r.annualInsurance, 26634);
  assert.equal(r.taxableBase, 253360);
  near(r.annualTax, 41756, 'الضريبة السنوية');
  near(r.netMonthly, 25000 - 2219.5 - 41756 / 12, 'الصافي الشهري');
});

test('2027: راتب تحت الحد الأدنى الجديد', () => {
  const r = compute({ gross: 3000, year: 2027 });
  assert.equal(r.insurableWage, 3200);
  near(r.insurance, 368, 'تأمينات شهرية');
  assert.equal(r.taxableBase, 11580);
  near(r.annualTax, 0, 'الضريبة السنوية');
  near(r.netMonthly, 2632, 'الصافي الشهري');
});
