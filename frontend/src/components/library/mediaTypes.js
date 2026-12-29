import {
  PiBookOpenFill, PiFilmSlateFill, PiGameControllerFill, PiMaskHappyFill, PiTelevisionSimpleFill,
} from "react-icons/pi";

/** Один набор цветов и иконок для типов записей на всех страницах. */
export const TYPES = {
  game:    { one: "Game",    many: "Games",    color: "#6f45b8", Icon: PiGameControllerFill },
  book:    { one: "Book",    many: "Books",    color: "#2b8a68", Icon: PiBookOpenFill },
  movie:   { one: "Movie",   many: "Movies",   color: "#b8433b", Icon: PiFilmSlateFill },
  cartoon: { one: "Cartoon", many: "Cartoons", color: "#b87514", Icon: PiTelevisionSimpleFill },
  anime:   { one: "Anime",   many: "Anime",    color: "#b83d74", Icon: PiMaskHappyFill },
};
export const TYPE_KEYS = Object.keys(TYPES);
export const typeOf = (key) => TYPES[key] ?? { one: key, many: key, color: "#6f45b8", Icon: PiBookOpenFill };

export const isWishlist = (item) => item.status === "wishlist";

/** "2026-06-03" → "3 Jun 2026". Дата собирается по местному времени, иначе день съезжает. */
export const formatDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};
