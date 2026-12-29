// PROTOTYPE. Oscar night. Posters stay in color all night, so the light goes to the frame around the Category.
//   a  Bulbs            every Category has a frame of light bulbs, and the Winner switches it on
//   b  Gold card        the whole card behind the Category turns gold
//   c  Winners on top   announced Categories move up and get a large bright frame; the rest wait below, unframed
// The Leaderboard is the home screen that night (issue 19), so its "just now" card wears the same frame.
// The Winners are real, from docs/research/nominee-data-sources.md on research/nominee-data-sources. Players and order are made up.
const WINNERS = { 0: [4], 1: [3], 2: [0], 3: [1], 4: [2], 5: [1], 6: [4], 7: [3], 8: [3], 9: [2], 10: [0], 11: [0], 12: [0], 13: [0], 14: [0], 15: [3], 16: [1], 17: [2], 18: [3, 4], 19: [0], 20: [4], 21: [1], 22: [2], 23: [2] };
const ORDER = [4, 16, 17, 11, 13, 23, 18, 3, 7, 6, 10, 14, 19, 15, 20, 12, 9, 8, 22, 21, 5, 1, 2, 0];
const ME = { id: "me", color: "#2B5FC2", p: [4, 0, 0, 2, 3, 1, 4, 3, 2, 2, 0, 0, 0, 0, 0, 4, 1, 3, 3, 0, 4, 1, 0, 4], f: [8, 4, 0, 1, 2, 1, 3, 2, 3, 2, 3, 0, 3, 4, 0, 4, 1, 1, 4, 3, 4, 2, 0, 3] };
const PALS = [
  ME,
  { id: "Marina", color: "#7A4FBF", p: [4, 3, 0, 1, 2, 1, 4, 3, 2, 2, 0, 0, 0, 0, 0, 3, 1, 2, 3, 0, 4, 1, 0, 2], f: [8, 4, 0, 2, 3, 2, 3, 2, 3, 4, 3, 2, 4, 1, 0, 1, 0, 0, 4, 1, 4, 1, 0, 3] },
  { id: "Caio", color: "#8C6A00", p: [6, 4, 0, 1, 3, 1, 4, 2, 3, 2, 0, 1, 0, 0, 4, 3, 1, 0, 4, 1, 3, 1, 0, 3], f: [6, 3, 1, 1, 2, 0, 1, 3, 1, 3, 2, 0, 2, 2, 0, 0, 1, 2, 3, 0, 4, 1, 2, 2] },
  { id: "Júlia", color: "#5B5BD0", p: [2, 0, 0, 2, 2, 0, 3, 2, 3, 3, 1, 1, 3, 0, 0, 1, 2, 2, 2, 0, 2, 4, 2, 0], f: [8, 4, 2, 1, 1, 3, 3, 3, 0, 2, 0, 0, 0, 4, 1, 3, 1, 4, 3, 2, 4, 1, 0, 3] },
  { id: "Rafa", color: "#6E5A48", p: [4, 1, 3, 4, 3, 2, 1, 0, 1, 0, 3, 3, 0, 2, 1, 2, 1, 1, 0, 4, 0, 1, 1, 4], f: [6, 3, 0, 1, 2, 2, 4, 3, 3, 2, 0, 2, 3, 0, 4, 3, 3, 2, 4, 0, 4, 0, 0, 2] },
];
const who = (p) => (p === ME ? t("You", "Você") : p.id);
const av = (p) => `<span class="av" style="background:${p.color}" aria-hidden="true">${esc(who(p)[0])}</span>`;
const told = () => ORDER.slice(0, S.at);
const hit = (p, c) => WINNERS[c].includes(p.p[c]);
const loved = (p, c) => WINNERS[c].includes(p.f[c]);
const table = (cats) => {
  const rows = PALS.map((p) => ({ p, pts: cats.filter((c) => hit(p, c)).length, hearts: cats.filter((c) => !hit(p, c) && loved(p, c)) })).sort((a, b) => b.pts - a.pts || b.hearts.length - a.hearts.length || a.p.id.localeCompare(b.p.id));
  rows.forEach((r, i) => (r.place = i && rows[i - 1].pts === r.pts && rows[i - 1].hearts.length === r.hearts.length ? rows[i - 1].place : i + 1));
  return rows;
};
const names = (c) => and(WINNERS[c].map((j) => nm(nom(c, j))));
const marks = (c) => `<span class="marks"><i class="mk won">${ic("trophy", true)}</i>${hit(ME, c) ? `<i class="mk plus">${laurelPlus()}</i>` : ""}${loved(ME, c) ? mark("f") : ""}</span>`;

const lit = (c) => `<li class="lit" data-k="d${c}"><div class="frame"><h2>${esc(catName(c))}</h2><span class="won-row ${WINNERS[c].length > 1 ? "two" : ""}">${WINNERS[c].map((j) => poster(nom(c, j))).join("")}${marks(c)}</span><p><b>${esc(names(c))}</b></p>${hit(ME, c) ? "" : `<p class="soft">${t("You predicted", "Seu Palpite:")} ${esc(nm(nom(c, ME.p[c])))}</p>`}</div></li>`;
const wait = (c) => `<li class="wait" data-k="w${c}"><div class="frame"><h2>${esc(catName(c))}</h2>${PICKS[S.v.ballot](c, ME.p[c], ME.f[c])}</div></li>`;

