"""Telegram-bot Bistro Nad Narwią. Uruchomienie: python bot.py (ustawienia w pliku .env)."""
from __future__ import annotations

import logging
import os
from pathlib import Path

import anthropic
from telegram import Update
from telegram.constants import ChatAction
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from assistant import PHONE, Assistant, Reservation, ReservationStore

ROOT = Path(__file__).parent
log = logging.getLogger("bistro-bot")

START_TEXT = (
    "Dzień dobry! Tu czat Bistro Nad Narwią w Łomży.\n"
    "Zapytaj o menu, godziny, dojazd albo zarezerwuj stolik, np.:\n"
    "- Co macie wegetariańskiego?\n"
    "- Czy w niedzielę jesteście otwarci do 21?\n"
    "- Chcę stolik dla 4 osób w piątek o 19\n"
    "/reset zaczyna rozmowę od nowa."
)


def load_env(path: Path) -> None:
    """Wczytuje proste pary KLUCZ=wartość z .env, nie nadpisując zmiennych środowiska."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"'))


def build_app() -> Application:
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        raise SystemExit("Brak TELEGRAM_BOT_TOKEN w .env (token od @BotFather).")
    owner_chat = os.environ.get("OWNER_CHAT_ID")
    app = Application.builder().token(token).build()

    async def notify_owner(r: Reservation) -> None:
        if owner_chat:
            await app.bot.send_message(int(owner_chat), f"Nowa prośba o rezerwację #{r.id}\n{r.summary()}")

    assistant = Assistant(
        client=anthropic.AsyncAnthropic(),
        knowledge_dir=ROOT / "knowledge",
        store=ReservationStore(ROOT / "data" / "rezerwacje.jsonl"),
        on_reservation=notify_owner,
    )

    async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        assistant.reset(update.effective_chat.id)
        await update.message.reply_text(START_TEXT)

    async def reset(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        assistant.reset(update.effective_chat.id)
        await update.message.reply_text("Zaczynamy od nowa. W czym mogę pomóc?")

    async def on_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        chat_id = update.effective_chat.id
        await context.bot.send_chat_action(chat_id, ChatAction.TYPING)
        try:
            answer = await assistant.reply(chat_id, update.message.text[:2000])
        except anthropic.RateLimitError:
            answer = "Mamy teraz dużo pytań. Spróbuj za minutę albo zadzwoń: " + PHONE
        except (anthropic.APIStatusError, anthropic.APIConnectionError):
            log.exception("Błąd Claude API")
            assistant.reset(chat_id)
            answer = "Chwilowy problem z czatem. Zadzwoń, proszę: " + PHONE
        await update.message.reply_text(answer)

    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("reset", reset))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    return app


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)  # nie loguj adresów z tokenem
    load_env(ROOT / ".env")
    build_app().run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
