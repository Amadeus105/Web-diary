// Бесплатный сервер засыпает без посетителей и просыпается до минуты.
// Все запросы, которые не дошли, ждут одну общую проверку, а не стучатся по отдельности.
const PAUSE = 3000;
const LIMIT = 75000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let waking = null;

const ping = async (url) => {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 60000);
  try { return (await fetch(url, { signal: stop.signal, cache: "no-store" })).ok; }
  catch { return false; }
  finally { clearTimeout(timer); }
};

/** true, если сервер ответил; false, если не дождались. onSlow вызывается один раз на всё ожидание. */
export const waitForServer = (url, onSlow, { pause = PAUSE, limit = LIMIT } = {}) => {
  if (!waking) {
    waking = (async () => {
      const notice = setTimeout(() => onSlow?.(), 1500);
      const start = Date.now();
      try {
        do {
          if (await ping(url)) return true;
          await sleep(pause);
        } while (Date.now() - start < limit);
        return false;
      } finally { clearTimeout(notice); }
    })().finally(() => { waking = null; });
  }
  return waking;
};
