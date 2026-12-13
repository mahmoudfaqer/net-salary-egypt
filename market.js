// قسم «السوق»: بيقرا data/market.csv ويعرضه جنب الحاسبة.
//
// كل رقم إجمالي في الملف بيتحوّل لصافي بدالة الحاسبة نفسها (compute)،
// عشان الصافي على الصفحة يبقى نفس اللي الحاسبة فوق بتطلعه.

import { compute } from './calc.js';
import { parseCsv, summarize } from './market-data.js';

const CSV_URL = 'data/market.csv';

const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

const money = (value) => (value === null || value === undefined ? '—' : nf0.format(Math.round(value)));

const netOf = (gross) => compute({ gross, year: 2026 }).netMonthly;

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

function statCard(label, value, hint) {
  const wrap = document.createElement('div');
  wrap.className = 'stat';
  const l = document.createElement('p');
  l.className = 'stat-label';
  l.textContent = label;
  const v = document.createElement('p');
  v.className = 'stat-value';
  v.textContent = value;
  wrap.append(l, v);
  if (hint) {
    const h = document.createElement('p');
    h.className = 'stat-hint';
    h.textContent = hint;
    wrap.append(h);
  }
  return wrap;
}

function renderStats(summary) {
  const box = document.getElementById('market-stats');
  if (!box) return;
  box.textContent = '';

  const dateText = summary.lastDate
    ? new Date(summary.lastDate + 'T00:00:00').toLocaleDateString('ar-EG-u-nu-latn', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
    : '—';

  box.append(
    statCard('سطور في العينة', nf0.format(summary.count), 'كل سطر إعلان فتحته وقريت الرقم فيه'),
    statCard('آخر جمع', dateText, summary.sources.length ? 'المصدر: ' + summary.sources.join('، ') : ''),
    statCard('وسيط الصافي', money(summary.medianNet) + ' جنيه', 'شهريًا، على كل السطور'),
    statCard('شركات', nf0.format(summary.companies), 'الشركة اللي نزلت الإعلان'),
  );
}

function renderFamilies(summary) {
  const box = document.getElementById('market-titles');
  if (!box) return;
  box.textContent = '';

  const list = document.createElement('ol');
  list.className = 'families';

  for (const family of summary.topFamilies) {
    const item = document.createElement('li');
    item.className = 'family';

    const head = document.createElement('div');
    head.className = 'family-head';

    const name = document.createElement('span');
    name.className = 'family-name';
    name.textContent = family.name;

    const count = document.createElement('span');
    count.className = 'family-count';
    count.textContent = family.count === 1 ? 'سطر واحد' : family.count + ' سطور';

    head.append(name, count);

    const value = document.createElement('p');
    value.className = 'family-value';
    const strong = document.createElement('b');
    strong.textContent = money(family.medianNet);
    value.append(strong, document.createTextNode(' جنيه صافي · الوسيط'));

    const range = document.createElement('p');
    range.className = 'family-range';
    range.textContent = family.count > 1
      ? 'من ' + money(family.minNet) + ' لـ ' + money(family.maxNet) + ' جنيه'
      : 'سطر واحد في العينة، مش وسيط';

    item.append(head, value, range);
    list.append(item);
  }

  box.append(list);
}

function renderChart(summary) {
  const host = document.getElementById('market-chart');
  if (!host) return;
  host.textContent = '';

  // على الموبايل الرسمة بتاخد عرض أقل، فبنكبّر الوحدات عشان الأرقام تفضل مقروءة
  const narrow = window.matchMedia('(max-width: 560px)').matches;
  const W = narrow ? 420 : 720;
  const H = narrow ? 360 : 400;
  const pad = narrow
    ? { top: 34, right: 12, bottom: 50, left: 62 }
    : { top: 44, right: 22, bottom: 56, left: 76 };
  const xStep = narrow ? 40000 : 40000;
  const yStep = 20000;

  const maxGross = Math.max(40000, ...summary.points.map((p) => p.gross));
  const maxNet = Math.max(40000, ...summary.points.map((p) => p.net));
  const xMax = Math.ceil(maxGross / 20000) * 20000;
  const yMax = Math.ceil(Math.max(maxNet, netOf(xMax)) / 20000) * 20000;

  const x = (value) => pad.left + (value / xMax) * (W - pad.left - pad.right);
  const y = (value) => H - pad.bottom - (value / yMax) * (H - pad.top - pad.bottom);

  const svg = svgEl('svg', {
    viewBox: '0 0 ' + W + ' ' + H,
    role: 'img',
    'aria-labelledby': 'market-chart-title market-chart-desc',
    class: 'chart',
  });
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const title = svgEl('title', { id: 'market-chart-title' });
  title.textContent = 'العلاقة بين الراتب الإجمالي والصافي';
  const desc = svgEl('desc', { id: 'market-chart-desc' });
  desc.textContent =
    'خط الحاسبة بيوضح صافي أي إجمالي حسب قواعد 2026، والنقط هي إعلانات العينة اللي ذكرت الإجمالي.';
  svg.append(title, desc);

  // شبكة أفقية ورأسية بأرقام لاتينية
  const step = yStep;
  for (let value = 0; value <= yMax; value += step) {
    svg.append(svgEl('line', {
      x1: pad.left, x2: W - pad.right, y1: y(value), y2: y(value), class: 'chart-grid',
    }));
    const label = svgEl('text', {
      x: pad.left - 10, y: y(value) + 4, class: 'chart-tick', 'text-anchor': 'end',
    });
    label.textContent = nf0.format(value);
    svg.append(label);
  }
  for (let value = 0; value <= xMax; value += xStep) {
    svg.append(svgEl('line', {
      x1: x(value), x2: x(value), y1: pad.top, y2: H - pad.bottom, class: 'chart-grid',
    }));
    const anchor = value === 0 ? 'start' : (value >= xMax ? 'end' : 'middle');
    const label = svgEl('text', {
      x: x(value), y: H - pad.bottom + 22, class: 'chart-tick', 'text-anchor': anchor,
    });
    label.textContent = nf0.format(value);
    svg.append(label);
  }

  // محاور
  svg.append(svgEl('line', {
    x1: pad.left, x2: W - pad.right, y1: H - pad.bottom, y2: H - pad.bottom, class: 'chart-axis',
  }));
  svg.append(svgEl('line', {
    x1: pad.left, x2: pad.left, y1: pad.top, y2: H - pad.bottom, class: 'chart-axis',
  }));

  // الخط اللي بيمثل الإجمالي من غير أي خصم
  const refTop = Math.min(xMax, yMax);
  svg.append(svgEl('line', {
    x1: x(0), y1: y(0), x2: x(refTop), y2: y(refTop), class: 'chart-ref',
  }));

  // منحنى الحاسبة
  let path = '';
  const samples = 80;
  for (let i = 0; i <= samples; i += 1) {
    const gross = (xMax / samples) * i;
    const net = netOf(gross);
    path += (i === 0 ? 'M' : 'L') + x(gross).toFixed(1) + ' ' + y(net).toFixed(1) + ' ';
  }
  svg.append(svgEl('path', { d: path.trim(), class: 'chart-curve' }));

  // نقط الإعلانات
  for (const point of summary.points) {
    const dot = svgEl('circle', { cx: x(point.gross), cy: y(point.net), r: 4.5, class: 'chart-dot' });
    const tip = svgEl('title');
    tip.textContent =
      point.title + ': إجمالي ' + money(point.gross) + ' ← صافي ' + money(point.net) + ' جنيه';
    dot.append(tip);
    svg.append(dot);
  }

  // عناوين المحاور
  const xLabel = svgEl('text', {
    x: (pad.left + W - pad.right) / 2, y: H - 8, class: 'chart-label', 'text-anchor': 'middle',
  });
  xLabel.textContent = 'الراتب الإجمالي شهريًا (جنيه)';
  const yLabel = svgEl('text', {
    x: 0,
    y: 0,
    class: 'chart-label',
    'text-anchor': 'middle',
    transform: 'translate(' + (narrow ? 14 : 16) + ' ' + (pad.top + H - pad.bottom) / 2 + ') rotate(-90)',
  });
  yLabel.textContent = 'الصافي شهريًا (جنيه)';
  svg.append(xLabel, yLabel);

  host.append(svg);
}

function renderTable(summary) {
  const body = document.getElementById('market-table-body');
  const count = document.getElementById('market-table-count');
  if (!body) return;
  body.textContent = '';
  if (count) count.textContent = nf0.format(summary.count);

  const sorted = [...summary.rows].sort((a, b) => b.net - a.net);

  for (const item of sorted) {
    const row = item.row;
    const tr = document.createElement('tr');

    const title = document.createElement('td');
    const link = document.createElement('a');
    link.href = row.url;
    link.rel = 'noopener';
    link.textContent = row.title;
    title.append(link);

    const company = document.createElement('td');
    company.textContent = row.company;

    const city = document.createElement('td');
    city.textContent = row.city;

    const gross = document.createElement('td');
    gross.className = 'n';
    gross.textContent = item.gross === null
      ? '—'
      : money(item.gross) + (String(row.salary_type).toLowerCase() === 'net' ? '' : '');
    if (String(row.salary_type).toLowerCase() === 'net') {
      gross.textContent = '—';
      gross.title = 'الإعلان كتب الرقم صافي';
    }

    const net = document.createElement('td');
    net.className = 'n';
    net.textContent = money(item.net);

    const kind = document.createElement('td');
    kind.textContent = String(row.salary_type).toLowerCase() === 'net' ? 'صافي' : 'إجمالي';

    tr.append(title, company, city, gross, net, kind);
    body.append(tr);
  }
}

function renderMethod(summary) {
  const box = document.getElementById('market-method');
  if (!box) return;
  box.textContent = '';
  box.append(
    document.createTextNode(
      'طريقة الحساب: الوسيط بيتحسب على منتصف المدى اللي الإعلان كاتبه، يعني إعلان من '
      + money(10000) + ' لـ ' + money(35000) + ' بيدخل بـ ' + money(22500) + '. '
    ),
    document.createTextNode(
      nf0.format(summary.netCount) + ' سطور من ' + nf0.format(summary.count)
      + ' مكتوب عليها «صافي» في الإعلان نفسه، والباقي إجمالي والحاسبة هي اللي بتحوّله.'
    ),
  );
}

function renderCaveat(summary) {
  const updated = document.getElementById('market-updated');
  if (updated) {
    updated.textContent = summary.lastDate
      ? 'آخر تحديث للعينة: ' + summary.lastDate + ' · ' + nf0.format(summary.count) + ' سطر'
      : '';
  }
}

let latestSummary = null;
let resizeTimer = 0;

window.addEventListener('resize', () => {
  if (!latestSummary) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderChart(latestSummary), 150);
});

async function main() {
  const section = document.getElementById('market');
  if (!section) return;

  try {
    const response = await fetch(CSV_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const rows = parseCsv(await response.text());
    const summary = summarize(rows, netOf);

    if (summary.count === 0) throw new Error('مفيش سطور');

    latestSummary = summary;

    renderStats(summary);
    renderFamilies(summary);
    renderChart(summary);
    renderMethod(summary);
    renderTable(summary);
    renderCaveat(summary);
    section.dataset.state = 'ready';
  } catch (error) {
    section.dataset.state = 'failed';
    const note = document.getElementById('market-fallback');
    if (note) note.hidden = false;
    const stats = document.getElementById('market-stats');
    if (stats) stats.textContent = '';
  }
}

main();
