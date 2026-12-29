// PROTOTYPE. Invented people and the Ballots that stress the pictures.
const S = {
  pic: "shared",
  variant: "a",
  lang: navigator.language.startsWith("pt") ? "pt" : "en",
  theme: "own",
  diff: "8",
  fill: "24",
  titles: "typical",
  name: "short",
  score: "17",
  place: "group",
  show: "phone",
};
// The versions the owner chose on 2026-12-29.
const CHOSEN = { shared: "a", results: "c", preview: "a" };
const OPTIONS = { pic: ["shared", "results", "preview"], variant: ["a", "b", "c"], lang: ["en", "pt"], theme: ["own", "light", "dark"], diff: ["0", "8", "24"], fill: ["24", "18"], titles: ["typical", "longest"], name: ["short", "long"], score: ["17", "5", "24"], place: ["group", "global", "none"], show: ["phone", "all"] };
const t = (en, pt) => (S.lang === "pt" ? pt : en);
const num = (n) => n.toLocaleString(S.lang === "pt" ? "pt-BR" : "en-US");
const ord = (n) => (S.lang === "pt" ? num(n) + "º" : num(n) + (n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")));

// One made-up person's picks, and which 8 Categories have a different Favorite.
const TYPICAL = { p: [4, 0, 0, 1, 2, 1, 4, 3, 3, 2, 0, 0, 2, 0, 0, 3, 1, 2, 1, 0, 4, 1, 0, 4], f: [8, 4, 1, 2, 3, 2, 3, 4, 4, 0, 3, 1, 0, 1, 4, 4, 2, 3, 4, 3, 1, 4, 2, 2] };
const EIGHT = [0, 1, 3, 4, 7, 16, 18, 22];
// Categories without a Prediction and without a Favorite when the Ballot is unfinished: 6 are empty,
// Film Editing has only a Prediction and Casting has only a Favorite.
const EMPTY = [12, 13, 17, 18, 19, 20];
const NO_FAVORITE = [9];
const NO_PREDICTION = [23];
const MISSES = {
  17: [1, 9, 12, 15, 18, 22, 23],
  5: CATS.map((_, i) => i).filter((i) => ![2, 6, 10, 16, 21].includes(i)),
  24: [],
};

// The Ballot on screen: one row per Category with a pick. p and f are Nominee indexes, or null.
function ballot() {
  const results = S.pic === "results";
  const part = S.fill === "18";
  return CATS.map((cat, i) => {
    const len = (j) => cat.items[j][S.lang].length;
    const byLength = cat.items.map((_, j) => j).sort((a, b) => len(b) - len(a));
    const long = S.titles === "longest";
    let p = long ? byLength[0] : TYPICAL.p[i];
    if (results) {
      const miss = MISSES[S.score].includes(i);
      const losers = byLength.filter((j) => !cat.win.includes(j));
      if (!miss) p = cat.win[0];
      else if (cat.win.includes(p)) p = long ? losers[0] : losers[i % losers.length];
    }
    let f = long ? byLength.find((j) => j !== p) : TYPICAL.f[i] === p ? TYPICAL.p[i] : TYPICAL.f[i];
    if (f === p) f = byLength.find((j) => j !== p);
    if (S.diff === "0" || (S.diff === "8" && !EIGHT.includes(i))) f = p;
    if (part) {
      if (EMPTY.includes(i)) p = f = null;
      if (NO_FAVORITE.includes(i)) f = null;
      if (NO_PREDICTION.includes(i)) p = null;
    }
    const name = (j) => (j === null ? null : cat.items[j][S.lang]);
    return { i, cat: cat[S.lang], p: name(p), f: name(f), same: p !== null && p === f, hit: p !== null && cat.win.includes(p), loved: f !== null && cat.win.includes(f), win: cat.win.map(name) };
  }).filter((r) => results || r.p || r.f);
}
const lovesText = (n) => (n === 1 ? t("1 Favorite won", "1 torcida venceu") : t(`${n} Favorites won`, `${n} torcidas venceram`));
const who = () => (S.name === "long" ? "Maria Fernanda Albuquerque" : "Marina");
const groupName = () => (S.name === "long" ? t("Thursday Night Film Society", "Cineclube das Quintas-feiras") : t("Sunday cinema", "Cinema de domingo"));
// Invented places, only so each score has a believable one.
const place = () => {
  if (S.place === "none") return null;
  const [n, of] = S.place === "group" ? [{ 17: 3, 5: 12, 24: 1 }[S.score], 12] : [{ 17: 212, 5: 1191, 24: 1 }[S.score], 1284];
  return { n: ord(n), of: t(`of ${num(of)}`, `de ${num(of)}`), where: S.place === "group" ? groupName() : t("everyone", "entre todos") };
};
