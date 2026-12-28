"""Synchronise CrewPoint static pages. Run from the repository root."""
import argparse
import html
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from check_materials import check_materials

catalog = json.loads(Path('tools/catalog.json').read_text(encoding='utf-8'))
plans, contacts = catalog['plans'], catalog['contacts']
office, owners = catalog['office'], catalog['owners']
escape = html.escape
returning = ('renew', 'contract', 'full')
order = ['docs', 'start', 'pro', *returning, 'upgrade', 'crab', 'start-crab', 'global']


def replace(text, pattern, value, count=1):
    """Stop on markup drift instead of silently publishing a partial update."""
    new, n = re.subn(pattern, value if callable(value) else lambda _: value, text, flags=re.S)
    if n != count:
        raise ValueError(f'{pattern} — найдено {n}, ожидалось {count}')
    return new


def slot(text, before, value, after='<'):
    content = '.*?' if after.startswith(('<option', '</ul>', '\n    </div>')) else '[^<>\n]*?'
    return replace(text, f'({before}){content}(?={after})', lambda m: m[1] + value)


def number(n):
    return f'{n:,}'.replace(',', ' ')


def fee(key):
    item = plans[key]
    if item['price'] is None:
        return 'По запросу'
    return ('от ' if item.get('from') else '') + number(item['price']) + ' ₽'


def payments(key):
    return [plans[s['plan']]['price'] if 'plan' in s else s['price']
            for s in plans[key].get('steps', [])]


def schedule():
    def hours(pair):
        return f'{pair[0]:02}:00–{pair[1]:02}:00'
    return f"Пн–пт {hours(office['weekdays'])} · Сб {hours(office['saturday'])} {office['label']} · Вс выходной"


def channels(person):
    phone = person['phone']
    return {'phone': '+' + phone,
            'phoneDisplay': f'+7 ({phone[1:4]}) {phone[4:7]}-{phone[7:9]}-{phone[9:]}',
            'tg': 'https://t.me/' + person['tg'], 'wa': 'https://wa.me/' + phone}


def config(text):
    fields = {**channels(contacts['main']), 'email': contacts['email'], 'office': office}
    for key, value in channels(contacts['owner']).items():
        fields['phoneOwnerDisplay' if key == 'phoneDisplay' else key + 'Owner'] = value
    for key, value in fields.items():
        text = slot(text, rf'\n    {key}: +', json.dumps(value, ensure_ascii=False), r',\n')
    return slot(text, "waText: +'", fields['wa'], r'\?')


def contact_info(text, person):
    ch = channels(person)
    text = re.sub(r'(tel:|data-copy=")\+7\d{10}', lambda m: m[1] + ch['phone'], text)
    text = re.sub(r'\+7 \(\d{3}\) \d{3}-\d\d-\d\d', ch['phoneDisplay'], text)
    text = re.sub(r'https://t.me/\w+', ch['tg'], text)
    text = re.sub(r'https://wa.me/\d+', ch['wa'], text)
    text = re.sub(r'(?<=[> ])@\w+(?=<)', '@' + person['tg'], text)
    text = re.sub(r'[\w.+-]+@[\w.-]+\.[a-z]+', contacts['email'], text)
    return re.sub(r'(?<=class="office-hours">)[^<]*', schedule(), text)


def rate(key):
    item = plans[key]
    name = escape(item['name'])
    price = fee(key).replace(' ', '\u00a0')
    open_attr = ' open' if key == 'start' else ''
    label = 'Уточнить стоимость' if item['price'] is None else 'Обсудить пакет'
    rows = ''.join(f'<li><span>{escape(step["name"])}</span><strong>{number(cost)} ₽</strong></li>'
                   for step, cost in zip(item.get('steps', []), payments(key)))
    stages = f'\n          <ol>{rows}</ol>' if rows else ''
    return f'''      <details class="guide-rate" name="fees" data-fee="{key}"{open_attr}>
        <summary><span>{name}</span><b>{price}</b><svg class="symbol" aria-hidden="true"><use href="#chevron"/></svg></summary>
        <div class="guide-rate-body">
          <p>{escape(item["description"])}</p>{stages}
          <a class="text-link" data-choice="{key}" href="#form">{label} <svg class="symbol" aria-hidden="true"><use href="#arrow"/></svg></a>
        </div>
      </details>'''


def feature(line):
    if line.startswith('-'):
        return f'<li><span class="no">&mdash;</span> <span class="faded">{escape(line[1:])}</span></li>'
    label = f'<strong>{escape(line[1:])}</strong>' if line.startswith('*') else escape(line)
    return f'<li><span class="ck">&#10003;</span> {label}</li>'


