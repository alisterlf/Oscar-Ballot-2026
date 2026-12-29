// PROTOTYPE. In-memory state and helpers shared by the player and Admin screens.
const S = {
  player: "c", admin: "1", show: "both", theme: "light",
  lang: navigator.language.startsWith("pt") ? "pt" : "en",
  win: {}, log: [], finished: false, live: true, frozen: null, pend: null, seen: new Set(), ui: {}, note: "",
};
const V = {}; // player variants
const A = {}; // Admin variants
const ACT = {}; // what a tap does: ACT.name(ui, ...args)
const me = PEOPLE[0];

const t = (en, pt) => (S.lang === "pt" ? pt : en);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ic = (name, on) => `<span class="ms${on ? " on" : ""}" aria-hidden="true">${name}</span>`;
const num = (n) => n.toLocaleString(S.lang === "pt" ? "pt-BR" : "en-US");
const ord = (n) => (S.lang === "pt" ? num(n) + "º" : num(n) + (n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")));
const catName = (i) => CATS[i][S.lang];
const nom = (c, j) => CATS[c].items[j] ?? null;
const and = (list) => new Intl.ListFormat(S.lang === "pt" ? "pt-BR" : "en-US").format(list);
const names = (c, list) => and(list.map((j) => nom(c, j).name));
const pts = (n) => t(n === 1 ? "1 point" : `${n} points`, n === 1 ? "1 ponto" : `${n} pontos`);
const label = (p) => (p.me ? t("You", "Você") : p.n);
const groupName = (g) => (g === null ? t("Everyone", "Todo mundo") : GROUPS[g][S.lang]);
const clock = (min) => {
  const h = Math.floor(min / 60) % 24, m = String(min % 60).padStart(2, "0");
  return S.lang === "pt" ? `${h}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
};
// The same image, larger or smaller.
const sized = (u, k) => u.replace(/UX(\d+)_(?:CR(\d+),(\d+),(\d+),(\d+)_)?/, (_, w, ...c) => `UX${Math.round(w * k)}_` + (c[0] === undefined ? "" : `CR${c.slice(0, 4).map((n) => Math.round(n * k)).join(",")}_`));
const av = (p) => `<span class="av" style="background:${p.color}" aria-hidden="true">${esc(label(p)[0])}</span>`;

const wreath = (inner, count, step, rx, ry) => {
  let leaves = "";
  for (let i = 0; i < count; i++) {
    const deg = 112 + i * step;
    const x = (50 + 38 * Math.cos((deg * Math.PI) / 180)).toFixed(1), y = (50 + 38 * Math.sin((deg * Math.PI) / 180)).toFixed(1);
    leaves += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${deg + 62} ${x} ${y})"/>`;
  }
  return `<svg class="laurel" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><g>${leaves}</g><g transform="translate(100) scale(-1 1)">${leaves}</g>${inner}</svg>`;
};
const laurelIcon = () => wreath(`<text x="50" y="67" text-anchor="middle" font-size="50" font-weight="900">1</text>`, 4, 38, 15, 7.5);
const laurelPlus = () => wreath(`<text x="48" y="65" text-anchor="middle" font-size="44" font-weight="900">+1</text>`, 7, 21, 8.4, 3.7);

// On the night a laurel with a 1 would read as a point, so a missed Prediction shows 0.
const laurelZero = () => wreath(`<text x="50" y="66" text-anchor="middle" font-size="46" font-weight="800">0</text>`, 7, 21, 8.4, 3.7);

// ---- The log of the night. The Admin writes to S.win and S.log; N is what the phone being drawn knows. ----
let N = { win: {}, log: [], finished: false };
const truth = () => ({ win: S.win, log: S.log, finished: S.finished });
const known = () => (S.live || !S.frozen ? truth() : S.frozen);
const START = 20 * 60 + 8;
let nextId = 1;
function announce(cat, list) {
  const was = S.win[cat] ?? [];
  if (String(was) === String(list)) return;
  const kind = !list.length ? "gone" : !was.length ? "new" : was.every((j) => list.includes(j)) ? "tie" : "fix";
  // The second Winner of a tie belongs to the same announcement, so places move once, not twice.
  const prev = S.log[S.log.length - 1];
  const before = kind === "tie" && prev?.cat === cat ? prev.before : S.win;
  S.win = { ...S.win, [cat]: list };
  if (!list.length) delete S.win[cat];
  S.log = [...S.log, { id: nextId++, cat, kind, list, was, before, at: START + S.log.length * 9 }];
}
const last = () => N.log[N.log.length - 1] ?? null;
const doneCats = () => Object.keys(N.win).map(Number);
// Categories in the order they were first announced, newest first, each with its latest log entry.
const feed = () => {
  const at = new Map();
  N.log.forEach((e) => (N.win[e.cat] || e === last()) && at.set(e.cat, { ...e, first: at.get(e.cat)?.first ?? e.id }));
  return [...at.values()].sort((a, b) => b.first - a.first);
};
const waiting = () => CATS.map((_, i) => i).filter((i) => !N.win[i]);
// How one person did in one Category.
const resultOf = (p, c) => {
  const win = N.win[c] ?? [];
  const hit = win.includes(p.p[c]);
  return { win, hit, loved: win.includes(p.f[c]), heart: !hit && win.includes(p.f[c]) };
};
// Leaderboard rows with the place before the latest change, and whether they just scored.
const rowsOf = (g) => {
  const l = last();
  const rows = standings(g, N.win);
  if (!l) return rows;
  const old = new Map(standings(g, l.before).map((r) => [r.p.id, r]));
  const any = Object.keys(l.before).length > 0 && !N.finished;
  return rows.map((r) => ({ ...r, up: any ? old.get(r.p.id).place - r.place : 0, plus: r.pts - old.get(r.p.id).pts }));
};
const myRow = (g) => rowsOf(g).find((r) => r.p.me);
const move = (up) => (up ? `<span class="n-move" aria-label="${up > 0 ? t("up", "subiu") : t("down", "desceu")} ${Math.abs(up)}">${ic(up > 0 ? "arrow_upward" : "arrow_downward")}${num(Math.abs(up))}</span>` : "");

// Says in words why a row is where it is.
const HEART_RULE = () => t("On equal points, Favorites that won where the Prediction missed decide.", "Com os mesmos pontos, decide a Torcida que venceu onde o Palpite errou.");
function why(row, rows) {
  const same = rows.filter((r) => r.pts === row.pts && r !== row);
  const you = row.p.me;
  const who = label(row.p);
  if (!same.length) {
    const i = rows.indexOf(row);
    const near = i ? rows[i - 1] : rows[1];
    if (!near) return "";
    const gap = Math.abs(near.pts - row.pts);
    const verb = i ? t("behind", "atrás de") : t("ahead of", "à frente de");
    return t(`${who} ${you ? "are" : "is"} ${pts(gap)} ${verb} ${label(near.p)}.`, `${who} está ${pts(gap)} ${verb} ${label(near.p)}.`);
  }
  const level = same.filter((r) => r.place === row.place);
  const ahead = same.filter((r) => r.place < row.place);
  const behind = same.filter((r) => r.place > row.place);
  const n = (r) => r.hearts.length;
  const out = [];
  const list = (rs) => (rs.length > 3 ? t(`${rs.length} people`, `${rs.length} pessoas`) : and(rs.map((r) => (n(r) === n(row) ? label(r.p) : `${label(r.p)} (${n(r)})`))));
  if (level.length) out.push(t(`${who} and ${list(level)} share ${ord(row.place)}: same points, and ${n(row)} each on Favorites.`, `${who} e ${list(level)} dividem o ${ord(row.place)} lugar: mesmos pontos e ${n(row)} na Torcida para cada um.`));
  if (ahead.length) out.push(t(`Also on ${pts(row.pts)}, but ahead on Favorites: ${list(ahead)}. ${who} ${you ? "have" : "has"} ${n(row)}.`, `Com os mesmos ${pts(row.pts)}, mas na frente pela Torcida: ${list(ahead)}. ${who} tem ${n(row)}.`));
  if (behind.length) out.push(t(`${who} ${you ? "are" : "is"} ahead of ${list(behind)} on Favorites, with ${n(row)}.`, `${who} fica na frente de ${list(behind)} pela Torcida, com ${n(row)}.`));
  return out.join(" ");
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
