// PROTOTYPE. Canvas helpers shared by the three versions. Everything here is plain 2D canvas:
// fillText, ellipse, Path2D and rectangles. No filters, blend modes, shadows or letter spacing,
// which some phone browsers cannot draw.
const V = {};
const COND = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
const TEXT = '"Sofia Sans", system-ui, sans-serif';
const PAL = {
  light: { bg: "#e8eaed", card: "#ffffff", ink: "#111316", soft: "#545a62", line: "#b4bac2", red: "#d3122a", onInk: "#ffffff" },
  dark: { bg: "#0f1113", card: "#1c1f23", ink: "#f3f4f6", soft: "#a0a7b0", line: "#41474f", red: "#ff4d5e", onInk: "#0f1113" },
};
const BADGE_RED = "#d3122a";
const HEART = new Path2D("M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z");
const CAP = 0.7; // cap height of both fonts, as a share of the font size

const upper = (s) => s.toLocaleUpperCase(S.lang === "pt" ? "pt-BR" : "en-US");

// k makes the same picture with more pixels.
function makePen(canvas, w, h, theme, k = 1) {
  canvas.width = w * k;
  canvas.height = h * k;
  const c = canvas.getContext("2d");
  c.scale(k, k);
  const pal = PAL[theme];
  const log = { min: Infinity, cut: new Map() };
  c.fillStyle = pal.bg;
  c.fillRect(0, 0, w, h);
  c.textBaseline = "alphabetic";

  const setFont = (size, weight = 800, fam = COND) => (c.font = `${weight} ${size}px ${fam}`);
  const width = (s, size, weight, fam) => (setFont(size, weight, fam), c.measureText(s).width);

  // Longest titles: shrink a little, then drop the part after the colon, then shrink more, then cut with "…".
  const fit = (s, size, max, weight, fam) => {
    const at = (str, k) => width(str, size * k, weight, fam) <= max;
    for (const k of [1, 0.95, 0.9, 0.86]) if (at(s, k)) return { s, size: size * k };
    const short = s.split(/: | or the /)[0];
    if (short !== s && short.length > 5) {
      for (const k of [1, 0.93, 0.86, 0.8, 0.74]) if (at(short, k)) return log.cut.set(s, short), { s: short, size: size * k };
    }
    for (const k of [0.8, 0.74]) if (at(s, k)) return { s, size: size * k };
    let out = s;
    while (out.length > 3 && !at(out.trimEnd() + "…", 0.8)) out = out.slice(0, -1);
    log.cut.set(s, out.trimEnd() + "…");
    return { s: out.trimEnd() + "…", size: size * 0.8 };
  };

  const text = (s, x, y, o = {}) => {
    const { weight = 800, fam = COND, color = pal.ink, align = "left", max, strike, shrink } = o;
    let size = o.size;
    if (max && shrink) size *= Math.min(1, max / width(s, size, weight, fam));
    else if (max) ({ s, size } = fit(s, size, max, weight, fam));
    setFont(size, weight, fam);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, x, y);
    log.min = Math.min(log.min, size);
    const wide = c.measureText(s).width;
    if (strike) {
      const left = align === "left" ? x : align === "right" ? x - wide : x - wide / 2;
      c.fillRect(left - 3, y - size * 0.29, wide + 6, Math.max(2, size * 0.07));
    }
    return wide;
  };

  // Splits text into lines no wider than max.
  const wrap = (s, size, max, weight, fam) => {
    const lines = [];
    for (const word of s.split(" ")) {
      const last = lines.at(-1);
      if (last !== undefined && width(last + " " + word, size, weight, fam) <= max) lines[lines.length - 1] = last + " " + word;
      else lines.push(word);
    }
    return lines;
  };

  // The laurel of the app. "many" is the fuller wreath, for big sizes.
  const wreath = (x, y, d, color, many) => {
    const [count, step, rx, ry] = many ? [9, 17, 8, 3.2] : [4, 38, 15, 7.5];
    c.save();
    c.translate(x - d / 2, y - d / 2);
    c.scale(d / 100, d / 100);
    c.fillStyle = color;
    for (const side of [1, -1]) {
      c.save();
      if (side < 0) (c.translate(100, 0), c.scale(-1, 1));
      for (let i = 0; i < count; i++) {
        const a = ((112 + i * step) * Math.PI) / 180;
        c.beginPath();
        c.ellipse(50 + 38 * Math.cos(a), 50 + 38 * Math.sin(a), rx, ry, a + (62 * Math.PI) / 180, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    c.restore();
  };
  const heart = (x, y, d, color) => {
    c.save();
    c.translate(x - d / 2, y - d / 2 + d * 0.01);
    c.scale(d / 24, d / 24);
    c.fillStyle = color;
    c.fill(HEART);
    c.restore();
  };
  const disc = (x, y, d, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, d / 2, 0, Math.PI * 2);
    c.fill();
  };
  const box = (x, y, w, h, color, r = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const frame = (x, y, w, h, color, r = 0, line = 2) => {
    c.strokeStyle = color;
    c.lineWidth = line;
    c.beginPath();
    c.roundRect(x + line / 2, y + line / 2, w - line, h - line, r);
    c.stroke();
  };
  // The two marks exactly as the app shows them on a poster.
  const pMark = (x, y, d) => {
    disc(x, y, d, "#ffffff");
    wreath(x, y, d * 0.84, "#111316");
    setFont(d * 0.42, 900);
    c.fillStyle = "#111316";
    c.textAlign = "center";
    c.fillText("1", x, y + d * 0.147);
  };
  const fMark = (x, y, d) => (disc(x, y, d, BADGE_RED), heart(x, y + d * 0.02, d * 0.6, "#ffffff"));

  // Running text, centered, made of pieces: { s, weight, color, heart, end }. "heart" puts one before the words and "end" one after. A piece is never split between lines.
  const flow = (pieces, cx, top, max, size, lead, draw = true) => {
    const lines = [[]];
    let used = 0;
    const space = width(" ", size, 600);
    const words = [];
    for (const p of pieces) {
      if (p.sep) words.push({ sep: true, w: space * 4 });
      else words.push({ ...p, w: width(p.s, size, p.weight) + (p.heart ? size * 0.72 : 0) + (p.end ? size * 0.78 : 0) });
    }
    for (const w of words) {
      const line = lines.at(-1);
      if (w.sep) {
        if (line.length) (line.push(w), (used += w.w));
        continue;
      }
      if (used + w.w > max && line.length) {
        lines.push([w]);
        used = w.w + space;
      } else (line.push(w), (used += w.w + space));
    }
    if (!draw) return lines.length * size * lead;
    log.min = Math.min(log.min, size);
    lines.forEach((line, i) => {
      while (line.at(-1)?.sep) line.pop();
      const total = line.reduce((a, w, j) => a + w.w + (w.sep || line[j + 1]?.sep || j === line.length - 1 ? 0 : space), 0);
      let x = cx - total / 2;
      const y = top + (i + 0.76) * size * lead;
      line.forEach((w, j) => {
        if (!w.sep) {
          let at = x;
          if (w.heart) (heart(x + size * 0.3, y - size * 0.32, size * 0.64, w.color), (at += size * 0.72));
          setFont(size, w.weight);
          c.fillStyle = w.color;
          c.textAlign = "left";
          c.fillText(w.s, at, y);
          if (w.end) heart(x + w.w - size * 0.34, y - size * 0.32, size * 0.64, pal.red);
        } else disc(x + w.w / 2, y - size * 0.29, size * 0.14, pal.line);
        x += w.w + (w.sep || line[j + 1]?.sep ? 0 : space);
      });
    });
    return lines.length * size * lead;
  };

  return { c, w, h, pal, log, theme, width, fit, text, wrap, wreath, heart, disc, box, frame, pMark, fMark, flow };
}

// Largest value between lo and hi for which ok(value) holds, to 1 px.
const largest = (lo, hi, ok) => {
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo);
};
