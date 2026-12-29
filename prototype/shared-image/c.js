// PROTOTYPE. Version C, "Two halves": the pair of posters of the app, in words. Each Category is one row with two
// halves, the Prediction on the left and the Favorite on the right. When both are the same Nominee, one bar fills the row.
// The Results Card is a wall of 24 tiles: filled when right, empty when wrong.
V.c = {
  name: { shared: ["Two halves", "Duas metades"], results: ["The wall", "O mural"], preview: ["Two questions", "Duas perguntas"] },
  own: "light",
  shared(pen) {
    const { w, h, pal } = pen;
    const rows = ballot();
    const x = 44, end = w - 44, mid = 296, gap = 6, half = (end - mid - gap) / 2;
    const count = rows.length < 24 ? t(`${rows.length} of 24`, `${rows.length} de 24`) : "";
    pen.text(upper(who()), x, 156, { size: 150, max: end - x, shrink: true });
    pen.text(t("2026 Ballot", "Cartela 2026"), x, count ? 256 : 287, { size: 62, max: mid - x - 34, shrink: true });
    if (count) pen.text(count, x, 310, { size: 52, weight: 700, color: pal.soft });
    for (const [side, mark, text] of [[0, "pMark", t("Will win", "Vai ganhar")], [1, "fMark", t("Cheering", "Torcida")]]) {
      const at = mid + side * (half + gap);
      pen[mark](at + 38, 268, 76);
      pen.text(text, at + 90, 287, { size: 62 });
    }
    const top = 330, bottom = h - 100;
    const pitch = Math.min(96, (bottom - top) / rows.length);
    const bar = pitch - 6;
    const size = Math.min(46, bar * 0.76);
    const y0 = top + (bottom - top - pitch * rows.length) / 2;
    // One size for all the Category names, so the longest one decides.
    const small = Math.min(size * 0.86, ...rows.map((r) => (100 * (mid - 16 - x)) / pen.width(r.cat, 100, 600)));
    rows.forEach((r, k) => {
      const y = y0 + k * pitch;
      const base = y + bar / 2 + size * 0.35;
      pen.text(r.cat, mid - 16, base, { size: small, weight: 600, align: "right" });
      if (r.same) {
        pen.box(mid, y, end - mid, bar, pal.card, 6);
        pen.text(r.p, mid + 16, base, { size, max: end - mid - 90 });
        pen.heart(end - 16 - size * 0.34, y + bar / 2, size * 0.68, pal.red);
        return;
      }
      const cell = (at, s, fill, color) => {
        if (!s) return pen.frame(at, y, half, bar, pal.line, 6);
        pen.box(at, y, half, bar, fill, 6);
        pen.text(s, at + 16, base, { size, color, max: half - 28 });
      };
      cell(mid, r.p, pal.card, pal.ink);
      cell(mid + half + gap, r.f, BADGE_RED, "#ffffff");
    });
    this.foot(pen);
  },
  foot(pen) {
    const { w, h } = pen;
    pen.text("Awards Ballot", 44, h - 38, { size: 50 });
    pen.text("awards-ballot.alister.dev", w - 44, h - 38, { size: 38, weight: 600, fam: TEXT, align: "right" });
  },
  results(pen) {
    const { w, h, pal } = pen;
    const rows = ballot();
    const pts = rows.filter((r) => r.hit).length, loves = rows.filter((r) => r.loved).length, pl = place();
    const x = 48, W = w - 96;
    pen.text(upper(who()), x, 128, { size: 108, max: W - 220, shrink: true });
    pen.text("2026", w - x, 128, { size: 108, align: "right", color: pal.soft });
    const stats = [[String(pts), pts === 1 ? t("point out of 24", "ponto de 24") : t("points out of 24", "pontos de 24"), pal.ink], pl && [pl.n, `${pl.of}, ${pl.where}`, pal.ink], [String(loves), lovesText(loves).replace(/^\d+ /, ""), pal.red]].filter(Boolean);
    const col = (W - 44 * (stats.length - 1)) / stats.length;
    stats.forEach(([big, small, color], i) => {
      const at = x + i * (col + 44);
      pen.text(big, at, 390, { size: 300, color, max: col, shrink: true });
      const lines = pen.wrap(small, 44, col, 700);
      lines.slice(0, 2).forEach((l, k) => pen.text(l, at, 444 + k * 42, { size: 44, weight: 700, color, max: col, shrink: true }));
    });
    const top = 516, gap = 12, tw = (W - gap * 3) / 4, th = (h - 106 - top - gap * 5) / 6;
    rows.forEach((r, k) => {
      const tx = x + (k % 4) * (tw + gap), ty = top + Math.floor(k / 4) * (th + gap);
      if (r.hit) (pen.box(tx, ty, tw, th, pal.ink, 10), pen.wreath(tx + tw / 2, ty + th * 0.32, th * 0.5, pal.onInk));
      else pen.frame(tx, ty, tw, th, pal.line, 10, 3);
      const size = 44;
      const lines = pen.wrap(r.cat, size, tw - 24, 700);
      const base = r.hit ? ty + th * (lines.length > 1 ? 0.73 : 0.84) : ty + th * 0.5 - ((lines.length - 1) * size * 0.9) / 2 + size * 0.35;
      lines.forEach((l, i) => pen.text(l, tx + tw / 2, base + i * size * 0.9, { size, weight: 700, align: "center", color: r.hit ? pal.onInk : pal.soft, max: tw - 16 }));
      if (r.loved) pen.fMark(tx + tw - 32, ty + 32, 48);
    });
    this.foot(pen);
  },
  // The two questions of the app, one per half, with the marks kept inside the middle square.
  preview(pen) {
    const { w, h, pal } = pen;
    pen.box(0, 0, w / 2, 470, "#ffffff");
    pen.box(w / 2, 0, w / 2, 470, BADGE_RED);
    pen.wreath(452, 142, 220, "#111316");
    pen.text("1", 452, 182, { size: 114, weight: 900, color: "#111316", align: "center" });
    pen.heart(748, 144, 190, "#ffffff");
    const ask = (lines, x, color) => lines.forEach((l, i) => pen.text(l, x, 344 + i * 78, { size: 92, color, align: "center", max: 290, shrink: true }));
    ask(t(["Who will", "win?"], ["Quem vai", "ganhar?"]), 452, "#111316");
    ask(t(["Who are you", "cheering for?"], ["Por quem", "você torce?"]), 748, "#ffffff");
    pen.text("AWARDS BALLOT", w / 2, 598, { size: 150, align: "center", max: 610, shrink: true });
  },
};
