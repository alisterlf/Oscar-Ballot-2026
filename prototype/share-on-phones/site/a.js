// PROTOTYPE. Version A, "The list": all 24 Categories the same size, in two columns, like a filled-in form.
// The Results Card is the same list after correction: wrong picks crossed out, the Winner under them.
V.a = {
  name: { shared: ["The list", "A lista"], results: ["The corrected list", "A lista corrigida"], preview: ["The sign", "O letreiro"] },
  own: "light",
  shared(pen) {
    const { pal, w, h } = pen;
    const x = 60, W = w - 120;
    const rows = ballot();
    pen.text(upper(who()), x, 184, { size: 180, max: W, shrink: true });
    const title = t("2026 Ballot", "Cartela 2026") + (rows.length < 24 ? t(`, ${rows.length} of 24`, `, ${rows.length} de 24`) : "");
    pen.text(title, x, 256, { size: 48, weight: 600, fam: TEXT });
    pen.pMark(x + 30, 326, 60);
    let at = x + 76 + pen.text(t("Will win", "Vai ganhar"), x + 74, 340, { size: 40, weight: 600, fam: TEXT }) + 40;
    pen.fMark(at + 30, 326, 60);
    pen.text(t("Cheering, if it is another one", "Torcida, quando é outra"), at + 74, 340, { size: 40, weight: 600, fam: TEXT });
    this.columns(pen, rows, 410, h - 130, (r) => [r.p && { s: r.p }, r.f && !r.same && { s: r.f, love: true }].filter(Boolean));
    this.foot(pen);
  },
  // Two columns read downwards. Each column fills its own height, and the type grows to fill the picture.
  columns(pen, rows, top, bottom, linesOf, gutter = 0, mark) {
    const { pal, w } = pen;
    const x = 60, gap = 40, col = (w - 120 - gap) / 2;
    const LABEL = 0.76, LINE = 0.96, GAP = 0.42;
    const items = rows.map((r) => ({ r, lines: linesOf(r) }));
    const units = (list) => list.reduce((a, it) => a + LABEL + LINE * it.lines.length + GAP, -GAP);
    // Split where the taller of the two columns is as short as it can be.
    let cut = 1;
    for (let k = 1; k < items.length; k++) if (Math.max(units(items.slice(0, k)), units(items.slice(k))) < Math.max(units(items.slice(0, cut)), units(items.slice(cut)))) cut = k;
    const cols = [items.slice(0, cut), items.slice(cut)];
    const size = Math.min(62, (bottom - top) / Math.max(...cols.map(units)));
    cols.forEach((list, side) => {
      const spare = Math.min(size * 0.7, (bottom - top - units(list) * size) / Math.max(1, list.length - 1));
      const cx = x + side * (col + gap) + gutter * size;
      const max = col - gutter * size;
      let y = top;
      for (const { r, lines } of list) {
        pen.text(r.cat, cx, y + size * 0.5, { size: size * 0.72, weight: 600, color: pal.soft, max });
        lines.forEach((l, i) => {
          const base = y + size * (LABEL + LINE * i + 0.72);
          const inset = l.love ? size * 0.72 : 0;
          if (l.love) pen.heart(cx + size * 0.3, base - size * 0.32, size * 0.66, pal.red);
          const used = pen.text(l.s, cx + inset, base, { size, weight: l.weight ?? 800, color: l.love ? pal.red : l.color ?? pal.ink, max: max - inset - (l.end ? size * 0.75 : 0), strike: l.strike });
          if (l.end) pen.heart(cx + inset + used + size * 0.46, base - size * 0.32, size * 0.62, pal.red);
        });
        mark?.(r, x + side * (col + gap), y, size);
        y += (LABEL + LINE * lines.length + GAP) * size + spare;
      }
    });
  },
  foot(pen) {
    const { w, h, pal } = pen;
    pen.box(60, h - 100, w - 120, 3, pal.ink);
    pen.text("Awards Ballot", 60, h - 44, { size: 52 });
    pen.text("awards-ballot.alister.dev", w - 60, h - 44, { size: 38, weight: 600, fam: TEXT, align: "right" });
  },
  results(pen) {
    const { w, h, pal } = pen;
    const rows = ballot();
    const pts = rows.filter((r) => r.hit).length, loves = rows.filter((r) => r.loved).length, pl = place();
    const wide = pen.text(String(pts), 54, 336, { size: 400 });
    pen.text("/24", 54 + wide + 8, 336, { size: 150, color: pal.soft });
    const x = 54 + wide + 8 + pen.width("/24", 150) + 44, max = w - 60 - x;
    const block = [[upper(who()), 92, 800, pal.ink], [t("2026 results", "Resultado 2026"), 52, 600, pal.soft]];
    if (pl) block.push([`${pl.n} ${pl.of}`, 78, 800, pal.ink], [pl.where, 48, 600, pal.ink]);
    let y = pl ? 60 : 110;
    for (const [s, size, weight, color] of block) {
      y += size * 0.8;
      pen.text(s, x, y, { size, weight, color, max, shrink: true });
      y += size * 0.18;
    }
    pen.heart(x + 22, y + 28, 44, pal.red);
    pen.text(lovesText(loves), x + 54, y + 46, { size: 48, weight: 700, color: pal.red, max: max - 54, shrink: true });
    this.columns(pen, rows, 420, h - 130, (r) => {
      if (r.hit) return [{ s: r.p, end: r.loved }];
      return [{ s: r.p ?? t("No Prediction", "Sem Palpite"), color: pal.soft, weight: 600, strike: !!r.p }, ...r.win.map((s, i) => ({ s, end: r.loved && i === r.win.length - 1, weight: 600 }))];
    }, 1.35, (r, x, y, size) => r.hit && pen.pMark(x + size * 0.5, y + size * 0.86, size * 1.12));
    this.foot(pen);
  },
  // The name as big as it goes, and the two marks.
  preview(pen) {
    const { w, h } = pen;
    pen.text("AWARDS", 56, 262, { size: 300 });
    pen.text("BALLOT", 56, 496, { size: 300 });
    pen.pMark(1000, 158, 208);
    pen.fMark(1000, 392, 208);
    pen.text(t("Who will win? Who are you cheering for?", "Quem vai ganhar? Por quem você torce?"), 60, 578, { size: 52, weight: 600, fam: TEXT, max: w - 120, shrink: true });
  },
};
