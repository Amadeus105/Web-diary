/*
 * Меняет стиль выделенного текста, а без выделения начинает «новые чернила»
 * с места курсора. execCommand для шрифта и цвета на пустом курсоре работает
 * не во всех браузерах, поэтому span вставляется вручную.
 */
export const applyInlineStyle = (range, prop, value) => {
  const span = document.createElement("span");
  span.style[prop] = value;
  const next = document.createRange();

  if (range.collapsed) {
    // Пустой span не удержит курсор, поэтому внутри невидимый символ
    span.appendChild(document.createTextNode("\u200b"));
    range.insertNode(span);
    next.setStart(span.firstChild, 1);
    next.collapse(true);
  } else {
    span.appendChild(range.extractContents());
    // Вложенные span со своим шрифтом или цветом перебили бы новый
    clearInlineStyle(span, prop);
    range.insertNode(span);
    next.selectNodeContents(span);
  }

  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(next);
};

export const clearInlineStyle = (root, prop) => {
  root.querySelectorAll("[style]").forEach((el) => { el.style[prop] = ""; });
};
