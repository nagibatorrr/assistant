// Публичные настройки push-уведомлений. REST API-ключ здесь хранить нельзя!
window.ASSISTANT_PUSH = {
  appId: 'a3d37fff-14bc-4191-805e-644bb929e0a1',
  workerPath: '/assistant/push/onesignal/OneSignalSDKWorker.js',
  workerScope: '/assistant/push/onesignal/',
  endpoint: 'https://assistant-pied-omega.vercel.app/api'
};
window.OneSignalDeferred = window.OneSignalDeferred || [];
