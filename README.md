# Portfolio

Projekty demonstracyjne. Strona: https://c0ntl1e.github.io/portfolio/

| Projekt | Technologie | Demo |
|---|---|---|
| [vesperyna](vesperyna/) — strona marki perfum: flakon 3D, paleta zmieniająca się z godziną (marka fikcyjna) | HTML, CSS, JS, WebGL | `vesperyna/` |
| [saas](saas/) — animowany landing produktu SaaS (panel 3D, wykresy, cennik, FAQ) | HTML, CSS, JS, Canvas, SVG | `saas/` |
| [bistro](bistro/) — strona restauracji z animacjami, menu, galerią i rezerwacją | HTML, CSS, JS | `bistro/` |
| [crm](crm/) — MiniCRM: klienci, zlecenia, kalendarz rezerwacji | Python, Django, SQLite | `crm-demo/` (podgląd statyczny) |
| [price-monitor](price-monitor/) — monitoring cen z raportem HTML/CSV | Python, SQLite | `price-monitor/report/` |
| [newsletter](newsletter/) — szablon e-mail zgodny z Outlook/Gmail | HTML e-mail | `newsletter/` |

## Uruchomienie CRM lokalnie

```bash
cd crm
python -m venv .venv
.venv/Scripts/activate        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo    # konto demo / demo1234
python manage.py runserver
python manage.py test crm     # testy
```

## Monitoring cen

```bash
cd price-monitor
python price_monitor.py --pages 2          # zwykły pomiar
python price_monitor.py --pages 2 --demo   # z symulowaną poprzednią ceną
```

Raport: `price-monitor/report/index.html` i `report.csv`.
