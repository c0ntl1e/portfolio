# Telegram-bot z AI dla restauracji

Asystent czatu dla (fikcyjnej) restauracji Bistro Nad Narwią. Odpowiada gościom na pytania na podstawie bazy wiedzy firmy i przyjmuje prośby o rezerwację stolika. Obsługa dostaje każdą rezerwację w Telegramie.

Podgląd rozmowy: [index.html](index.html)

## Co potrafi

- Odpowiada z bazy wiedzy (`knowledge/*.md`): menu i ceny, godziny, dojazd, zasady. Właściciel zmienia bazę, edytując zwykłe pliki tekstowe, bez programisty.
- Kiedy czegoś nie ma w bazie, mówi to wprost i podaje telefon, zamiast zgadywać.
- Przyjmuje rezerwacje: dopytuje o brakujące dane, powtarza je do potwierdzenia, a dopiero potem wywołuje narzędzie `zapisz_rezerwacje`.
- Sprawdza dane w kodzie, a nie tylko w prompcie: godziny otwarcia, termin w przeszłości, format telefonu, grupy powyżej 8 osób. Błąd wraca do modelu, który wyjaśnia go gościowi.
- Zapisuje rezerwacje do `data/rezerwacje.jsonl` i wysyła powiadomienie na czat obsługi (`OWNER_CHAT_ID`).
- Rozumie „jutro”, „w piątek”, „dziś wieczorem” (każda wiadomość dostaje aktualną datę).
- Odpowiada w języku gościa.

## Jak to działa

```text
Telegram ──> bot.py ──> assistant.py ──> Claude API
                          │   ├─ prompt systemowy + baza wiedzy (cache)
                          │   └─ narzędzie zapisz_rezerwacje
                          ├─> data/rezerwacje.jsonl
                          └─> powiadomienie na czat obsługi
```

- `assistant.py` nie zależy od Telegrama. Tę samą logikę można podłączyć do czatu na stronie, Messengera albo WhatsAppa.
- Baza wiedzy jest mała, więc trafia w całości do promptu systemowego z cache: odpowiedź jest tania i szybka. Przy dużej bazie (setki dokumentów, PDF) dochodzi wyszukiwanie fragmentów (RAG).
- Historia rozmowy jest tylko dopisywana; po 40 wiadomościach rozmowa zaczyna się od nowa z krótkim podsumowaniem.

## Uruchomienie

```bash
python -m venv .venv
.venv\Scripts\activate        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env        # Linux/macOS: cp .env.example .env
python bot.py
```

W `.env` potrzebne są:

- `TELEGRAM_BOT_TOKEN`: token od @BotFather;
- `ANTHROPIC_API_KEY`: klucz Claude API (albo logowanie `ant auth login`);
- `OWNER_CHAT_ID` (opcjonalnie): czat, który dostaje powiadomienia o rezerwacjach.

## Testy

```bash
python -m unittest -v
```

Testy działają bez sieci: sprawdzają walidację rezerwacji, obieg narzędzia, zapis i powiadomienie oraz to, że historia rozmowy jest tylko dopisywana.

## Stack

Python 3.11+, python-telegram-bot 22, Anthropic SDK (Claude), JSON Lines. Na produkcji: VPS z systemd albo Docker.
