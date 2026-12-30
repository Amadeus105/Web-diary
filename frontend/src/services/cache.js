// Последние загруженные списки. Страница показывает их сразу, а свежие подставляет, когда сервер ответит.
const PREFIX = "cache:";
const owner = () => {
  try { return JSON.parse(localStorage.getItem("user"))?.username ?? null; }
  catch { return null; }
};

export const readCache = (name) => {
  const user = owner();
  if (!user) return null;
  try { return JSON.parse(localStorage.getItem(`${PREFIX}${user}:${name}`)); }
  catch { return null; }
};

export const writeCache = (name, value) => {
  const user = owner();
  if (!user) return;
  try { localStorage.setItem(`${PREFIX}${user}:${name}`, JSON.stringify(value)); }
  catch { /* место кончилось: обойдёмся без копии */ }
};

/** При выходе чужих данных на устройстве остаться не должно. */
export const clearCache = () => {
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
};
