// PROTOTYPE. The Text Poster, three ways. All are ours to draw, so nothing here comes from TMDB.
//   1  Full width    every line is stretched to the full width, like a typographic film poster
//   2  Title band    one size of type on a pale band, like the spine label of an old paperback
//   3  Big initial   a huge first letter to spot from afar, and the title at the bottom
// The color belongs to the Film, so Pecadores is the same color in every Category. A person gets the
// colors of their Film swapped around. Two Films in one Category never share a color.
const TEXT_NAMES = { 1: ["Full width", "Largura toda"], 2: ["Title band", "Faixa"], 3: ["Big initial", "Inicial grande"] };

// [background, letters]. No strong red (the Favorite) and no gold (the Winner).
const TINTS = [
  ["#ff8a3d", "#361300"], ["#1f5c4d", "#c4f3d9"], ["#2b3fa8", "#dbe4ff"], ["#f5b8d0", "#520f33"], ["#7bc8e8", "#0a2a45"], ["#5b2a86", "#f0d9ff"], ["#c9d94a", "#262e00"],
  ["#0e6470", "#d2f7f1"], ["#7d4f24", "#ffe9c9"], ["#b9a6f2", "#231251"], ["#34424f", "#e0eaf2"], ["#86d3a5", "#0b3625"], ["#d9c2a0", "#38240e"],
];
const tintOf = (() => {
  const near = {}, got = {}, used = TINTS.map(() => 0);
  for (const c of CATS) for (const a of c.items) for (const b of c.items) if (a.film !== b.film) (near[a.film] ??= new Set()).add(b.film);
  for (const [id] of Object.entries(FILMS).sort((a, b) => b[1].count - a[1].count)) {
    const taken = new Set([...(near[id] ?? [])].map((f) => got[f]));
    got[id] = TINTS.map((_, i) => i).filter((i) => !taken.has(i)).sort((a, b) => used[a] - used[b])[0];
    used[got[id]]++;
  }
  return (film) => TINTS[got[film]];
})();

const COND = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
const ruler = document.createElement("canvas").getContext("2d");
const widthOf = (s) => ((ruler.font = `800 100px ${COND}`), ruler.measureText(s).width / 100);
const W = 200, H = 300, PAD = 13;
const SMALL_WORDS = new Set("a o os as e um uma de da do no na of the an and or in to by is i if with me mr. são é".split(" "));
const memo = new Map();
const once = (key, make) => memo.get(key) ?? memo.set(key, make()).get(key);

// Every way to break the words into lines; keeps the one whose smallest line is the largest.
const stretched = (text) => {
  const words = text.toLocaleUpperCase("pt-BR").split(" ");
  const max = W - 2 * PAD, tall = H - 2 * PAD, gap = 9;
  let best = null;
  for (let cut = 0; cut < 1 << (words.length - 1); cut++) {
    const lines = [[words[0]]];
    for (let i = 1; i < words.length; i++) (cut >> (i - 1)) & 1 ? lines.push([words[i]]) : lines.at(-1).push(words[i]);
    let rows = lines.map((l) => ({ s: l.join(" "), lone: l.every((x) => SMALL_WORDS.has(x.toLowerCase())) }));
    rows = rows.map((r) => ({ ...r, size: Math.min(210, max / widthOf(r.s)), up: /[À-Ý]/.test(r.s.replace(/Ç/g, "")) ? 0.17 : 0, down: /[JQÇ,]/.test(r.s) ? 0.1 : 0 }));
    const sum = (k) => rows.reduce((a, r) => a + r.size * k * (0.7 + r.up + r.down), 0) + gap * (rows.length - 1);
    const k = Math.min(1, (tall - gap * (rows.length - 1)) / (sum(1) - gap * (rows.length - 1)));
    const score = Math.min(...rows.map((r) => r.size)) * k - rows.filter((r) => r.lone).length * 40;
    if (!best || score > best.score) best = { score, k, rows };
  }
  let y = H - PAD;
  return best.rows.reverse().map((r) => {
    y -= r.size * best.k * r.down;
    const line = { s: r.s, size: r.size * best.k, y };
    y -= r.size * best.k * (0.7 + r.up) + gap;
    return line;
  });
};
// Same size on every line, as large as the box allows, down a few steps.
const wrapped = (text, max, tall, steps) => {
  for (const size of steps) {
    const lines = [];
    for (const word of text.split(" ")) {
      const with_ = lines.length ? lines.at(-1) + " " + word : word;
      if (lines.length && widthOf(with_) * size <= max) lines[lines.length - 1] = with_;
      else lines.push(word);
    }
    const lead = size * 0.92;
    if ((lines.every((l) => widthOf(l) * size <= max) && lines.length * lead <= tall) || size === steps.at(-1)) return { size, lead, lines };
  }
};
const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");

const DRAW = {
  1: (text, bg, fg) => `<rect width="200" height="300" fill="${bg}"/>${stretched(text).map((l) => `<text x="${PAD}" y="${l.y.toFixed(1)}" font-size="${l.size.toFixed(1)}" fill="${fg}">${esc(l.s)}</text>`).join("")}`,
  2: (text, bg, fg) => {
    const light = parseInt(bg.slice(3, 5), 16) > parseInt(fg.slice(3, 5), 16);
    const paper = mix(light ? bg : fg, "#ffffff", 0.72), ink = light ? fg : bg;
    const b = wrapped(text, W - 26, 224, [58, 52, 46, 41, 37, 33]);
    const tall = b.lines.length * b.lead + 30, top = (H - tall) / 2;
    return `<rect width="200" height="300" fill="${bg}"/><rect y="${top.toFixed(1)}" width="200" height="${tall.toFixed(1)}" fill="${paper}"/>${b.lines.map((l, i) => `<text x="100" y="${(top + 15 + b.lead * (i + 0.77)).toFixed(1)}" text-anchor="middle" font-size="${b.size}" fill="${ink}">${esc(l)}</text>`).join("")}`;
  },
  3: (text, bg, fg, person) => {
    const words = text.split(" ").filter((x) => !SMALL_WORDS.has(x.toLowerCase()));
    const big = person ? words[0][0] + words.at(-1)[0] : (words[0] ?? text)[0];
    const b = wrapped(text, W - 26, 200, [50, 45, 41, 37, 34]);
    const top = H - 14 - b.lines.length * b.lead;
    const size = Math.min(person ? 208 : 268, 184 / widthOf(big.toUpperCase()));
    return `<rect width="200" height="300" fill="${bg}"/><text x="9" y="${(size * 0.7 + 12).toFixed(1)}" font-size="${size.toFixed(1)}" fill="${mix(bg, fg, 0.26)}">${esc(big.toUpperCase())}</text>${b.lines.map((l, i) => `<text x="13" y="${(top + b.lead * (i + 0.8)).toFixed(1)}" font-size="${b.size}" fill="${fg}">${esc(l)}</text>`).join("")}`;
  },
};
// A song shows its Film, as its poster would. Only people show their own name.
const textPoster = (n) => {
  const person = n.kind === "person";
  const text = person ? nm(n) : filmName(n.film);
  return once([S.text, n.film, person, text].join("|"), () => {
    const [bg, fg] = person ? tintOf(n.film).toReversed() : tintOf(n.film);
    return `<svg class="text-poster" viewBox="0 0 200 300" role="img" aria-label="${esc(text)}">${DRAW[S.text](text, bg, fg, person)}</svg>`;
  });
};
