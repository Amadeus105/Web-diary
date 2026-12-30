import { waitForServer } from "./serverWake";

const fast = { pause: 1, limit: 40 };

test("общая проверка на все запросы, ждёт пока сервер проснётся", async () => {
  global.fetch = jest.fn()
    .mockRejectedValueOnce(new Error("network"))
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValue({ ok: true });
  const results = await Promise.all([waitForServer("/x", null, fast), waitForServer("/x", null, fast)]);
  expect(results).toEqual([true, true]);
  expect(global.fetch).toHaveBeenCalledTimes(3);
});

test("сдаётся, если сервер так и не ответил", async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error("network"));
  expect(await waitForServer("/x", null, fast)).toBe(false);
});
