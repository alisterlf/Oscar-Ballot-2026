// PROTOTYPE. In-memory state and small helpers used by all three directions.
const V = {};
const S = {
  variant: "c",
  theme: "both",
  lang: navigator.language.startsWith("pt") ? "pt" : "en",
  phase: "far",
  mark: "logo",
  fill: "part",
  picks: {},
  seen: new Set(),
  ui: {},
};
const LOCK_2027 = Date.UTC(2027, 2, 14, 22, 55);
const NEAR = Date.now() + 42 * 60e3;

const t = (en, pt) => (S.lang === "pt" ? pt : en);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ic = (name, on) => `<span class="ms${on ? " on" : ""}" aria-hidden="true">${name}</span>`;
const catName = (i) => CATS[i][S.lang];
const pick = (i, kind) => S.picks[i]?.[kind] ?? null;
const nominee = (i, kind) => CATS[i].items[pick(i, kind)] ?? null;
const isDone = (i) => pick(i, "p") !== null && pick(i, "f") !== null;
const leftList = () => CATS.map((_, i) => i).filter((i) => !isDone(i));
const locked = () => S.phase === "locked";
const seenIn = (i) => CATS[i].items.filter((n) => S.seen.has(n.film)).length;
const filmList = () => Object.entries(FILMS).map(([id, f]) => ({ id, ...f })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));

// First Category still missing a pick, looking forward from `from` and wrapping around.
const nextLeft = (from) => {
  const l = leftList();
  return l.find((i) => i > from) ?? l[0] ?? null;
};
const setPick = (i, kind, j) => {
  if (locked()) return;
  S.picks[i] = { p: null, f: null, ...S.picks[i] };
  S.picks[i][kind] = S.picks[i][kind] === j ? null : j;
};
const toggleSeen = (film) => (S.seen.has(film) ? S.seen.delete(film) : S.seen.add(film));

const lockParts = () => {
  const ms = Math.max(0, (S.phase === "near" ? NEAR : LOCK_2027) - Date.now());
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, clock: `${pad(ms / 6e4)}:${pad((ms / 1e3) % 60)}`, near: S.phase === "near" };
};
// Short form of the time to the Lock. Elements with data-lock are refreshed every second.
const lockShort = () => {
  const l = lockParts();
  return l.near ? l.clock : t(`${l.d}d ${l.h}h`, `${l.d}d ${l.h}h`);
};
const lockSpan = () => `<span data-lock>${lockShort()}</span>`;

// Everything a Nominee links to, most specific first. Songs go to YouTube, all the rest to IMDb.
const filmUrl = (id) => `https://www.imdb.com/title/${id}/`;
const linksOf = (n) => {
  const film = { icon: "movie", name: FILMS[n.film].title, url: filmUrl(n.film), site: "IMDb" };
  if (n.kind === "person") return [{ icon: "person", name: n.name, url: n.url, site: "IMDb" }, film];
  if (n.kind === "song") return [{ icon: "play_circle", name: n.name, url: n.url, site: "YouTube" }, film];
  return [film, ...n.credits.map(([name, url]) => ({ icon: "person", name, url, site: "IMDb" }))];
};
const out = (l, inner, cls = "") => `<a href="${esc(l.url)}" target="_blank" rel="noopener" class="${cls}" aria-label="${esc(l.name)}, ${t(`on ${l.site}, opens outside the app`, `no ${l.site}, abre fora do app`)}">${inner}</a>`;

