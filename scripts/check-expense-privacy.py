"""Validate the public expense schema and prevent receipt metadata publication."""
from pathlib import Path
import html
import json
import re
import subprocess


ROOT = Path(__file__).resolve().parent.parent
CLOCK = re.compile(r'(?<!\d)(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?!\d)')
PUBLIC_ID = re.compile(r'exp-[a-f0-9]{12}')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def keys(value, expected, label):
    require(isinstance(value, dict) and set(value) == set(expected), f'{label}: unexpected fields')


def check(root=ROOT):
    document = (root / 'index.html').read_text()
    match = re.search(r'<section id="expenses"[^>]*>.*?</section>', document, re.S)
    require(match is not None, 'Expense section missing')
    section = match.group(0)
    ledger_text = (root / 'data/expense-receipts.json').read_text()
    ledger = json.loads(ledger_text)
    keys(ledger, ['version', 'visibility', 'days', 'wonPayments', 'refunds'], 'Public ledger')
    require(ledger['version'] == 2 and ledger['visibility'] == 'public', 'Public schema required')
    readme = (root / 'README.md').read_text()
    policy = re.search(r'<!-- expense-management:start -->(.*?)<!-- expense-management:end -->', readme, re.S)
    require(policy is not None, 'Expense publication policy missing')
    public_text = section + ledger_text + policy.group(1)
    require(not CLOCK.search(public_text), 'Exact receipt times must stay in the private ledger')
    require(not re.search(r'data-receipt-id|receiptNumber|libfile[_-]|library\?file_id|user\.library-file-id', public_text, re.I), 'Private receipt/file identifiers found')
    require(not re.search(r'(?:card|approval|transaction|reservation)(?:Number|Id|Code)', public_text, re.I), 'Payment or reservation metadata found')
    require(not re.search(r'(?:영수증|승인|거래|예약|카드)\s*(?:번호|ID|NO)\s*[:#：]?\s*\d+', public_text, re.I), 'Receipt or payment identifier in public text')
    require(not re.search(r'(?<![\w])(?:\d[ -]?){13,19}(?!\d)', public_text), 'Long payment identifier in public text')
    require(not re.search(r'<(?:script|iframe|img)\b|<input\b[^>]*type=["\']hidden', section, re.I), 'Hidden or embedded receipt content is not allowed')
    ids = set()
    expected_rows = {}
    dates = set()
    for day in ledger['days']:
        keys(day, ['date', 'currency', 'items'], 'Day')
        require(re.fullmatch(r'\d{4}-\d{2}-\d{2}', day['date']) is not None, 'Date format')
        require(day['date'] not in dates, 'Duplicate date')
        dates.add(day['date'])
        require(day['currency'] == 'JPY', 'Daily currency must be JPY')
        table = re.search(r'<table\b[^>]*data-expense-date="' + day['date'] + r'"[^>]*>(.*?)</table>', section, re.S)
        require(table is not None, 'Daily table missing')
        for item in day['items']:
            keys(item, ['id', 'category', 'item', 'quantity', 'amount'], 'Item')
            require(PUBLIC_ID.fullmatch(item['id']) is not None and item['id'] not in ids, 'Use a unique opaque item ID')
            ids.add(item['id'])
            require(type(item['amount']) is int, 'Amount must be whole yen')
            require(item['category'] in ['숙박', '식비·간식', '쇼핑·생활용품', '관광'], 'Unknown category')
            expected_rows[item['id']] = ('yen', item['amount'])
            require(f'data-expense-id="{item["id"]}"' in table.group(1), 'Item is in the wrong date table')
            require(html.escape(item['item']) in table.group(1), 'Item label mismatch')
        total = sum(item['amount'] for item in day['items'])
        rendered = sum(map(int, re.findall(r'data-amount-yen="(-?\d+)"', table.group(1))))
        require(total == rendered, 'Daily amount mismatch')
    for payment in ledger['wonPayments']:
        keys(payment, ['id', 'item', 'quantity', 'amount', 'currency'], 'Won payment')
        require(PUBLIC_ID.fullmatch(payment['id']) is not None and payment['id'] not in ids, 'Use a unique opaque payment ID')
        ids.add(payment['id'])
        require(payment['currency'] == 'KRW' and type(payment['amount']) is int, 'KRW payment format')
        expected_rows[payment['id']] = ('won', payment['amount'])
    for refund in ledger['refunds']:
        keys(refund, ['date', 'amountYen', 'status'], 'Refund')
        require(re.fullmatch(r'\d{4}-\d{2}-\d{2}', refund['date']) is not None, 'Refund date format')
        require(type(refund['amountYen']) is int and refund['amountYen'] >= 0, 'Refund amount format')
        require(refund['status'] in ['unconfirmed', 'received'], 'Refund status format')
    actual_rows = re.findall(r'<tr data-expense-id="([^"]+)" data-amount-(yen|won)="(-?\d+)"', section)
    require(len(actual_rows) == len(expected_rows), 'Missing or repeated expense row')
    require({rid:(currency,int(amount)) for rid,currency,amount in actual_rows} == expected_rows, 'Expense amounts differ from public data')
    # Staged private files are blocked even if deliberately added despite .gitignore.
    result = subprocess.run(['git', 'ls-files', '-z'], cwd=root, capture_output=True)
    if result.returncode == 0:
        tracked = result.stdout.decode().split('\0')
        require(not any(re.search(r'(^|/)(private|upload|receipt-originals)/|Private_Ledger|private-ledger|(^|/)IMG_.*\.(jpe?g|png)$', p, re.I) for p in tracked), 'Private ledger or original photo is tracked')
    return len(expected_rows)


if __name__ == '__main__':
    count = check()
    print(f'Expense privacy check passed: {count} public items; private receipt fields excluded.')
