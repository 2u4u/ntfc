# ntfc — API → Telegram

Принимает POST и пересылает сообщение в Telegram-чат.

## Настройка

`.env` (не коммитится):

```
TELEGRAM_BOT_TOKEN=...      # от @BotFather
TELEGRAM_CHAT_ID=...
NTFC_KEY=...                # openssl rand -hex 32
PORT=5001
# HOST=127.0.0.1            # по умолчанию слушает только localhost (наружу — через nginx)
```

## Отправка

Ключ — в пути (удобно хранить весь URL одним секретом) или в заголовке:

```sh
curl -X POST "https://mssge.ru/api/send-message/$NTFC_KEY" \
  -H 'Content-Type: application/json' -d '{"message":"❌ deploy failed"}'

curl -X POST https://mssge.ru/api/send-message \
  -H "Authorization: Bearer $NTFC_KEY" \
  -H 'Content-Type: application/json' -d '{"message":"✅ deployed","silent":true}'
```

- `silent: true` (или `?silent=1`) — сообщение придёт без звука и уведомления.
  Используйте для отчётов и успешных деплоев; громкими оставляйте только то, на что надо реагировать.
- Без ключа — `401`. Сообщения длиннее 4096 символов обрезаются.
