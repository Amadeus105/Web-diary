import { createSaveQueue } from "./saveQueue";

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

test("рисунок не отменяет ещё не сохранённый текст", async () => {
  const save = jest.fn().mockResolvedValue();
  const q = createSaveQueue({ save });
  q.push(1, { content: "текст" });
  jest.advanceTimersByTime(300);
  q.push(1, { drawing_data: "рисунок" });
  jest.advanceTimersByTime(800);
  await settle();
  expect(save.mock.calls).toEqual([[1, { content: "текст", drawing_data: "рисунок" }]]);
  expect(q.status()).toBe("saved");
});

test("запросы по одной странице не обгоняют друг друга", async () => {
  let finishFirst;
  const save = jest.fn()
    .mockImplementationOnce(() => new Promise((r) => { finishFirst = r; }))
    .mockResolvedValue();
  const q = createSaveQueue({ save });
  q.push(1, { content: "a" });
  q.flush();
  q.push(1, { content: "ab" });
  jest.advanceTimersByTime(800);
  await settle();
  expect(save).toHaveBeenCalledTimes(1);
  finishFirst();
  await settle();
  expect(save.mock.calls[1]).toEqual([1, { content: "ab" }]);
});

test("после обрыва связи правки повторяются и не теряются", async () => {
  const save = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue();
  const q = createSaveQueue({ save });
  q.push(1, { content: "a", title: "t" });
  q.flush();
  await settle();
  expect(q.status()).toBe("error");
  expect(q.hasUnsaved()).toBe(true);
  q.push(1, { content: "ab" });
  jest.advanceTimersByTime(5000);
  await settle();
  expect(save).toHaveBeenLastCalledWith(1, { content: "ab", title: "t" });
  expect(q.status()).toBe("saved");
});

test("отклонённые сервером правки не повторяются бесконечно", async () => {
  const save = jest.fn().mockRejectedValue({ response: { status: 404 } });
  const onReject = jest.fn();
  const q = createSaveQueue({ save, onReject });
  q.push(1, { content: "a" });
  q.flush();
  await settle();
  jest.advanceTimersByTime(60000);
  await settle();
  expect(save).toHaveBeenCalledTimes(1);
  expect(onReject).toHaveBeenCalledTimes(1);
});
