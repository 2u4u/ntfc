const crypto = require('crypto');
const express = require('express');
const cron = require('node-cron');
const { Telegram } = require('telegraf');
const dotenv = require('dotenv');

dotenv.config();

const botToken = process.env.TELEGRAM_BOT_TOKEN;
const targetChatId = process.env.TELEGRAM_CHAT_ID;
const apiKey = process.env.NTFC_KEY || '';
const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT || 3000;

if (!botToken || !targetChatId) {
  console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are required');
  process.exit(1);
}
if (apiKey.length < 32) {
  console.error('NTFC_KEY is required (at least 32 chars, e.g. `openssl rand -hex 32`)');
  process.exit(1);
}

// Only sending is needed — no polling for updates.
const telegram = new Telegram(botToken);

const TELEGRAM_MAX = 4096;
const keyHash = crypto.createHash('sha256').update(apiKey).digest();

function keyMatches(candidate) {
  if (typeof candidate !== 'string' || candidate === '') return false;
  const h = crypto.createHash('sha256').update(candidate).digest();
  return crypto.timingSafeEqual(h, keyHash);
}

function requestKey(req) {
  if (req.params.key) return req.params.key;
  const auth = req.get('authorization') || '';
  return auth.startsWith('Bearer ') ? auth.slice(7) : '';
}

function isTrue(v) {
  return v === true || v === 1 || v === '1' || v === 'true';
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));

// Key either in the path (/api/send-message/<key>, convenient for webhook URLs
// stored as one secret) or as `Authorization: Bearer <key>`.
// silent: true (body) or ?silent=1 → message arrives without a sound/notification.
app.post(['/api/send-message', '/api/send-message/:key'], async (req, res) => {
  if (!keyMatches(requestKey(req))) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { message } = req.body || {};
  if (typeof message !== 'string' || message.trim() === '') {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  const silent = isTrue(req.body.silent) || isTrue(req.query.silent);
  const text = message.length > TELEGRAM_MAX ? message.slice(0, TELEGRAM_MAX - 1) + '…' : message;

  try {
    await telegram.sendMessage(targetChatId, text, { disable_notification: silent });
    console.log(`sent${silent ? ' (silent)' : ''}: ${text.slice(0, 80).replace(/\n/g, ' ')}`);
    res.status(200).json({ success: true, silent });
  } catch (error) {
    console.error('Telegram error:', error.message);
    res.status(502).json({ error: 'Failed to send message to Telegram' });
  }
});

// Heartbeat at 09:00 and 21:00 — silent, it's not something to react to.
cron.schedule('0 9,21 * * *', () => {
  telegram.sendMessage(targetChatId, 'I am still alive!', { disable_notification: true })
    .catch((error) => console.error('Failed to send alive notification:', error.message));
});

app.listen(PORT, HOST, () => {
  console.log(`Server running on ${HOST}:${PORT}`);
});
