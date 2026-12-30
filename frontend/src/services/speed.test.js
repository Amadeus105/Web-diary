import { clearCache, readCache, writeCache } from "./cache";
import { thumb } from "./thumb";

test("обложки RAWG и TMDB просятся уменьшенными, остальные не меняются", () => {
  expect(thumb("https://media.rawg.io/media/games/456/a.jpg")).toBe("https://media.rawg.io/media/resize/420/-/games/456/a.jpg");
  expect(thumb("https://media.rawg.io/media/crop/600/400/games/a.jpg")).toBe("https://media.rawg.io/media/crop/600/400/games/a.jpg");
  expect(thumb("https://image.tmdb.org/t/p/w500/x.jpg")).toBe("https://image.tmdb.org/t/p/w342/x.jpg");
  expect(thumb("https://example.com/media/x.jpg")).toBe("https://example.com/media/x.jpg");
  expect(thumb(null)).toBeNull();
});

test("копия данных видна только своему аккаунту и стирается при выходе", () => {
  localStorage.setItem("user", JSON.stringify({ username: "a" }));
  writeCache("items", [1]);
  expect(readCache("items")).toEqual([1]);
  localStorage.setItem("user", JSON.stringify({ username: "b" }));
  expect(readCache("items")).toBeNull();
  clearCache();
  localStorage.setItem("user", JSON.stringify({ username: "a" }));
  expect(readCache("items")).toBeNull();
});
