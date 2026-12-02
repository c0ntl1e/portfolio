"""Export a read-only static snapshot of the CRM (for GitHub Pages).

Usage: python export_static.py ../crm-demo
Renders the main pages with Django's test client as the demo user and
rewrites internal links so the snapshot can be browsed without a server.
"""
import os
import re
import sys
from pathlib import Path

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

import django  # noqa: E402

django.setup()

from django.conf import settings  # noqa: E402
from django.contrib.auth import get_user_model  # noqa: E402
from django.test import Client as HttpClient  # noqa: E402

from crm.models import Client  # noqa: E402

settings.ALLOWED_HOSTS.append('testserver')

BANNER = ('<div style="background:#fff7e0;border:1px solid #f0d58a;padding:8px 14px;border-radius:8px;'
          'margin-bottom:16px;font-size:14px">Wersja demonstracyjna (tylko podgląd) — formularze są wyłączone. '
          'Pełna aplikacja Django: kod w repozytorium.</div>')


def main(out_dir: str) -> None:
    out = Path(out_dir).resolve()
    out.mkdir(parents=True, exist_ok=True)
    http = HttpClient()
    http.force_login(get_user_model().objects.get(username='demo'))

    pages = {'/': 'index.html', '/klienci/': 'klienci.html', '/zlecenia/': 'zlecenia.html',
             '/kalendarz/': 'kalendarz.html'}
    for c in Client.objects.all():
        pages[f'/klienci/{c.pk}/'] = f'klient-{c.pk}.html'

    def rewrite(html: str) -> str:
        def repl(m):
            target = pages.get(m.group(2))
            return f'{m.group(1)}"{target}"' if target else f'{m.group(1)}"#"'
        html = re.sub(r'(href=)"(/[^"]*)"', repl, html)
        html = re.sub(r'<form method="post"', '<form onsubmit="return false"', html)
        html = html.replace('<main>', '<main>' + BANNER, 1)
        return html

    for url, name in pages.items():
        resp = http.get(url)
        assert resp.status_code == 200, (url, resp.status_code)
        (out / name).write_text(rewrite(resp.content.decode()), encoding='utf-8')
        print('wrote', name)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '../crm-demo')