// Roles come from the Category each person is nominated in; awards.json has no roles of its own.
// Documentary, animated and short films only say "directors and producers", so those two stay together.
const EITHER = ["Director or producer", "Direção ou produção"];
const ROLES = {
  0: ["Producer", "Produção"], 1: ["Actor", "Ator"], 2: ["Actress", "Atriz"], 3: ["Actor", "Ator"], 4: ["Actress", "Atriz"], 5: ["Director", "Direção"],
  6: ["Writer", "Roteiro"], 7: ["Writer", "Roteiro"], 8: ["Cinematographer", "Fotografia"], 9: ["Editor", "Montagem"], 10: ["Production designer", "Design de produção"],
  11: ["Costume designer", "Figurino"], 12: ["Sound", "Som"], 13: ["Makeup and hairstyling", "Maquiagem e penteados"], 14: ["Visual effects", "Efeitos visuais"],
  15: EITHER, 16: EITHER, 17: EITHER, 18: EITHER, 19: EITHER, 20: ["Composer", "Trilha sonora"], 23: ["Casting director", "Direção de elenco"],
};
// Production Design lists the designer first and the set decorator second.
const roleOf = (cat, at) => (cat === 10 && at === 1 ? ["Set decorator", "Decoração de set"] : ROLES[cat]);
const ROLE_ORDER = [5, 1, 2, 3, 4, 6, 7, 0, 15, 16, 17, 18, 19, 8, 9, 20, 10, 11, 13, 12, 14, 23];
// Everyone nominated for one film, each person once with all their roles.
const filmPeople = (film) => {
  const all = new Map();
  const add = (name, url, role) => {
    const p = all.get(url) ?? all.set(url, { icon: "person", name, url, site: "IMDb", roles: [] }).get(url);
    const text = t(...role);
    if (!p.roles.includes(text)) p.roles.push(text);
  };
  for (const c of ROLE_ORDER) for (const n of CATS[c].items) if (n.film === film) n.kind === "person" ? add(n.name, n.url, ROLES[c]) : n.credits.forEach(([name, url], at) => add(name, url, roleOf(c, at)));
  return [...all.values()].map((p) => ({ ...p, role: p.roles.map((r, i) => (i ? r.toLowerCase() : r)).join(", ") }));
};
const songsOf = (film) => CATS[21].items.filter((n) => n.film === film).map((n) => ({ icon: "play_circle", name: n.name, url: n.url, site: "YouTube", role: t("Song", "Canção") }));
const filmRow = (film) => ({ icon: "movie", name: FILMS[film].title, url: filmUrl(film), site: "IMDb", role: t("Film", "Filme") });

// IMDb's terms ask for written permission before its logo is used in a link, so there is a plain-lettering stand-in.
const IMDB_LETTERS = "M4.7954 8.2603v7.3636H2.8899V8.2603h1.9055zm6.5367 0v7.3636H9.6707v-4.9704l-.6711 4.9704H7.813l-.6986-4.8618-.0066 4.8618h-1.668V8.2603h2.468c.0748.4476.1492.9694.2307 1.5734l.2712 1.8713.4407-3.4447h2.4817zm2.9772 1.3289c.0742.0404.122.108.1417.2034.0279.0953.0345.3118.0345.6442v2.8548c0 .4881-.0345.7867-.0955.8954-.0609.1152-.2304.1695-.5018.1695V9.5211c.204 0 .3457.0205.4211.0681zm-.0211 6.0347c.4543 0 .8006-.0265 1.0245-.0742.2304-.0477.4204-.1357.5694-.2648.1556-.1218.2642-.298.3251-.5219.0611-.2238.1021-.6648.1021-1.3224v-2.5832c0-.6986-.0271-1.1668-.0742-1.4039-.041-.237-.1431-.4543-.3126-.6437-.1695-.1973-.4198-.3324-.7456-.421-.3191-.0808-.8542-.1285-1.7694-.1285h-1.4244v7.3636h2.3051zm5.14-1.7827c0 .3523-.0199.5762-.0544.6708-.033.0947-.1894.1424-.3046.1424-.1086 0-.19-.0477-.2238-.1351-.041-.0887-.0609-.2986-.0609-.6238v-1.9469c0-.3324.0199-.5423.0543-.6237.0338-.0808.1086-.122.2171-.122.1153 0 .2709.0412.3114.1425.041.0947.0609.2986.0609.6032v1.8926zm-2.4747-5.5809v7.3636h1.7157l.1152-.4675c.1556.1894.3251.3324.5152.4271.1828.0881.4608.1357.678.1357.3047 0 .5629-.0748.7802-.237.2165-.1562.3589-.3462.4198-.5628.0543-.2173.0887-.543.0887-.9841v-2.0675c0-.4409-.0139-.7324-.0344-.8681-.0199-.1357-.0742-.2781-.1695-.4204-.1021-.1425-.2437-.251-.4272-.3325-.1834-.0742-.3999-.1152-.6576-.1152-.2172 0-.4952.0477-.6846.1285-.1835.0887-.353.2238-.5086.4007V8.2603h-1.8309z";
const imdbMark = () =>
  S.mark === "logo"
    ? `<svg class="imdb" viewBox="1 6.4 22 11.1" aria-hidden="true"><rect x="1" y="6.4" width="22" height="11.1" rx="1.6" fill="#f5c518"/><path d="${IMDB_LETTERS}" fill="#000"/></svg>`
    : `<span class="imdb text" aria-hidden="true">IMDb</span>`;

