import { lazy } from "react";

/** Страница отдельным файлом. После выкладки новой версии старых файлов уже нет: один раз обновляем вкладку. */
export const lazyPage = (load) => lazy(async () => {
  try {
    const page = await load();
    sessionStorage.removeItem("reloadedForUpdate");
    return page;
  } catch (error) {
    if (sessionStorage.getItem("reloadedForUpdate")) throw error;
    sessionStorage.setItem("reloadedForUpdate", "1");
    window.location.reload();
    return new Promise(() => {});
  }
});
