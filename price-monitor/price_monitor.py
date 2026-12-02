"""Price monitor: scrapes product prices, stores snapshots in SQLite and
builds an HTML + CSV report of price changes since the previous run.

Demo target: https://books.toscrape.com (a sandbox site made for scraping practice).

Usage:
    python price_monitor.py                 # scrape, save snapshot, build report
    python price_monitor.py --pages 3       # limit number of catalogue pages
    python price_monitor.py --demo          # also fake a previous snapshot so the report shows changes
"""
from __future__ import annotations

import argparse
import csv
import html
import random
import re
import sqlite3
import time
import urllib.request
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

BASE = "https://books.toscrape.com/catalogue/"
HERE = Path(__file__).resolve().parent
DB_PATH = HERE / "prices.db"
OUT_DIR = HERE / "report"
USER_AGENT = "price-monitor-demo/1.0"

ITEM_RE = re.compile(
    r'<h3><a href="(?P<href>[^"]+)" title="(?P<title>[^"]+)">.*?'
    r'<p class="price_color">[^0-9]*(?P<price>[0-9.]+)</p>',
    re.S,
)


@dataclass(frozen=True)
class Product:
    url: str
    title: str
    price: float


def fetch(url: str, retries: int = 3) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return resp.read().decode("utf-8")
        except OSError as exc:
            if attempt == retries:
                raise
            print(f"  retry {attempt} after error: {exc}")
            time.sleep(2 * attempt)
    raise RuntimeError("unreachable")


def scrape(pages: int) -> list[Product]:
    products: list[Product] = []
    for n in range(1, pages + 1):
        url = f"{BASE}page-{n}.html"
        print(f"Scraping {url}")
        page = fetch(url)
        for m in ITEM_RE.finditer(page):
            products.append(
                Product(
                    url=BASE + m["href"],
                    title=html.unescape(m["title"]),
                    price=float(m["price"]),
                )
            )
        time.sleep(0.5)  # be polite
    return products


def init_db(con: sqlite3.Connection) -> None:
    con.executescript(
        """
        CREATE TABLE IF NOT EXISTS snapshot (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            taken_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS price (
            snapshot_id INTEGER NOT NULL REFERENCES snapshot(id),
            url TEXT NOT NULL,
            title TEXT NOT NULL,
            price REAL NOT NULL,
            PRIMARY KEY (snapshot_id, url)
        );
        """
    )


def save_snapshot(con: sqlite3.Connection, products: list[Product], taken_at: str) -> int:
    cur = con.execute("INSERT INTO snapshot (taken_at) VALUES (?)", (taken_at,))
    sid = cur.lastrowid
    con.executemany(
        "INSERT OR REPLACE INTO price VALUES (?, ?, ?, ?)",
        [(sid, p.url, p.title, p.price) for p in products],
    )
    con.commit()
    return sid


def previous_snapshot(con: sqlite3.Connection, current_id: int) -> int | None:
    row = con.execute(
        "SELECT id FROM snapshot WHERE id < ? ORDER BY id DESC LIMIT 1", (current_id,)
    ).fetchone()
    return row[0] if row else None


def diff(con: sqlite3.Connection, new_id: int, old_id: int | None) -> list[dict]:
    new = {r[0]: (r[1], r[2]) for r in con.execute(
        "SELECT url, title, price FROM price WHERE snapshot_id=?", (new_id,))}
    old = {} if old_id is None else {r[0]: (r[1], r[2]) for r in con.execute(
        "SELECT url, title, price FROM price WHERE snapshot_id=?", (old_id,))}
    rows = []
    for url, (title, price) in new.items():
        before = old[url][1] if url in old else None
        if before is None:
            status, change = ("new" if old else "tracked"), 0.0
        elif abs(price - before) < 0.005:
            status, change = "same", 0.0
        else:
            status, change = ("up" if price > before else "down"), price - before
        rows.append({"title": title, "url": url, "old": before, "new": price,
                     "change": change, "status": status})
    for url in old.keys() - new.keys():
        title, price = old[url]
        rows.append({"title": title, "url": url, "old": price,
                     "new": None, "change": 0.0, "status": "removed"})
    order = {"down": 0, "up": 1, "new": 2, "removed": 3, "same": 4, "tracked": 5}
    rows.sort(key=lambda r: (order[r["status"]], -abs(r["change"])))
    return rows


def pct_change(r: dict) -> float:
    return (r["change"] / r["old"] * 100) if r["old"] and r["new"] is not None else 0.0


def write_csv(rows: list[dict], path: Path) -> None:
    with path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Produkt", "Cena poprzednia", "Cena aktualna", "Zmiana", "Zmiana %", "Status", "URL"])
        for r in rows:
            w.writerow([r["title"], "" if r["old"] is None else r["old"],
                        "" if r["new"] is None else r["new"],
                        f"{r['change']:.2f}", f"{pct_change(r):.1f}", r["status"], r["url"]])


