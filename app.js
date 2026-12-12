import { compute, YEARS, MARTYRS_RATE } from './calc.js';

const $ = (id) => document.getElementById(id);

const input = $('gross');
const martyrs = $('martyrs');
const yearNote = $('year-note');

const state = { year: 2026 };

const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const money = (n) => nf2.format(Math.round(n * 100) / 100);
const money0 = (n) => nf0.format(Math.round(n));
const moneySmart = (n) => (Number.isInteger(Math.round(n * 100) / 100) ? nf0.format(n) : money(n));
const minus = (n) => (n > 0 ? '−' + money(n) : money(0));

function readGross() {
  const digits = input.value.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

function groupDigits(value) {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** يعيد تنسيق الحقل بألف فاصلة مع الحفاظ على موضع المؤشر بين الأرقام. */
function formatInput() {
  const caret = input.selectionStart ?? input.value.length;
  const before = input.value.slice(0, caret);
  const digitsBefore = before.replace(/[^\d]/g, '').length;

  const digits = input.value.replace(/[^\d]/g, '').slice(0, 9);
  const formatted = groupDigits(digits);
  if (input.value === formatted) return;
  input.value = formatted;

  let seen = 0;
  let pos = 0;
  for (; pos < formatted.length; pos += 1) {
    if (/\d/.test(formatted[pos])) {
      seen += 1;
      if (seen === digitsBefore) {
        pos += 1;
        break;
      }
    }
  }
  input.setSelectionRange(pos, pos);
}

function pct(rate) {
  const v = rate * 100;
  return `${Number.isInteger(v) ? v : v.toFixed(1)}%`;
}

function insuranceHint(r) {
  const { rules } = r;
  if (r.gross === 0) return '';
  if (r.gross > rules.maxWage) return `${pct(rules.employeeRate)} على ${money0(rules.maxWage)} جنيه، الحد الأقصى لأجر الاشتراك`;
  if (r.gross < rules.minWage) return `${pct(rules.employeeRate)} على ${money0(rules.minWage)} جنيه، الحد الأدنى لأجر الاشتراك`;
  return `${pct(rules.employeeRate)} من أجر الاشتراك`;
}

function bandLabel(band, index) {
  if (band.to === Infinity) return `ما زاد على ${money0(band.from)}`;
  if (band.from === 0) return `أول ${money0(band.to)}`;
  return `${money0(band.from)} – ${money0(band.to)}`;
}

function columnText(base) {
  if (base <= 600000) return 'حتى 600,000 جنيه';
  if (base <= 700000) return 'أكثر من 600,000 حتى 700,000 جنيه';
  if (base <= 800000) return 'أكثر من 700,000 حتى 800,000 جنيه';
  if (base <= 900000) return 'أكثر من 800,000 حتى 900,000 جنيه';
  if (base <= 1200000) return 'أكثر من 900,000 حتى 1,200,000 جنيه';
  return 'أكثر من 1,200,000 جنيه';
}

function renderYearNote() {
  if (state.year === 2026) {
    yearNote.textContent = 'حصة العامل في التأمينات 11%، وأجر الاشتراك بين 2,700 و16,700 جنيه شهريًا.';
  } else {
    yearNote.textContent = 'من 1 يناير 2027: حصة العامل 11.5%، وأجر الاشتراك بين 3,200 و19,300 جنيه. الحدود محسوبة بقاعدة المادة 53 من اللائحة التنفيذية، لأن إعلان الهيئة السنوي لم يكن قد صدر.';
  }
}

function render() {
  const gross = readGross();
  const r = compute({ gross, year: state.year, martyrs: martyrs.checked });

  // الرقم الكبير
  const net = Math.round(r.netMonthly * 100) / 100;
  const parts = nf2.format(net).split('.');
  $('net').querySelector('.int').textContent = parts[0];
  $('net').querySelector('.frac').textContent = '.' + (parts[1] ?? '00');

  if (gross > 0) {
    $('hero-sub').innerHTML =
      `خصم <b>${(r.deductionShare * 100).toFixed(1)}%</b> · ` +
      `صافي السنة <b>${money(r.netAnnual)}</b> جنيه`;
  } else {
    $('hero-sub').textContent = 'اكتب راتبك الإجمالي فوق عشان يبدأ الحساب.';
  }

  // التفصيل الشهري
  $('l-gross').textContent = money(gross);
  $('l-ins').textContent = minus(r.insurance);
  $('l-ins-hint').textContent = insuranceHint(r);
  $('l-tax').textContent = minus(r.monthlyTax);
  $('l-tax-hint').textContent = r.monthlyTax > 0
    ? 'على 12 شهر بنفس الراتب'
    : 'وعيك السنوي تحت حد الضريبة';
  $('l-net').textContent = money(r.netMonthly);

  $('l-martyr-row').hidden = !martyrs.checked;
  if (martyrs.checked) $('l-martyr').textContent = minus(r.martyrsMonthly);

  // الحساب السنوي
  $('a-gross').textContent = money(r.annualGross);
  $('a-ins').textContent = minus(r.annualInsurance);
  $('a-exempt').textContent = minus(r.exemption);
  $('a-base').textContent = money(r.taxableBase);
  $('a-base-hint').textContent = r.taxableBaseRaw < 0
    ? 'مفيش وعاء خاضع للضريبة'
    : (r.taxableBaseRaw === r.taxableBase
      ? 'بعد خصم التأمينات والإعفاء'
      : `قبل التقريب ${money(r.taxableBaseRaw)}`);
  $('a-tax').textContent = money(r.annualTax);

  // الشرائح
  const body = $('bands-body');
  body.textContent = '';

  if (r.bands.length === 0) {
    $('bands-intro').textContent = gross > 0
      ? 'الوعاء السنوي صفر أو أقل، فمفيش ضريبة كسب عمل على الراتب ده.'
      : 'اكتب راتبك عشان تشوف الشرائح.';
    const tr = document.createElement('tr');
    tr.className = 'zero';
    tr.innerHTML = '<td class="seg">مفيش وعاء خاضع للضريبة</td><td class="n rate">0%</td><td class="n">0</td><td class="n">0</td>';
    body.append(tr);
  } else {
    $('bands-intro').innerHTML =
      `الوعاء السنوي <b>${money0(r.taxableBase)}</b> جنيه، فوقع في عمود «${columnText(r.taxableBase)}». ` +
      'كل سعر بيتطبق على الجزء اللي في شريحته بس.';
    r.bands.forEach((band, i) => {
      const tr = document.createElement('tr');
      if (band.rate === 0) tr.className = 'zero';
      tr.innerHTML =
        `<td class="seg">${bandLabel(band, i)}</td>` +
        `<td class="n rate">${pct(band.rate)}</td>` +
        `<td class="n">${moneySmart(band.amount)}</td>` +
        `<td class="n">${moneySmart(band.tax)}</td>`;
      body.append(tr);
    });
  }

  const note = $('band-note');
  if (r.zeroBandDropped) {
    note.hidden = false;
    note.textContent = 'وعيك عدّى 600,000 جنيه، فالقانون بيسقّط شريحة الـ0% عن الدخل كله مش عن الزيادة بس. ده اللي بيعمل القفزة في الضريبة عند الحد ده.';
  } else {
    note.hidden = true;
  }

  // أزرار الأرقام السريعة
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.setAttribute('aria-pressed', String(Number(chip.dataset.amount) === gross));
  });
}

input.addEventListener('input', () => {
  formatInput();
  render();
});

input.addEventListener('blur', () => {
  formatInput();
});

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    input.value = groupDigits(chip.dataset.amount);
    render();
  });
});

document.querySelectorAll('.seg').forEach((seg) => {
  seg.addEventListener('click', () => {
    state.year = Number(seg.dataset.year);
    document.querySelectorAll('.seg').forEach((s) => {
      s.setAttribute('aria-pressed', String(s === seg));
    });
    renderYearNote();
    render();
  });
});

martyrs.addEventListener('change', render);

formatInput();
renderYearNote();
render();

// تصدير للاختبار اليدوي في الكونسول
window.__salary = { compute, YEARS, MARTYRS_RATE };