def card(match):
    text, key = match[0], match[1]
    item = plans[key]
    for tag, field in [('h3','name'), ('p class="p-desc"','card'), ('p class="p-note"','note')]:
        text = slot(text, '<' + tag + '>', escape(item[field]))
    text = slot(text, '<div class="p-amount">', fee(key)[:-1])
    text = slot(text, '<ul class="p-features">', ''.join(map(feature, item['features'])), '</ul>')
    if key == 'docs':
        label = fee(key) + ' единоразово при заключении договора'
    elif key == 'start':
        label = ' → '.join(map(number, payments(key))) + ' ₽'
    elif key == 'pro':
        breakdown = payments('start') + [payments('pro')[1]]
        label = ' → '.join(f'{v/1000:g}'.replace('.', ',') for v in breakdown) + ' тыс. ₽'
    elif key == 'full':
        label = 'Два платежа по ' + number(payments(key)[0]) + ' ₽'
    else:
        label = item['duration']
    return slot(text, '<div class="p-inst"><p>[^<]*<strong>', label)


def candidates(text, guide):
    options = ''.join(f'<option value="{k}">{escape(plans[k]["name"])} — {fee(k)}</option>' for k in order)
    text = slot(text, '<select id="formPackage"[^>]*><option value="" selected>[^<]+</option>',
                options, '<option value="unsure">')
    text = slot(text, '<p[^>]* data-pricing-text>', escape(catalog['pricingText']))
    a, b, c = map(number, payments('start'))
    schedule_start = f'{a}, {b} и {c} ₽'
    if not guide:
        text = replace(text, r'<div class="p-card[^"]*">.*?<a href="#form" data-choice="([^"]+)"', card, 6)
        text = slot(text, 'В «Старте карьеры» три платежа — ', schedule_start, r'\. За рекомендацию')
        text = slot(text, '<td>От ', fee('docs'), ' за пакет документов по договору')
        for label, key in [('Повышение квалификации','upgrade'), ('Сопровождение при наличии стажа','crab')]:
            text = slot(text, label + '</dt><dd>', fee(key))
        text = slot(text, 'Повышение до вахтенного матроса \\(', fee('upgrade'), r'\), краболовный')
        return slot(text, r'краболовный флот Камчатки \(', fee('crab'), r'\) и международный')

    rates = [rate(k) for k in plans if k not in returning]
    rates.append('      <h3 id="returning">Если уже были в рейсе</h3>')
    rates.extend(rate(k) for k in returning)
    text = slot(text, '<div class="guide-rates">\n', '\n'.join(rates), '\n    </div>\n  </div>\n</section>')

    def chip(m):
        key = m[2]
        item = plans[key]
        title = escape(item.get('short', item['name']))
        return f'{m[1]}{item["price"]}" data-plan="{key}"{m[3]}>{title}<span class="chip-sub">{fee(key)}</span>'
    text = replace(text, r'(<button [^>]+data-value=")\d+" data-plan="([^"]+)"([^>]*)>[^<]+<span class="chip-sub">[^<]+</span>', chip, 6)
    text = slot(text, '<p>Пакет «Документы» стоит ', fee('docs') + ', «Старт карьеры» — ' + fee('start'), r'\. Введите')
    summary = '. '.join(f'{escape(plans[key]["name"])} — {fee(key)}' for key in returning)
    text = slot(text, '<span data-returning-prices>', summary + '.')
    instalment = number(payments('full')[0])
    text = slot(text, '<p>Пакет «Документы» оплачивается при заключении договора. По «Старту карьеры» платежи составляют ',
                f"{schedule_start}. «Полный апгрейд» стоит {fee('full')}, два платежа по {instalment} ₽", r'\. График')
    bonus = number(catalog['referral']) + ' ₽'
    text = replace(text, r'<strong>[\d\s]+₽</strong>(?=\s*<span>за каждого друга)', f'<strong>{bonus}</strong>')
    return slot(text, 'договор, вы получите ', bonus.replace(' ', '\u00a0'), ' на карту')


