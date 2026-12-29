// PROTOTYPE. The Ballot wall, two Categories per row, three ways to place whole posters and their marks.
//   a  Side by side   two posters of the same size, the mark under each
//   b  Big and small  the Prediction is the big poster; the marks and the Favorite stand beside it
//   c  With names     smaller posters on a card, and each pick written out next to its mark
// Every version answers: same Nominee for both, one pick missing, both missing.

const PICKS = {
  a: (c, p, f) => {
    if (p !== null && p === f) return `<span class="wa same">${poster(nom(c, p))}<span class="both">${mark("p")}${mark("f")}</span></span>`;
    const one = (k, j) => `<span class="one">${j === null ? empty(k) : poster(nom(c, j))}${j === null ? `<i class="mk"></i>` : mark(k)}</span>`;
    return `<span class="wa">${one("p", p)}${one("f", f)}</span>`;
  },
  b: (c, p, f) => {
    const same = p !== null && p === f;
    const side = same ? `${mark("p")}${mark("f")}` : `${p === null ? `<i class="mk"></i>` : mark("p")}<span class="love">${f === null ? empty("f", false) : mark("f") + poster(nom(c, f))}</span>`;
    return `<span class="wb ${same ? "same" : ""}">${p === null ? empty("p") : poster(nom(c, p))}<span class="side">${side}</span></span>`;
  },
  c: (c, p, f) => {
    const line = (k, j) => `<span class="line ${j === null ? "no" : ""}">${mark(k, j !== null)}<span>${j === null ? tt(WORD[k]) : esc(nm(nom(c, j)))}</span></span>`;
    if (p !== null && p === f) return `<span class="wc"><span class="stand">${poster(nom(c, p))}<b>${esc(nm(nom(c, p)))}</b></span><span class="line">${mark("p")}${mark("f")}<span>${t("Both picks", "As duas")}</span></span></span>`;
    const slot = (j) => (j === null ? `<span class="slot none"></span>` : poster(nom(c, j)));
    return `<span class="wc"><span class="stand">${slot(p)}${slot(f)}</span>${line("p", p)}${line("f", f)}</span>`;
  },
};

const wallPage = (u) => {
  const left = leftList();
  const v = S.v.ballot;
  const tiles = CATS.map((_, c) => c).filter((c) => !u.onlyLeft || left.includes(c))
    .map((c) => `<li data-k="t${c}"><button data-act="open:${c}"><h2>${esc(catName(c))}</h2>${PICKS[v](c, pick(c, "p"), pick(c, "f"))}</button></li>`);
  const days = Math.max(0, Math.floor((Date.UTC(2027, 2, 14, 22, 55) - Date.now()) / 864e5));
  return `<div class="scroll" data-k="wall-${v}">
    <header class="when"><strong>${days} ${t("days", "dias")}</strong><span>${t("to the Lock, March 14", "para fechar, em 14 de março")}</span></header>
    <button class="pill" data-act="only" aria-pressed="${u.onlyLeft}">${left.length ? t(`Show only the ${left.length} left`, `Ver só as ${left.length} que faltam`) : t("All 24 filled in", "Todas as 24 preenchidas")}${u.onlyLeft ? ic("close") : ""}</button>
    <ul class="wall w-${v}">${tiles.join("")}</ul>
  </div>${nav("ballot")}`;
};
SCREENS.ballot = { a: { name: ["Side by side", "Lado a lado"], render: wallPage }, b: { name: ["Big and small", "Grande e pequeno"], render: wallPage }, c: { name: ["With names", "Com nomes"], render: wallPage } };