const nightPage = (u) => {
  const v = S.v.night, done = told(), mine = table(done).find((r) => r.p === ME);
  const page = u.home === "board" ? nightBoard(v, done) : `<div class="scroll" data-k="night-${v}">
    <header class="score">${done.length ? `<strong>${mine.pts}</strong><span>${t(mine.pts === 1 ? "point" : "points", mine.pts === 1 ? "ponto" : "pontos")}<br />${t(`of ${done.length} so far`, `de ${done.length} até agora`)}</span><strong>${ord(mine.place)}</strong><span>${t("of 5 in", "de 5 em")}<br />${t("Sunday cinema", "Cinema de domingo")}</span>` : `<strong>${t("Soon", "Já já")}</strong><span>${t("Your Ballot is locked. Each Winner lights up its Category.", "Sua Cartela está fechada. Cada vencedor acende a sua Categoria.")}</span>`}</header>
    ${v === "c"
      ? `<ul class="top">${done.toReversed().map(lit).join("")}</ul>${done.length < 24 ? `<h2 class="h">${t(`${24 - done.length} still to come`, `Faltam ${24 - done.length}`)}</h2>` : ""}<ul class="wall w-${S.v.ballot}">${CATS.map((_, c) => c).filter((c) => !done.includes(c)).map(wait).join("")}</ul>`
      : `<ul class="wall w-${S.v.ballot}">${CATS.map((_, c) => (done.includes(c) ? lit(c) : wait(c))).join("")}</ul>`}
  </div>`;
  return `<div class="night n-${v}" data-k="n">${page}</div>${nav(u.home)}`;
};
const nightBoard = (v, done) => {
  const last = done.at(-1), rows = table(done);
  const got = last === undefined ? [] : PALS.filter((p) => hit(p, last));
  return `<div class="scroll" data-k="board-${v}">
    <header class="when"><strong>${done.length}/24</strong><span>${t("Winners announced", "vencedores anunciados")}</span></header>
    ${last === undefined ? "" : `<div class="now lit" data-k="now${last}"><div class="frame"><span class="won-row ${WINNERS[last].length > 1 ? "two" : ""}">${WINNERS[last].map((j) => poster(nom(last, j))).join("")}</span><div><h2>${esc(catName(last))}</h2><p><b>${esc(names(last))}</b></p><p class="got">${got.map(av).join("")}${got.length ? t(`${got.length} of 5 got it`, got.length === 1 ? "1 de 5 acertou" : `${got.length} de 5 acertaram`) : t("Nobody here got it", "Ninguém aqui acertou")}</p></div></div></div>`}
    <h2 class="h">${t("Sunday cinema", "Cinema de domingo")}</h2>
    <ol class="board">${rows.map((r) => `<li data-k="${r.p.id}" class="${r.p === ME ? "me" : ""}"><em>${r.pts}</em>${av(r.p)}<span class="who"><strong>${esc(who(r.p))}</strong>${rows.some((x) => x !== r && x.pts === r.pts) && r.hearts.length ? `<span class="proof">${ic("favorite", true)}${r.hearts.slice(0, 5).map((c) => poster(nom(c, r.p.f[c]))).join("")}</span>` : ""}</span>${last !== undefined && hit(r.p, last) ? `<i class="mk plus">${laurelPlus()}</i>` : ""}<b>${ord(r.place)}</b></li>`).join("")}</ol>
    <p class="note">${t("On equal points, Favorites that won where the Prediction missed decide. The posters are the ones that count.", "Com os mesmos pontos, decide a Torcida que venceu onde o Palpite errou. Os pôsteres são os que contam.")}</p>
  </div>`;
};
SCREENS.night = { a: { name: ["Bulbs", "Lâmpadas"], render: nightPage }, b: { name: ["Gold card", "Cartão dourado"], render: nightPage }, c: { name: ["Winners on top", "Vencedores no topo"], render: nightPage } };

// ---- A test sheet for the Text Poster: the longest titles of 2026 at the three sizes the app uses ----
const textsPage = () => {
  const films = Object.keys(FILMS).sort((a, b) => filmName(b).length - filmName(a).length);
  const seen = new Set();
  const people = CATS.flatMap((c) => c.items).filter((n) => n.kind === "person" && !seen.has(n.en) && seen.add(n.en)).sort((a, b) => b.en.length - a.en.length);
  const film = (id) => ({ kind: "film", film: id, ...FILMS[id] });
  const row = (title, cls, list) => `<h2 class="h">${title}</h2><ul class="specimen ${cls}">${list.map((n) => `<li><span class="slot">${textPoster(n)}</span></li>`).join("")}</ul>`;
  return `<div class="scroll" data-k="texts">
    ${row(t("The longest titles", "Os títulos mais longos"), "s3", films.slice(0, 9).map(film))}
    ${row(t("The same, at the size of the Ballot", "Os mesmos, no tamanho da Cartela"), "s4", films.slice(0, 8).map(film))}
    ${row(t("The smallest size", "O menor tamanho"), "s6", films.slice(0, 6).map(film))}
    ${row(t("The shortest titles", "Os títulos mais curtos"), "s3", films.slice(-6).map(film))}
    ${row(t("People, longest names first", "Pessoas, começando pelos nomes mais longos"), "s3", people.slice(0, 9))}
  </div>`;
};
