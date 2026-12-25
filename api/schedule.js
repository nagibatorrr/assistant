// Vercel Serverless Function: планирует push-уведомление через OneSignal.
// Секрет ONESIGNAL_API_KEY добавляется в настройках проекта Vercel.

const ALLOWED_ORIGIN = 'https://nagibatorrr.github.io';
const APP_ID = 'a3d37fff-14bc-4191-805e-644bb929e0a1';
const SITE_URL = 'https://nagibatorrr.github.io/assistant/';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

module.exports = async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.headers.origin !== ALLOWED_ORIGIN) {
    res.status(403).json({ error: 'Доступ разрешён только с сайта приложения.' });
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Метод не поддерживается.' });
    return;
  }
  if (!process.env.ONESIGNAL_API_KEY) {
    res.status(500).json({ error: 'Не настроена переменная ONESIGNAL_API_KEY.' });
    return;
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    res.status(400).json({ error: 'Некорректный JSON.' });
    return;
  }
  if (!body) {
    res.status(400).json({ error: 'Пустой запрос.' });
    return;
  }

  const externalId = typeof body.externalId === 'string' ? body.externalId.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const at = new Date(body.at);
  const now = Date.now();
  if (!externalId || externalId.length > 128) {
    res.status(400).json({ error: 'Некорректный идентификатор устройства.' });
    return;
  }
  if (!title) {
    res.status(400).json({ error: 'Пустой текст напоминания.' });
    return;
  }
  if (Number.isNaN(at.getTime())) {
    res.status(400).json({ error: 'Некорректное время напоминания.' });
    return;
  }
  if (at.getTime() <= now + 1000) {
    res.status(400).json({ error: 'Время напоминания уже прошло.' });
    return;
  }
  if (at.getTime() > now + 30 * 24 * 60 * 60 * 1000) {
    res.status(400).json({ error: 'OneSignal планирует уведомления не более чем на 30 дней вперёд.' });
    return;
  }

  const payload = {
    app_id: APP_ID,
    target_channel: 'push',
    include_aliases: { external_id: [externalId] },
    headings: { en: 'Напоминание', ru: 'Напоминание' },
    contents: { en: title.slice(0, 200), ru: title.slice(0, 200) },
    send_after: at.toISOString(),
    url: SITE_URL,
    data: { taskId: typeof body.taskId === 'string' ? body.taskId : '' }
  };

  try {
    const response = await fetch('https://api.onesignal.com/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Key ${process.env.ONESIGNAL_API_KEY}`
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.id) {
      const reason = Array.isArray(data.errors) ? data.errors.join('; ') : 'OneSignal не принял уведомление.';
      res.status(502).json({ error: reason });
      return;
    }
    res.status(200).json({ id: data.id });
  } catch {
    res.status(502).json({ error: 'Не удалось связаться с OneSignal.' });
  }
};
