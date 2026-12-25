// Vercel Serverless Function: отменяет запланированное push-уведомление OneSignal.

const ALLOWED_ORIGIN = 'https://nagibatorrr.github.io';
const APP_ID = 'a3d37fff-14bc-4191-805e-644bb929e0a1';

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
  const id = body && typeof body.id === 'string' ? body.id : '';
  if (!/^[a-f0-9-]{8,64}$/i.test(id)) {
    res.status(400).json({ error: 'Некорректный идентификатор уведомления.' });
    return;
  }

  try {
    const response = await fetch(`https://api.onesignal.com/notifications/${encodeURIComponent(id)}?app_id=${APP_ID}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Key ${process.env.ONESIGNAL_API_KEY}` }
    });
    // 404 означает, что уведомление уже отправлено или удалено — для приложения это не ошибка.
    if (!response.ok && response.status !== 404) {
      res.status(502).json({ error: 'Не удалось отменить уведомление в OneSignal.' });
      return;
    }
    res.status(200).json({ ok: true });
  } catch {
    res.status(502).json({ error: 'Не удалось связаться с OneSignal.' });
  }
};
