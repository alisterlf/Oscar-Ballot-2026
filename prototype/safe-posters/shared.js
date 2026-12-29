// PROTOTYPE. In-memory state and helpers shared by every screen.
const SCREENS = {}; // SCREENS[screen].versions[a|b|c] = { name: [en, pt], render(u) }
const ACT = {}; // what a tap does: ACT.name(ui, ...args)
const S = {
  screen: "ballot",
  v: { ballot: "a", cat: "a", films: "c", night: "b" }, // the owner's choice, 2026-12-29
  text: "1", // Text Poster version
  images: "all", // all | some | none
  theme: "both",
  lang: navigator.language.startsWith("pt") ? "pt" : "en",
  fill: "part",
  at: 9, // Winners announced so far, on Oscar night
  picks: {},
  seen: new Set(),
  ui: { cat: 0, about: null, onlyLeft: false, home: "ballot", note: "" },
};

const t = (en, pt) => (S.lang === "pt" ? pt : en);
const tt = (pair) => t(...pair);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ic = (name, on) => `<span class="ms${on ? " on" : ""}" aria-hidden="true">${name}</span>`;
const catName = (c) => CATS[c][S.lang];
const nm = (x) => x[S.lang];
const filmName = (id) => FILMS[id][S.lang];
const nom = (c, j) => CATS[c].items[j] ?? null;
const subOf = (n) => (n.kind === "film" ? n.credits.slice(0, 2).map((p) => p[0]).join(", ") + (n.credits.length > 2 ? ` +${n.credits.length - 2}` : "") : filmName(n.film));
const and = (list) => new Intl.ListFormat(S.lang === "pt" ? "pt-BR" : "en-US").format(list);
const ord = (n) => t(n + (["th", "st", "nd", "rd"][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10]), n + "º");

const pick = (c, k) => S.picks[c]?.[k] ?? null;
const picked = (c, k) => (pick(c, k) === null ? null : nom(c, pick(c, k)));
const isSame = (c) => pick(c, "p") !== null && pick(c, "p") === pick(c, "f");
const leftList = () => CATS.map((_, c) => c).filter((c) => pick(c, "p") === null || pick(c, "f") === null);
const nextLeft = (from) => leftList().find((c) => c > from) ?? leftList()[0] ?? null;
const seenIn = (c) => CATS[c].items.filter((n) => S.seen.has(n.film)).length;
const filmList = () => Object.entries(FILMS).map(([id, f]) => ({ id, ...f })).sort((a, b) => b.count - a.count || nm(a).localeCompare(nm(b)));

// ---- The one way an image reaches the screen ----
// A slot is always 2:3. The image is fitted inside it whole: never cropped, rounded, tinted or covered.
// Where there is no image, a Text Poster fills the slot.
const FILMS_WITHOUT = new Set(["tt32298285", "tt35231039", "tt39232815", "tt38691874", "tt35515733", "tt30343021", "tt3595454", "tt33019507"]);
const PEOPLE_WITHOUT = new Set(["Stellan Skarsgård", "Timothée Chalamet", "Elle Fanning", "Teyana Taylor", "Inga Ibsdotter Lilleaas"]);
const hasImage = (n) => S.images === "all" || (S.images === "some" && !(n.kind === "person" ? PEOPLE_WITHOUT.has(n.en) : FILMS_WITHOUT.has(n.film)));
const poster = (n) => `<span class="slot">${hasImage(n) ? `<img src="${n.img}" alt="${esc(nm(n))}" loading="lazy" />` : textPoster(n)}</span>`;
const filmPoster = (id) => poster({ kind: "film", film: id, ...FILMS[id] });

// ---- The two marks, always beside a poster and never on it ----
const wreath = (inner, count, step, rx, ry) => {
  let leaves = "";
  for (let i = 0; i < count; i++) {
    const deg = 112 + i * step;
    const x = (50 + 38 * Math.cos((deg * Math.PI) / 180)).toFixed(1);
    const y = (50 + 38 * Math.sin((deg * Math.PI) / 180)).toFixed(1);
    leaves += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${deg + 62} ${x} ${y})"/>`;
  }
  return `<svg class="laurel" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><g>${leaves}</g><g transform="translate(100) scale(-1 1)">${leaves}</g>${inner}</svg>`;
};
const laurelIcon = () => wreath(`<text x="50" y="67" text-anchor="middle" font-size="50" font-weight="900">1</text>`, 4, 38, 15, 7.5);
const laurelPlus = () => wreath(`<text x="48" y="65" text-anchor="middle" font-size="44" font-weight="900">+1</text>`, 7, 21, 8.4, 3.7);
const mark = (k, on = true) => `<i class="mk ${k}">${k === "p" ? laurelIcon() : ic("favorite", on)}</i>`;
const WORD = { p: ["Will win", "Vai ganhar"], f: ["Cheering", "Torcida"] };
// An empty pick: a dashed slot with the mark that is missing.
const empty = (k, words = true) => `<span class="slot none">${mark(k, false)}${words ? `<small>${tt(WORD[k])}</small>` : ""}</span>`;