def business(text):
    fleets = owners['fleets']
    def price(key):
        item = fleets[key]
        return f'от {number(item["fee"])} {item["currency"]}'

    def option(m):
        key = m[1]
        item = fleets[key]
        usd = ' data-usd' if item['currency'] == '$' else ''
        return (f'<option value="{key}" data-fee="{item["fee"]}" data-loss="{item["loss"]}"{usd}>'
                f'{escape(item["name"])}</option>')

    text = replace(text, r'<option value="(\w+)" data-fee=[^>]+>[^<]+</option>', option, len(fleets))
    text = slot(text, '<output id="estimate"[^>]+>', price('fish'))
    for key, item in fleets.items():
        anchor = f'<a href="#request" data-fleet="{key}">\\s*<span><b>'
        text = slot(text, anchor, escape(item['name']))
        text = slot(text, anchor + '[^<]+</b><small>[^<]+</small></span><strong>', price(key))
    text = slot(text, 'Сопровождение оформления <b>от ', number(owners['papers']) + ' ₽')
    text = slot(text, 'Подбор и документы <b>от ', number(owners['cycle']) + ' ₽')
    text = slot(text, 'data-surcharge="', str(owners['urgent']), '"')
    for prefix, field, count in [(r'\+|Надбавка за срочность ', 'urgent', 4),
                                 ('Скидка ', 'discount', 3),
                                 ('аванса? |Аванс составляет ', 'advance', 3)]:
        text = replace(text, f'({prefix})\\d+%', lambda m: m[1] + str(owners[field]) + '%', count)
    return slot(text, 'Оставшиеся ', str(100 - owners['advance']), '% вы платите')


def metadata(text, person, b2b):
    def render(m):
        schema = json.loads(m[1])
        if schema['@type'] == 'FAQPage':
            questions = re.findall(r'<details name="answer" [^>]+>\s*<summary>(.*?)<i [^>]+></i></summary>\s*<p>(.*?)</p>', text, re.S)
            if not questions or len(questions) != text.count('<details name="answer"'):
                raise ValueError('Не все вопросы попали в FAQPage')
            def plain(markup):
                return html.unescape(re.sub('<[^>]*>', '', markup.split('<span class="guide-next">')[0]))
            schema['mainEntity'] = [
                {'@type': 'Question', 'name': plain(q), 'acceptedAnswer': {'@type':'Answer', 'text':plain(a)}}
                for q, a in questions]
        else:
            ch = channels(person)
            schema.update(telephone=ch['phone'], email=contacts['email'], sameAs=[ch['tg'],ch['wa']])
            schema['description'] = html.unescape(re.search(r'<meta name="description" content="([^"]+)', text)[1])
            if b2b:
                minimum = min(v['fee'] for v in owners['fleets'].values() if v['currency'] == '₽')
            else:
                minimum = min(p['price'] for p in plans.values() if p['price'])
                schema['hasOfferCatalog']['itemListElement'] = [
                    {'@type':'Offer', 'name':item['name'], 'price':str(item['price']), 'priceCurrency':'RUB',
                     'description':item['description']}
                    for item in plans.values() if item['price'] and not item.get('from')]
            schema['priceRange'] = 'от ' + number(minimum) + ' ₽'
        data = json.dumps(schema, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
        return '<script type="application/ld+json">' + data + '</script>'
    return replace(text, r'<script type="application/ld\+json">(.*?)</script>', render)


def generate(name, text):
    if name.endswith('.js'):
        return config(text)
    b2b = name == 'for-owners.html'
    person = contacts['owner' if b2b else 'main']
    text = contact_info(text, person)
    if name == 'privacy.html':
        return text
    # Process visible copy separately. The JSON-LD below is rebuilt from the page.
    head, body = text.split('<body', 1)
    if b2b:
        head = re.sub(r'(аванса? )\d+%', lambda m: m[1] + str(owners['advance']) + '%', head)
        text = head + '<body' + business(body)
    else:
        text = head + '<body' + candidates(body, name == 'details.html')
    return metadata(text, person, b2b)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--write', action='store_true', help='update the static pages and config')
    mode.add_argument('--check', action='store_true', help='only check for differences (default)')
    args = parser.parse_args()
    for key, item in plans.items():
        if item.get('steps') and sum(payments(key)) != item['price']:
            raise ValueError('Сумма этапов не совпала с ценой пакета ' + key)
    if len(payments('full')) != 2 or len(set(payments('full'))) != 1 or plans['full'].get('from'):
        raise ValueError('Полный апгрейд — фиксированная цена и два равных платежа')
    if set(plans) != set(order):
        raise ValueError('Проверьте список услуг для формы')
    pending = {}
    for name in ['index.html', 'details.html', 'for-owners.html', 'privacy.html', 'assets/js/config.js']:
        path = Path(name)
        raw = path.read_bytes()
        new = generate(name, path.read_text(encoding='utf-8'))
        data = new.replace('\n', '\r\n' if b'\r\n' in raw else '\n').encode()
        if data != raw:
            pending[path] = data
    if pending and not args.write:
        sys.exit('Есть расхождения в ' + ', '.join(map(str, pending)) + '. Проверьте справочник и запустите --write.')
    for path, data in pending.items():
        path.write_bytes(data)
        print('Обновлено', path)
    check_materials(catalog)
    print('Проверено — услуги, этапы оплаты, формы, тарифы, контакты, описания, PDF и ссылка для друга.')


if __name__ == '__main__':
    try:
        main()
    except ValueError as exc:
        sys.exit(str(exc))
