import { buildSlots, plural, sanitizeHtml, streak, toPlainText } from "./helpers";

test("sanitizeHtml оставляет оформление и убирает опасное", () => {
  expect(sanitizeHtml('<b onclick="x()">a</b><script>x()</script><img src=x onerror=x()><a href="javascript:x()">b</a>'))
    .toBe("<b>a</b>b");
  expect(sanitizeHtml('<span style="color: red; position: fixed">a</span>')).toBe('<span style="color: red;">a</span>');
});

test("toPlainText сохраняет переносы строк", () => {
  expect(toPlainText("раз<div>два</div><div>три\u200b</div>")).toBe("раз\nдва\nтри");
});

test("streak считает дни подряд через границу месяца", () => {
  const pages = ["2026-11-29", "2026-11-30", "2026-12-01"].map((entry_date) => ({ entry_date }));
  expect(streak(pages, "2026-12-01")).toBe(3);
  expect(streak(pages, "2026-12-02")).toBe(3);
  expect(streak(pages, "2026-12-03")).toBe(0);
});

test("на развороте всегда чётное число сторон", () => {
  expect(buildSlots([], true)).toHaveLength(2);
  expect(buildSlots([{ id: 1 }], true).map((s) => s.type)).toEqual(["flyleaf", "page", "add", "end"]);
  expect(buildSlots([{ id: 1 }], false)).toHaveLength(3);
});

test("plural", () => {
  expect([1, 3, 11, 22, 25].map((n) => plural(n, "запись", "записи", "записей")))
    .toEqual(["запись", "записи", "записей", "записи", "записей"]);
});
