// PROTOTYPE. Version B, "The poster": one Category gets the whole poster, five get the cast list,
// and the other 18 become the small print of credits at the bottom.
// The Results Card puts the points inside one big laurel.
V.b = {
  name: { shared: ["The poster", "O cartaz"], results: ["The big laurel", "O grande louro"], preview: ["The emblem", "O emblema"] },
  own: "dark",
  shared(pen) {
    const { w, h, pal } = pen;
    const cx = w / 2, W = w - 110;
    const rows = ballot();
    const star = rows.find((r) => r.p) ?? rows[0];
    pen.text(upper(who()), cx, 128, { size: 108, align: "center", max: W, shrink: true });
    pen.text(t("2026 Ballot", "Cartela 2026") + (rows.length < 24 ? t(`, ${rows.length} of 24`, `, ${rows.length} de 24`) : ""), cx, 186, { size: 42, weight: 500, fam: TEXT, align: "center" });

    const label = t(`Will win ${star.cat}`, `Vai ganhar ${star.cat}`);
    const lw = pen.width(label, 58, 700);
    pen.pMark(cx - lw / 2 - 12, 286, 84);
    pen.text(label, cx + 42, 306, { size: 58, weight: 700, align: "center" });
    const big = upper(star.p ?? star.f);
    const lines = (size) => pen.wrap(big, size, W);
    const size = largest(80, 270, (z) => lines(z).length <= 3 && lines(z).length * z * 0.8 <= 440 && lines(z).every((l) => pen.width(l, z) <= W));
    let y = 346;
    for (const l of lines(size)) {
      y += size * 0.8;
      pen.text(l, cx, y, { size, align: "center" });
    }
    if (star.p && star.f && !star.same) {
      y += 88;
      const fw = Math.min(W - 80, pen.width(star.f, 84));
      pen.heart(cx - fw / 2 - 6, y - 27, 62, pal.red);
      pen.text(star.f, cx + 40, y, { size: 84, color: pal.red, align: "center", max: W - 80, shrink: true });
    }
    y += 60;

    const piece = (r, up) => {
      const f = up ? upper : (s) => s;
      return [{ s: r.cat, weight: 500, color: pal.soft }, r.p && { s: f(r.p), weight: 800, color: pal.ink }, r.f && !r.same && { s: f(r.f), weight: 800, color: pal.red, heart: true }].filter(Boolean);
    };
    const cast = rows.filter((r) => r !== star && r.i <= 5);
    for (const r of cast) {
      const z = largest(30, 62, (z) => pen.flow(piece(r), cx, 0, W, z, 1, false) <= z);
      pen.flow(piece(r), cx, y, W, z, 1);
      y += 70;
    }
    y += 30;
    const rest = rows.filter((r) => r !== star && !cast.includes(r)).flatMap((r) => [...piece(r, true), { sep: true }]);
    const room = h - 130 - y;
    const z = largest(20, 58, (z) => pen.flow(rest, cx, 0, W, z, 1.1, false) <= room);
    const used = pen.flow(rest, cx, 0, W, z, 1.1, false);
    pen.flow(rest, cx, y + (room - used) / 2, W, z, 1.1);
    this.foot(pen);
  },
  foot(pen) {
    const { w, h, pal } = pen;
    const a = pen.width("Awards Ballot", 50), b = pen.width("awards-ballot.alister.dev", 36, 500, TEXT);
    const x = (w - a - b - 28) / 2;
    pen.text("Awards Ballot", x, h - 52, { size: 50 });
    pen.text("awards-ballot.alister.dev", x + a + 28, h - 52, { size: 36, weight: 500, fam: TEXT });
  },
  results(pen) {
    const { w, h, pal } = pen;
    const cx = w / 2, W = w - 110;
    const rows = ballot();
    const pts = rows.filter((r) => r.hit).length, loves = rows.filter((r) => r.loved).length, pl = place();
    pen.text(upper(who()), cx, 128, { size: 108, align: "center", max: W, shrink: true });
    pen.text(t("2026 results", "Resultado 2026"), cx, 186, { size: 42, weight: 500, fam: TEXT, align: "center" });
    pen.wreath(cx, 590, 820, pal.ink, true);
    pen.text(String(pts), cx, 720, { size: 500, align: "center" });
    pen.text(t("out of 24", "de 24"), cx, 806, { size: 84, weight: 700, align: "center" });
    let y = 1000;
    if (pl) {
      pen.text(`${pl.n} ${pl.of}`, cx, y + 100, { size: 140, align: "center", max: W, shrink: true });
      pen.text(pl.where, cx, y + 168, { size: 60, weight: 600, align: "center", max: W, shrink: true });
      y += 200;
    }
    const loveText = lovesText(loves);
    pen.heart(cx - pen.width(loveText, 66, 700) / 2 - 6, y + 40, 54, pal.red);
    pen.text(loveText, cx + 34, y + 62, { size: 66, weight: 700, color: pal.red, align: "center" });
    y += 110;
    const list = (hit) => rows.filter((r) => r.hit === hit).flatMap((r) => [{ s: upper(r.cat), weight: hit ? 800 : 500, color: hit ? pal.ink : pal.soft, end: r.loved }, { sep: true }]);
    const parts = [[t("Right", "Acertou"), list(true)], [t("Missed", "Errou"), list(false)]].filter(([, l]) => l.length);
    const room = h - 130 - y;
    const HEAD = 1.35;
    const tall = (z) => parts.reduce((a, [, l]) => a + z * HEAD + pen.flow(l, cx, 0, W, z, 1.12, false), 0);
    const z = largest(20, 64, (z) => tall(z) <= room);
    y += (room - tall(z)) / 2;
    for (const [head, l] of parts) {
      pen.text(head, cx, y + z * 0.95, { size: z * 0.86, weight: 600, fam: TEXT, align: "center", color: pal.soft });
      y += z * HEAD;
      y += pen.flow(l, cx, y, W, z, 1.12);
    }
    this.foot(pen);
  },
  // One emblem that survives being cropped to a small square: the heart inside the laurel.
  preview(pen) {
    const { w, pal } = pen;
    pen.wreath(w / 2, 220, 380, pal.ink, true);
    pen.heart(w / 2, 226, 190, pal.red);
    pen.text("AWARDS BALLOT", w / 2, 526, { size: 150, align: "center", max: 610, shrink: true });
    pen.text(t("Who will win? Who are you cheering for?", "Quem vai ganhar? Por quem você torce?"), w / 2, 588, { size: 44, weight: 500, fam: TEXT, align: "center" });
  },
};