const PEOPLE = [
  ["Marina", 8, 3, "#7A4FBF"], ["Tobias", 7, 5, "#A8461F"], ["Noor", 7, 2, "#1D7A6B"], ["me", 6, 4, "#2B5FC2"],
  ["Caio", 6, 3, "#8C6A00"], ["Bea", 5, 5, "#B0357C"], ["Dev", 5, 1, "#46702A"], ["Júlia", 4, 6, "#5B5BD0"],
  ["Ottavio", 4, 2, "#9A3B3B"], ["Sun-hee", 3, 3, "#2D7391"], ["Rafa", 2, 4, "#6E5A48"], ["Ingrid", 1, 1, "#4D6470"],
].map(([n, pts, hearts, color]) => ({ me: n === "me", n, pts, hearts, color }));
const GROUPS = [
  { en: "Sunday cinema", pt: "Cinema de domingo", who: ["Marina", "me", "Caio", "Júlia", "Rafa"] },
  { en: "Fourth floor", pt: "Quarto andar", who: ["Tobias", "Noor", "me", "Bea", "Dev", "Ottavio", "Ingrid"] },
  { en: "Family", pt: "Família", who: ["me", "Júlia", "Rafa"] },
];
const label = (p) => (p.me ? t("You", "Você") : p.n);
const board = (g) => {
  const list = (g === null ? PEOPLE : PEOPLE.filter((p) => GROUPS[g].who.includes(p.n))).slice();
  if (!locked()) return list.sort((a, b) => label(a).localeCompare(label(b)));
  return list.sort((a, b) => b.pts - a.pts || b.hearts - a.hearts);
};
const myPlace = (g) => board(g).findIndex((p) => p.me) + 1;
const ord = (n) => t(n + (["th", "st", "nd", "rd"][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10]), n + "º");
// Stands in for the Google photo.
const av = (p) => `<span class="av" style="background:${p.color}" aria-hidden="true">${esc(label(p)[0])}</span>`;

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
const laurel = (inner) => wreath(inner, 7, 21, 8.4, 3.7);
// Fewer, bigger leaves around a 1, so it still reads as laurels at icon size.
const laurelIcon = () => wreath(`<text x="50" y="67" text-anchor="middle" font-size="50" font-weight="900">1</text>`, 4, 38, 15, 7.5);

const PRESET = { 0: { p: 4, f: 8 }, 1: { p: 0, f: 4 }, 2: { p: 0, f: 0 }, 3: { p: 1, f: 2 }, 4: { p: 2, f: null }, 5: { p: 1, f: 1 }, 6: { p: 4, f: 3 }, 8: { p: 3, f: 4 }, 9: { p: 2, f: null }, 10: { p: 0, f: null }, 12: { p: 0, f: 3 }, 14: { p: 0, f: 0 }, 16: { p: 1, f: 0 }, 22: { p: null, f: 0 } };
const SEEN = ["tt30144839", "tt31193180", "tt27847051", "tt1312221", "tt14905854", "tt16311594", "tt14205554", "tt26581740", "tt27714581"];
function loadFill(kind) {
  S.fill = kind;
  S.picks = {};
  S.seen = new Set(kind === "empty" ? [] : SEEN);
  if (kind !== "empty") S.picks = structuredClone(PRESET);
  if (kind === "full") {
    CATS.forEach((_, i) => {
      S.picks[i] = { p: pick(i, "p") ?? i % 5, f: pick(i, "f") ?? (i * 2) % 5 };
    });
    filmList().slice(0, 34).forEach((f) => S.seen.add(f.id));
  }
  for (const k in V) S.ui[k] = V[k].start();
}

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
