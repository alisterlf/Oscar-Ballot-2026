// PROTOTYPE. The real 2026 Winners, made-up players with fixed Ballots, and the scoring rule from issue 10.
// The Winners come from docs/research/nominee-data-sources.md on the branch research/nominee-data-sources.
// Only the first and the last award are in their real position; the order in between is made up.
const WINNERS = { 0: [4], 1: [3], 2: [0], 3: [1], 4: [2], 5: [1], 6: [4], 7: [3], 8: [3], 9: [2], 10: [0], 11: [0], 12: [0], 13: [0], 14: [0], 15: [3], 16: [1], 17: [2], 18: [3, 4], 19: [0], 20: [4], 21: [1], 22: [2], 23: [2] };
const ORDER = [4, 16, 17, 11, 13, 23, 18, 3, 7, 6, 10, 14, 19, 15, 20, 12, 9, 8, 22, 21, 5, 1, 2, 0];

const rng = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let x = Math.imul(a ^ (a >>> 15), 1 | a);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
// How easy each Category was to predict, from 0 to 1. Made up.
const EASY = [0.75, 0.45, 0.85, 0.4, 0.4, 0.85, 0.8, 0.75, 0.5, 0.6, 0.8, 0.75, 0.7, 0.8, 0.85, 0.35, 0.85, 0.35, 0.6, 0.55, 0.85, 0.85, 0.5, 0.5];
const makeBallot = (seed, skill, copies) => {
  const r = rng(seed);
  const p = [], f = [];
  WIN_KEYS.forEach((c) => {
    const n = window.CATS[c].items.length;
    const win = WINNERS[c][Math.floor(r() * WINNERS[c].length)];
    p[c] = r() < EASY[c] * skill ? win : Math.floor(r() * n);
    const own = r() < 0.32 ? win : Math.floor(r() * n);
    f[c] = r() < copies ? p[c] : own;
  });
  return { p, f };
};
const WIN_KEYS = Object.keys(WINNERS).map(Number);

const YOU = {
  p: [4, 0, 0, 2, 3, 1, 4, 3, 2, 2, 0, 0, 0, 0, 0, 4, 1, 3, 3, 0, 4, 1, 0, 4],
  f: [8, 4, 0, 1, 2, 1, 3, 2, 3, 2, 3, 0, 3, 4, 0, 4, 1, 1, 4, 3, 4, 2, 0, 3],
};
// name, color of the stand-in photo, seed, skill, how often the Favorite copies the Prediction
const NAMED = [
  ["Marina", "#7A4FBF", 11, 0.95, 0.2], ["Tobias", "#A8461F", 12, 0.9, 0.5], ["Noor", "#1D7A6B", 13, 1, 0.9], ["Caio", "#8C6A00", 14, 0.95, 0.1],
  ["Bea", "#B0357C", 15, 0.85, 0.3], ["Dev", "#46702A", 16, 0.8, 0.6], ["Júlia", "#5B5BD0", 17, 0.9, 0.1], ["Ottavio", "#9A3B3B", 18, 0.7, 0.4],
  ["Sun-hee", "#2D7391", 19, 0.95, 0.3], ["Rafa", "#6E5A48", 20, 0.6, 0.2],
];
const PEOPLE = [
  { id: "me", me: true, n: "me", color: "#2B5FC2", ...YOU },
  ...NAMED.map(([n, color, seed, skill, copies]) => ({ id: n, n, color, ...makeBallot(seed, skill, copies) })),
  { id: "Ingrid", n: "Ingrid", color: "#4D6470", p: [], f: [] },
];
const FIRST = ["Ana", "Ben", "Clara", "Diego", "Elif", "Femi", "Gita", "Hugo", "Irene", "Jonas", "Kaori", "Leo", "Maya", "Nico", "Olga", "Pedro", "Quinn", "Rosa", "Sami", "Teresa", "Uri", "Vera", "Will", "Ximena", "Yara", "Zeca", "Aline", "Bruno", "Cho", "Davi"];
const TINT = ["#7A4FBF", "#A8461F", "#1D7A6B", "#8C6A00", "#B0357C", "#46702A", "#5B5BD0", "#9A3B3B", "#2D7391", "#6E5A48"];
for (let i = 0; i < 1272; i++) {
  const r = rng(9000 + i);
  PEOPLE.push({ id: "g" + i, n: FIRST[Math.floor(r() * FIRST.length)] + " " + "ABCDEFGHIJLMNOPRSTV"[Math.floor(r() * 19)] + ".", color: TINT[Math.floor(r() * TINT.length)], ...makeBallot(500 + i, 0.55 + r() * 0.5, r() < 0.3 ? 1 : 0.25) });
}
const GROUPS = [
  { en: "Sunday cinema", pt: "Cinema de domingo", who: ["Marina", "me", "Caio", "Júlia", "Bea", "Sun-hee", "Rafa", "Ingrid"] },
  { en: "Fourth floor", pt: "Quarto andar", who: ["Tobias", "Noor", "me", "Bea", "Dev", "Ottavio", "Ingrid"] },
  { en: "Family", pt: "Família", who: ["me", "Júlia", "Rafa"] },
];

// 1 point per correct Prediction. On equal points, Favorites that won where the Prediction missed decide.
// People still level share the place, and the next place is skipped.
const scoreOf = (p, win) => {
  let pts = 0;
  const hearts = [];
  for (const c in win) {
    if (!win[c].length) continue;
    if (win[c].includes(p.p[c])) pts++;
    else if (win[c].includes(p.f[c])) hearts.push(+c);
  }
  return { pts, hearts };
};
const memo = new Map();
const standings = (g, win) => {
  const key = g + JSON.stringify(win);
  if (memo.has(key)) return memo.get(key);
  const inIt = g === null ? PEOPLE : PEOPLE.filter((p) => GROUPS[g].who.includes(p.id));
  const rows = inIt.filter((p) => p.p.length).map((p) => ({ p, ...scoreOf(p, win) }));
  rows.sort((a, b) => b.pts - a.pts || b.hearts.length - a.hearts.length || a.p.n.localeCompare(b.p.n));
  rows.forEach((r, i) => {
    const up = rows[i - 1];
    r.place = up && up.pts === r.pts && up.hearts.length === r.hearts.length ? up.place : i + 1;
  });
  if (memo.size > 400) memo.clear();
  memo.set(key, rows);
  return rows;
};