// ---- Links, from prototype/look-and-feel ----
const filmUrl = (id) => `https://www.imdb.com/title/${id}/`;
const imdbMark = () => `<img class="imdb" src="IMDb_Circle_GoldBKG.svg" alt="" />`;
const IMDB_NOTICE = "IMDb, IMDbPro, STARmeter and all related logos are trademarks of IMDb.com, Inc. or its affiliates.";
const imdbBtn = (what, name) => `<button class="round" data-act="about:${what}" aria-label="IMDb: ${esc(name)}">${imdbMark()}</button>`;
const eyeBtn = (film, words) => {
  const on = S.seen.has(film);
  return `<button class="${words ? "eye" : "round eye"}" data-act="seen:${film}" aria-pressed="${on}" aria-label="${t("Watched", "Já vi")}: ${esc(filmName(film))}">${ic(on ? "visibility" : "visibility_off", on)}${words ? `<span>${on ? t("Watched", "Visto") : t("Not watched", "Não visto")}</span>` : ""}</button>`;
};

// ---- Sample Ballot ----
const PRESET = { 0: { p: 4, f: 8 }, 1: { p: 0, f: 4 }, 2: { p: 0, f: 0 }, 3: { p: 1, f: 2 }, 4: { p: 2, f: null }, 5: { p: 1, f: 1 }, 6: { p: 4, f: 3 }, 8: { p: 3, f: 4 }, 9: { p: 2, f: null }, 10: { p: 0, f: null }, 12: { p: 0, f: 3 }, 14: { p: 0, f: 0 }, 16: { p: 1, f: 0 }, 22: { p: null, f: 0 } };
const SEEN = ["tt30144839", "tt31193180", "tt27847051", "tt1312221", "tt14905854", "tt16311594", "tt14205554", "tt26581740", "tt27714581"];
function loadFill(kind) {
  S.fill = kind;
  S.seen = new Set(kind === "empty" ? [] : SEEN);
  S.picks = kind === "empty" ? {} : structuredClone(PRESET);
  if (kind !== "full") return;
  CATS.forEach((_, c) => (S.picks[c] = { p: pick(c, "p") ?? c % 5, f: pick(c, "f") ?? (c * 2) % 5 }));
  filmList().slice(0, 34).forEach((f) => S.seen.add(f.id));
}

const nav = (now) => {
  const tab = (id, icon, text) => `<button data-act="tab:${id}" ${now === id ? 'aria-current="page"' : ""}>${ic(icon, now === id)}${text}</button>`;
  return `<nav class="nav" data-k="nav">${tab("ballot", "ballot", t("Ballot", "Cartela"))}${tab("films", "movie", t("Films", "Filmes"))}${tab("groups", "groups", t("Groups", "Grupos"))}${tab("board", "leaderboard", t("Leaderboard", "Classificação"))}</nav>`;
};
Object.assign(ACT, {
  tab: (u, tab) => {
    const night = S.screen === "night";
    u.about = null;
    if (tab === "groups" || (tab === "board" && !night)) u.note = t("Not part of this prototype.", "Não faz parte deste protótipo.");
    else if (night && tab !== "films") u.home = tab;
    else S.screen = tab;
  },
  open: (u, c) => ((S.screen = "cat"), Object.assign(u, { cat: c, about: null })),
  close: (u) => ((S.screen = "ballot"), (u.about = null)),
  only: (u) => (u.onlyLeft = !u.onlyLeft),
  seen: (u, film) => (S.seen.has(film) ? S.seen.delete(film) : S.seen.add(film)),
  about: (u, what) => (u.about = what),
  unabout: (u) => (u.about = null),
  pick: (u, k, j) => (S.picks[u.cat] = { p: null, f: null, ...S.picks[u.cat], [k]: pick(u.cat, k) === j ? null : j }),
});

// Patches the live DOM to match new HTML, so scroll positions and transitions survive a re-render.
function patch(parent, next) {
  const old = [...parent.childNodes];
  const keyed = new Map(old.filter((n) => n.dataset?.k).map((n) => [n.dataset.k, n]));
  const loose = old.filter((n) => !n.dataset?.k);
  let at = parent.firstChild;
  for (const n of [...next.childNodes]) {
    let hit = null;
    if (n.dataset?.k) hit = keyed.get(n.dataset.k);
    else {
      const i = loose.findIndex((o) => o.nodeName === n.nodeName);
      if (i > -1) hit = loose.splice(0, i + 1)[i];
    }
    if (!hit || hit.nodeName !== n.nodeName) {
      parent.insertBefore(n, at);
      continue;
    }
    if (hit !== at) parent.insertBefore(hit, at);
    at = hit.nextSibling;
    old.splice(old.indexOf(hit), 1);
    if (hit.nodeType === 3) {
      if (hit.nodeValue !== n.nodeValue) hit.nodeValue = n.nodeValue;
      continue;
    }
    if (hit.nodeType !== 1) continue;
    for (const a of [...hit.attributes]) if (!n.hasAttribute(a.name)) hit.removeAttribute(a.name);
    for (const a of n.attributes) if (hit.getAttribute(a.name) !== a.value) hit.setAttribute(a.name, a.value);
    patch(hit, n);
  }
  old.forEach((n) => n.remove());
}
