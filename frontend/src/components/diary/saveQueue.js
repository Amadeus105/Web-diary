/*
 * Очередь автосохранения дневника.
 *
 * Правки одной страницы складываются вместе (текст + рисунок + заголовок),
 * поэтому рисунок не отменяет ещё не сохранённый текст. Запросы по одной
 * странице идут строго друг за другом, а при обрыве связи повторяются.
 */
const isPermanent = (err) => {
  const status = err?.response?.status;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
};

export const createSaveQueue = ({ save, onReject = () => {}, delay = 800, retryDelay = 5000 }) => {
  const pending = new Map(); // id → накопленные правки
  const running = new Map(); // id → promise текущей отправки
  const timers = new Map();
  const failed = new Set();
  const listeners = new Set();

  const status = () => {
    if (failed.size) return "error";
    if (running.size) return "saving";
    return pending.size ? "pending" : "saved";
  };
  const emit = () => listeners.forEach((fn) => fn(status()));

  const schedule = (id, ms) => {
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => send(id), ms));
  };

  const run = async (id) => {
    while (pending.has(id)) {
      const patch = pending.get(id);
      pending.delete(id);
      try {
        await save(id, patch);
        failed.delete(id);
      } catch (err) {
        if (isPermanent(err)) {
          failed.delete(id);
          onReject(id, err);
          continue;
        }
        // Новые правки, сделанные во время отправки, важнее старых
        pending.set(id, { ...patch, ...pending.get(id) });
        failed.add(id);
        schedule(id, retryDelay);
        return;
      }
    }
  };

  const send = (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (running.has(id)) return running.get(id);
    if (!pending.has(id)) return Promise.resolve();
    const promise = run(id).finally(() => {
      running.delete(id);
      emit();
    });
    running.set(id, promise);
    emit();
    return promise;
  };

  return {
    push(id, patch) {
      pending.set(id, { ...pending.get(id), ...patch });
      schedule(id, delay);
      emit();
    },
    /** Отправить всё накопленное прямо сейчас. */
    flush: () => Promise.all([...new Set([...pending.keys(), ...running.keys()])].map(send)),
    /** Забыть правки удалённой страницы. */
    drop(id) {
      clearTimeout(timers.get(id));
      timers.delete(id);
      pending.delete(id);
      failed.delete(id);
      emit();
    },
    hasUnsaved: () => pending.size > 0 || running.size > 0,
    status,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
};
