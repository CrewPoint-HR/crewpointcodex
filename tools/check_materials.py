"""Static checks for the referral link and the post-application checklist (Poppler)."""
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path

PDF = 'crewpoint-brochure-2026.pdf'
SITE = 'https://crewpoint-hr.github.io/crewpointcodex/'


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids, self.divs, self.downloads, self.invites = set(), [], [], []
        self.feed(Path(path).read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.ids.add(a.get('id'))
        if tag == 'div':
            self.divs.append({a.get('id'), *a.get('class', '').split()})
        if tag == 'a':
            href = a.get('href', '')
            if any('formSuccess' in div for div in self.divs) and 'download' in a:
                self.downloads.append(href.split('?')[0])
            if any('guide-links' in div for div in self.divs):
                self.invites.append(href)

    def handle_endtag(self, tag):
        if tag == 'div' and self.divs:
            self.divs.pop()


def _read(*command):
    try:
        return subprocess.check_output(command, encoding='utf-8', timeout=15)
    except (OSError, subprocess.SubprocessError) as exc:
        raise ValueError(f'Не удалось проверить {PDF} через {command[0]}. Нужен poppler-utils. {exc}') from exc


def check_materials(catalog):
    main, guide = Page('index.html'), Page('details.html')
    for path, page in [('index.html', main), ('details.html', guide)]:
        if 'formSuccess' not in page.ids or page.downloads != [PDF]:
            raise ValueError(f'{path} — проверьте скачивание {PDF} после заявки')
    if guide.invites != ['details.html?invite=1#career-paths'] or 'career-paths' not in guide.ids:
        raise ValueError('details.html — проверьте ссылку для друга и цель #career-paths')

    text = _read('pdftotext', '-layout', '-enc', 'UTF-8', PDF, '-')
    links = re.findall(r'^\s*\d+\s+\S+\s+(\S+)', _read('pdfinfo', '-url', PDF), re.M)
    contacts = [catalog['contacts'][key] for key in ('main', 'gleb', 'dmitry')]
    handles = re.findall(r'@(\w+)', text)
    phones = [re.sub(r'\D', '', s) for s in re.findall(r'\+7[\d() -]+', text)]
    if handles != [c['tg'] for c in contacts] or phones != [c['phone'] for c in contacts]:
        raise ValueError(f'{PDF} — сверьте видимые телефоны и Telegram Ильи, Глеба и Дмитрия')
    expected = [url for c in contacts for url in ('https://t.me/' + c['tg'], 'tel:+' + c['phone'])]
    if [url for url in links if not url.startswith(SITE)] != expected:
        raise ValueError(f'{PDF} — проверьте фактические ссылки Telegram и звонков')
    targets = ('', '#tour', 'details.html#calc', 'index.html?vessel=fish&view=cabin#tour', 'details.html')
    if not all(SITE + target in links for target in targets) or 'tour' not in main.ids or 'calc' not in guide.ids:
        raise ValueError(f'{PDF} — проверьте ссылки на сайт, экскурсию, каюты и калькулятор')

    # The checklist quotes two plans, then a worked example with the second plan.
    docs, start = (catalog['plans'][key]['price'] for key in ('docs', 'start'))
    amounts = re.findall(r'([−-]?\d[\d \xa0\u202f]*)\s*₽', text)
    prices = [int(''.join(n.split()).replace('−', '-')) for n in amounts]
    if len(prices) != 7 or prices[:2] != [docs, start] or prices[4] != -start:
        raise ValueError(f'{PDF} — сверьте цены «Документы» и «Старт карьеры» с каталогом')
    months = re.search(r'(\d+)\s+месяц\w*\s+по', text)
    salary, gross, package, travel, balance = prices[2:]
    if not months or int(months[1]) * salary != gross or gross + package + travel != balance:
        raise ValueError(f'{PDF} — проверьте пример расчёта дохода за контракт')
