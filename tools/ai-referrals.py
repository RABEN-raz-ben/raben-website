"""Aggregate Cloudflare Web Analytics Referer/Visits rows offline. No per-visitor data."""
import csv
import sys
from urllib.parse import urlsplit

HOSTS = {
    'ChatGPT': {'chatgpt.com', 'www.chatgpt.com', 'chat.openai.com'},
    'Gemini': {'gemini.google.com'},
    'Perplexity': {'perplexity.ai', 'www.perplexity.ai'},
    'Copilot': {'copilot.microsoft.com', 'copilot.cloud.microsoft'},
}


def classify(value):
    raw = value.strip()
    try:
        host = urlsplit(raw if '://' in raw else '//' + raw).hostname
    except ValueError:
        return None
    return next((name for name, hosts in HOSTS.items() if host in hosts), None)


def summarize(rows):
    counts = dict.fromkeys(HOSTS, 0)
    total = 0
    for index, row in enumerate(rows, 1):
        if not row or all(not col.strip() for col in row):
            continue
        if len(row) != 2:
            raise ValueError(f"Expected two columns on row {index}")
        source, raw = [col.strip() for col in row]
        if index == 1 and source.lower() in ('referer','referrer','referer host','referrer host','host') and raw.lower() == 'visits':
            continue
        if not raw.isdecimal():
            raise ValueError(f"Expected an unformatted nonnegative visits count on row {index}")
        n = int(raw)
        total += n
        key = classify(source)
        if key:
            counts[key] += n
    return counts, total


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as file:
        counts, total = summarize(csv.reader(file))
    for name, visits in counts.items():
        print(f'{name}: {visits}')
    print(f'Identified AI referrals within supplied rows: {sum(counts.values())} / {total}')
    print('Not a count of AI mentions, recommendations, unique users or sales.')