STATUS_PL = {"down": "▼ Spadek", "up": "▲ Wzrost", "new": "Nowy", "removed": "Usunięty",
             "same": "Bez zmian", "tracked": "Monitorowany"}


def write_html(rows: list[dict], path: Path, taken_at: str, demo: bool) -> None:
    counts = {k: sum(1 for r in rows if r["status"] == k) for k in STATUS_PL}
    body = []
    for r in rows:
        old = f"£{r['old']:.2f}" if r["old"] is not None else "—"
        new = f"£{r['new']:.2f}" if r["new"] is not None else "—"
        chg = f"{r['change']:+.2f} ({pct_change(r):+.1f}%)" if r["status"] in ("up", "down") else ""
        body.append(
            f'<tr class="{r["status"]}"><td><a href="{html.escape(r["url"])}">{html.escape(r["title"])}</a></td>'
            f"<td>{old}</td><td>{new}</td><td>{chg}</td><td>{STATUS_PL[r['status']]}</td></tr>"
        )
    note = ("<p class='demo'>Tryb demo: poprzedni pomiar został wygenerowany sztucznie, "
            "żeby pokazać, jak raport wygląda przy zmianach cen.</p>") if demo else ""
    path.write_text(f"""<!doctype html><html lang="pl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Raport zmian cen</title>
<style>
body{{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f5f7fa;color:#1d2433}}
main{{max-width:1100px;margin:auto;padding:32px 20px}}h1{{margin:0 0 4px}}
.meta{{color:#5d6b82;margin:0 0 20px}}.demo{{background:#fff7e0;border:1px solid #f0d58a;padding:10px 14px;border-radius:8px}}
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0}}
.card{{background:#fff;border-radius:10px;padding:16px;border:1px solid #e3e8ef}}.card b{{display:block;font-size:28px}}
.card.down b{{color:#1b8a4b}}.card.up b{{color:#c0392b}}
input{{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cfd7e3;border-radius:8px;font:inherit;margin-bottom:12px}}
.wrap{{overflow-x:auto}}
table{{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e3e8ef}}
th,td{{padding:10px 12px;text-align:left;border-bottom:1px solid #eef1f5}}th{{background:#1d2433;color:#fff;font-weight:500}}
tr.down td:nth-child(4){{color:#1b8a4b;font-weight:600}}tr.up td:nth-child(4){{color:#c0392b;font-weight:600}}
a{{color:#2856c9;text-decoration:none}}
</style></head><body><main>
<h1>Raport zmian cen</h1><p class="meta">Pomiar: {taken_at} · produktów: {len(rows)} · źródło: books.toscrape.com</p>{note}
<div class="cards">
<div class="card down"><b>{counts['down']}</b>spadków ceny</div>
<div class="card up"><b>{counts['up']}</b>wzrostów ceny</div>
<div class="card"><b>{counts['new']}</b>nowych produktów</div>
<div class="card"><b>{counts['removed']}</b>usuniętych</div>
</div>
<input id="q" placeholder="Szukaj produktu…" oninput="for(const tr of document.querySelectorAll('tbody tr'))tr.hidden=!tr.textContent.toLowerCase().includes(this.value.toLowerCase())">
<div class="wrap"><table><thead><tr><th>Produkt</th><th>Poprzednio</th><th>Teraz</th><th>Zmiana</th><th>Status</th></tr></thead>
<tbody>{''.join(body)}</tbody></table></div>
<p class="meta">Pobierz dane: <a href="report.csv">report.csv</a> (Excel, separator „;”)</p>
</main></body></html>""", encoding="utf-8")


def fake_previous(products: list[Product]) -> list[Product]:
    rnd = random.Random(42)
    fake = []
    for i, p in enumerate(products):
        if i % 7 == 0:
            continue  # will show as "new"
        factor = rnd.choice([1, 1, 1, 1, 1.12, 0.9, 1.05, 0.95])
        fake.append(Product(p.url, p.title, round(p.price * factor, 2)))
    fake.append(Product(BASE + "discontinued-book_999/index.html", "Discontinued Book", 19.99))
    return fake


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pages", type=int, default=2, help="catalogue pages to scrape (20 products each)")
    ap.add_argument("--demo", action="store_true", help="insert a fake previous snapshot to showcase the report")
    args = ap.parse_args()

    products = scrape(args.pages)
    print(f"Found {len(products)} products")

    con = sqlite3.connect(DB_PATH)
    init_db(con)
    if args.demo:
        save_snapshot(con, fake_previous(products), "demo-previous")
    taken_at = datetime.now().strftime("%Y-%m-%d %H:%M")
    new_id = save_snapshot(con, products, taken_at)
    rows = diff(con, new_id, previous_snapshot(con, new_id))
    con.close()

    OUT_DIR.mkdir(exist_ok=True)
    write_csv(rows, OUT_DIR / "report.csv")
    write_html(rows, OUT_DIR / "index.html", taken_at, args.demo)
    print(f"Report: {OUT_DIR / 'index.html'}")


if __name__ == "__main__":
    main()
