#!/usr/bin/env python3
"""مراجعة data/market.csv قبل أي تحديث.

بيتأكد من: الأعمدة، صيغة التاريخ، وجود لينك لكل سطر، التكرار،
الأرقام الشاذة، ونوع الراتب (إجمالي/صافي) والدورة (شهري/سنوي).

الاستخدام: python3 scripts/validate_market.py [مسار الملف]
بيرجع بكود 0 لو الملف سليم، وكود 1 لو فيه مشكلة، وبيطبع رقم السطر.
"""
import csv
import datetime
import re
import sys
from urllib.parse import urlparse

PATH = sys.argv[1] if len(sys.argv) > 1 else "data/market.csv"

COLUMNS = [
    "date_collected", "source", "url", "company", "title", "city",
    "years_experience", "salary_from", "salary_to", "salary_type",
    "period", "notes",
]

MONTHLY_MIN = 2000
MONTHLY_MAX = 200000
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def normalize_url(url):
    """مفتاح للمقارنة: من غير بروتوكول ولا شرطة أخيرة ولا query."""
    parsed = urlparse(url.strip())
    host = parsed.netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    path = parsed.path.rstrip("/")
    return host + path


def check_row(n, row, today, seen):
    errors = []
    if len(row) != len(COLUMNS):
        return ["عدد الحقول %d مش %d" % (len(row), len(COLUMNS))]

    rec = dict(zip(COLUMNS, row))

    date_text = rec["date_collected"].strip()
    collected = None
    if not DATE_RE.match(date_text):
        errors.append("تاريخ الجمع «%s» مش بصيغة YYYY-MM-DD" % date_text)
    else:
        try:
            collected = datetime.date.fromisoformat(date_text)
        except ValueError:
            errors.append("تاريخ الجمع «%s» مش تاريخ حقيقي" % date_text)
    if collected:
        if collected > today:
            errors.append("تاريخ الجمع «%s» في المستقبل" % date_text)
        if collected.year < 2024:
            errors.append("تاريخ الجمع «%s» أقدم من 2024" % date_text)

    for field in ("source", "company", "title", "city"):
        if not rec[field].strip():
            errors.append("خانة %s فاضية" % field)

    url = rec["url"].strip()
    if not url:
        errors.append("مفيش لينك")
    else:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            errors.append("اللينك «%s» مش لينك http/https سليم" % url)
        else:
            key = normalize_url(url)
            if key in seen:
                errors.append("لينك مكرر، موجود كمان في سطر %d" % seen[key])
            else:
                seen[key] = n

    salary_type = rec["salary_type"].strip().lower()
    if salary_type not in ("gross", "net"):
        errors.append("salary_type «%s» لازم gross أو net" % rec["salary_type"])

    period = rec["period"].strip().lower()
    if period not in ("monthly", "annual"):
        errors.append("period «%s» لازم monthly أو annual" % rec["period"])

    values = {}
    for field in ("salary_from", "salary_to"):
        raw = rec[field].strip().replace(",", "")
        if not raw:
            errors.append("خانة %s فاضية" % field)
            continue
        try:
            value = int(raw)
        except ValueError:
            errors.append("%s «%s» مش رقم صحيح" % (field, rec[field]))
            continue
        if value <= 0:
            errors.append("%s لازم يكون أكبر من صفر" % field)
            continue
        values[field] = value

    if len(values) == 2:
        if values["salary_from"] > values["salary_to"]:
            errors.append("salary_from أكبر من salary_to")
        if period in ("monthly", "annual"):
            for field in ("salary_from", "salary_to"):
                monthly = values[field] / 12 if period == "annual" else values[field]
                if monthly < MONTHLY_MIN or monthly > MONTHLY_MAX:
                    errors.append(
                        "%s = %d جنيه، يعني %s جنيه شهريًا، بره المدى المسموح %d–%d"
                        % (field, values[field], format(round(monthly), ","),
                           MONTHLY_MIN, MONTHLY_MAX)
                    )

    years = rec["years_experience"].strip()
    if years:
        try:
            y = int(years)
            if y < 0 or y > 50:
                errors.append("years_experience «%s» بره المدى 0–50" % years)
        except ValueError:
            errors.append("years_experience «%s» مش رقم صحيح" % years)

    return errors


def main():
    today = datetime.date.today()
    try:
        with open(PATH, newline="", encoding="utf-8") as fh:
            rows = list(csv.reader(fh))
    except FileNotFoundError:
        print("مش لاقي الملف %s" % PATH)
        return 1

    if not rows:
        print("الملف فاضي")
        return 1

    header = [c.strip() for c in rows[0]]
    if header != COLUMNS:
        print("الأعمدة غلط.")
        print("المتوقع: %s" % ",".join(COLUMNS))
        print("الموجود: %s" % ",".join(header))
        return 1

    data = [r for r in rows[1:] if any(cell.strip() for cell in r)]
    if not data:
        print("مفيش ولا سطر بيانات")
        return 1

    seen = {}
    errors = []
    for index, row in enumerate(data, start=2):
        for message in check_row(index, row, today, seen):
            errors.append("سطر %d: %s" % (index, message))

    if errors:
        print("الملف فيه %d مشكلة:" % len(errors))
        for message in errors:
            print(" - " + message)
        return 1

    sources = sorted({r[1].strip() for r in data})
    dates = sorted(r[0].strip() for r in data)
    print("الملف سليم: %d سطر، %d مصدر، آخر جمع %s." % (len(data), len(sources), dates[-1]))
    print("المصادر: " + "، ".join(sources))
    return 0


if __name__ == "__main__":
    sys.exit(main())
