// PROTOTYPE. Oscar night for players, three ways. They disagree about what comes first:
//   A  my Ballot        the wall starts gray and each Winner lights up its Category
//   B  the announcement a full-screen moment for each Winner, then a feed of the night
//   C  the people       the Leaderboard is home, drawn as a ladder with one rung per number of points
// They also explain a tie on points in three ways: A on tap, B in a sentence, C with the posters that decided it.

Object.assign(ACT, {
  tab: (u, tab) => Object.assign(u, { tab, res: null, cmp: null }),
  only: (u) => (u.onlyLeft = !u.onlyLeft),
  board: (u, g) => Object.assign(u, { tab: "board", group: g === "all" ? null : g, cmp: null, all: false }),
  res: (u, c) => (u.res = c),
  unres: (u) => (u.res = null),
  cmp: (u, id) => (u.cmp = id),
  uncmp: (u) => (u.cmp = null),
  seen: (u, film) => (S.seen.has(film) ? S.seen.delete(film) : S.seen.add(film)),
  refresh: () => (S.frozen = truth()),
  hush: (u) => (u.hushed = last()?.id ?? 0),
  card: () => (S.note = "The results card belongs to another ticket."),
});

// ---- Parts the three directions share ----
const nav = (u, first) => {
  const tab = (id, icon, text) => `<button data-act="tab:${id}" ${u.tab === id ? 'aria-current="page"' : ""}>${ic(icon, u.tab === id)}${text}</button>`;
  return `<nav class="c-nav" data-k="nav">${first ?? tab("ballot", "ballot", t("Ballot", "Cartela"))}${tab("films", "movie", t("Films", "Filmes"))}${tab("groups", "groups", t("Groups", "Grupos"))}${tab("board", "leaderboard", t("Leaderboard", "Classificação"))}</nav>`;
};
const banner = () => {
  if (N.finished) return `<div class="n-banner" data-k="banner"><span><b>${t("Final results.", "Resultado final.")}</b></span><button data-act="card">${t("Your results card", "Seu cartão de resultado")}</button></div>`;
  if (S.live) return "";
  const l = last();
  return `<div class="n-banner" data-k="banner"><span><b>${t("Not updating by itself.", "Não atualiza sozinho.")}</b> ${l ? t(`Last Winner at ${clock(l.at)}.`, `Último vencedor às ${clock(l.at)}.`) : ""}</span><button data-act="refresh">${ic("refresh")}${t("Update", "Atualizar")}</button></div>`;
};
const art = (c, list, k = 1) => `<span class="n-art${list.length > 1 ? " two" : ""}">${list.map((j) => `<img src="${sized(nom(c, j).img, k)}" alt="${esc(nom(c, j).name)}" loading="lazy" />`).join("")}</span>`;
const plusMark = () => `<i class="n-plus">${laurelPlus()}</i>`;
const loveMark = () => `<i class="n-love">${ic("favorite", true)}</i>`;
// What a Winner meant for my Ballot: a mark and one or two sentences.
const mine = (c) => {
  const r = resultOf(me, c);
  if (!r.win.length) return `<div class="n-mine"><p>${t("Taken back. The right Winner is coming.", "Corrigindo. O vencedor certo já vem.")}</p></div>`;
  const said = nom(c, me.p[c]);
  const a = r.hit ? `<p class="yes">${plusMark()}<b>${t("Your Prediction was right", "Você acertou o Palpite")}</b></p>` : `<p>${laurelZero()}<span>${t("You predicted", "Seu Palpite era")} ${esc(said.name)}</span></p>`;
  const b = r.heart ? `<p class="yes">${loveMark()}<b>${t("Your Favorite won. It counts if you tie on points.", "Sua Torcida venceu. Conta se você empatar em pontos.")}</b></p>` : r.loved ? `<p>${loveMark()}<span>${t("Your Favorite won too", "Sua Torcida também venceu")}</span></p>` : "";
  return `<div class="n-mine">${a}${b}</div>`;
};
const tieNote = (c) => ((N.win[c] ?? []).length > 1 ? `<p class="n-tie">${t("A tie: two Winners. Predicting either one scores.", "Empate: dois vencedores. Vale o Palpite em qualquer um.")}</p>` : "");
const fixNote = (e) => (e.kind === "fix" ? `<p class="n-tie">${ic("undo")}${t(`Corrected. It was not ${names(e.cat, e.was)}. All points were counted again.`, `Corrigido. Não foi ${names(e.cat, e.was)}. Todos os pontos foram recontados.`)}</p>` : "");
const chips = (u) => {
  const chip = (g) => `<button data-act="board:${g === null ? "all" : g}" aria-pressed="${u.group === g}">${esc(groupName(g))}</button>`;
  return `<div class="c-chips">${[null, 0, 1, 2].map(chip).join("")}</div>`;
};
// Before the first Winner: how full each Ballot is in a Group, and only a head count for everyone.
const beforeStart = (u) => {
  if (u.group === null) return `<p class="c-note big">${t(`${num(standings(null, {}).length)} people are playing. Places start with the first Winner.`, `${num(standings(null, {}).length)} pessoas estão jogando. As posições começam no primeiro vencedor.`)}</p>`;
  const people = PEOPLE.filter((p) => GROUPS[u.group].who.includes(p.id));
  const full = (p) => (p.id === "Rafa" ? 18 : p.id === "Bea" ? 23 : p.p.length);
  return `<p class="c-note">${t("Categories filled in. Points start with the first Winner.", "Categorias preenchidas. Os pontos começam no primeiro vencedor.")}</p><ol class="c-board">${people.map((p) => `<li data-k="${p.id}" class="${p.me ? "me" : ""}">${av(p)}<strong>${esc(label(p))}</strong><span>${t(`${full(p)} of 24`, `${full(p)} de 24`)}</span></li>`).join("")}</ol>`;
};
const noBallot = (g) => (g === null ? "" : PEOPLE.filter((p) => !p.p.length && GROUPS[g].who.includes(p.id)).map((p) => `<li data-k="${p.id}" class="n-none">${av(p)}<strong>${esc(label(p))}</strong><span>${t("No Predictions", "Sem Palpites")}</span></li>`).join(""));
const TOP = 100;
// The prepared Leaderboard: everyone in a Group, or the global top 100 plus my own row.
const cut = (g) => {
  const rows = rowsOf(g);
  if (g !== null) return { rows, own: null };
  const top = rows.slice(0, TOP);
  return { rows: top, own: top.some((r) => r.p.me) ? null : rows.find((r) => r.p.me) };
};

const pages = {
  groups: (u) => `<div class="scroll c-page" data-k="groups">${banner()}
      <header class="c-title"><h1>${t("Groups", "Grupos")}</h1></header>
      <ul class="c-groups">${GROUPS.map((g, i) => {
        const r = myRow(i);
        return `<li><button data-act="board:${i}"><b>${last() ? ord(r.place) : g.who.length}</b><span><strong>${esc(g[S.lang])}</strong><small>${last() ? t(`of ${standings(i, N.win).length}`, `de ${standings(i, N.win).length}`) : t("people", "pessoas")} ${move(r.up)}</small></span><span class="avs">${rowsOf(i).slice(0, 4).map((x) => av(x.p)).join("")}</span></button></li>`;
      }).join("")}</ul></div>`,
  films: () => {
    const all = Object.entries(FILMS).map(([id, f]) => ({ id, ...f })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
    return `<div class="scroll c-page" data-k="films"><header class="c-when"><strong>${S.seen.size}/${all.length}</strong><span>${t("films watched. Tap a poster once you have seen it.", "filmes vistos. Toque no pôster quando assistir.")}</span></header>
      <ul class="c-films">${all.map((f) => `<li><div><button data-act="seen:${f.id}" aria-pressed="${S.seen.has(f.id)}" aria-label="${t("Watched", "Já vi")}: ${esc(f.title)}"><img src="${f.img}" alt="" loading="lazy" />${S.seen.has(f.id) ? `<i>${ic("visibility", true)}</i>` : ""}</button></div><p>${esc(f.title)}</p></li>`).join("")}</ul></div>`;
  },
};

// One Category after the Lock: the Winner first, my picks, and who in my Groups predicted each Nominee.
const resultSheet = (u) => {
  if (u.res === null || u.res === undefined) return "";
  const c = u.res;
  const win = N.win[c] ?? [];
  const pals = PEOPLE.filter((p) => p.p.length && GROUPS.some((g) => g.who.includes(p.id)));
  const items = CATS[c].items.map((n, j) => ({ n, j, won: win.includes(j), by: pals.filter((p) => p.p[c] === j) })).sort((a, b) => b.won - a.won || b.by.length - a.by.length);
  return `<div class="c-scrim" data-k="scrim" data-act="unres"></div>
    <section class="c-sheet n-sheet" data-k="res" role="dialog" aria-label="${esc(catName(c))}">
      <header><h2>${esc(catName(c))}</h2><button class="x" data-act="unres" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header>
      <div class="scroll">${win.length ? tieNote(c) : `<p class="n-tie">${t("Not announced yet. Faces show who predicted each one.", "Ainda não anunciado. As fotos mostram quem palpitou em cada um.")}</p>`}
      <ul>${items.map(({ n, j, won, by }) => `<li class="${win.length && !won ? "lost" : ""}"><img src="${n.img}" alt="" /><div><strong>${esc(n.name)}</strong><small>${esc(n.sub)}</small><span class="marks">${won ? `<em>${ic("trophy", true)}${t("Winner", "Vencedor")}</em>` : ""}${me.p[c] === j ? `<i class="c-win">${laurelIcon()}</i>` : ""}${me.f[c] === j ? `<i class="c-love">${ic("favorite", true)}</i>` : ""}</span></div><span class="avs">${by.slice(0, 5).map(av).join("")}</span></li>`).join("")}</ul></div>
    </section>`;
};

// ---- A. Ballot first ----
const scoreHead = () => {
  const n = doneCats().length;
  if (!n) return `<header class="c-when"><strong>${t("Soon", "Já já")}</strong><span>${t("Your Ballot is locked. Each Winner lights up its Category.", "Sua Cartela está fechada. Cada vencedor acende a sua Categoria.")}</span></header>`;
  const all = myRow(null);
  return `<header class="n-score"><div><strong>${all.pts}</strong><span>${t(all.pts === 1 ? "point" : "points", all.pts === 1 ? "ponto" : "pontos")}<br />${N.finished ? t("of 24", "de 24") : t(`of ${n} so far`, `de ${n} até agora`)}</span></div><button data-act="board:all"><strong>${ord(all.place)}</strong><span>${t(`of ${num(rowsOf(null).length)}`, `de ${num(rowsOf(null).length)}`)}<br />${move(all.up)}</span></button></header>`;
};
const latest = () => {
  const e = last();
  if (!e || N.finished) return "";
  const win = N.win[e.cat] ?? [];
  return `<section class="n-last" data-k="l${e.id}"><button data-act="res:${e.cat}">${win.length ? art(e.cat, win) : `<span class="n-art none">${ic("undo")}</span>`}<span class="txt"><h2>${esc(catName(e.cat))}</h2><strong>${win.length ? esc(names(e.cat, win)) : ""}</strong></span></button>${fixNote(e)}${tieNote(e.cat)}${mine(e.cat)}</section>`;
};
const wall = (u) => {
  const left = waiting();
  const tile = (c) => {
    const win = N.win[c];
    if (!win) {
      const same = me.p[c] === me.f[c];
      const half = (j, k, whole) => `<span class="half ${whole ? "whole" : ""}"><img src="${nom(c, j).img}" alt="${esc(nom(c, j).name)}" loading="lazy" />${k.includes("p") ? `<i class="c-win">${laurelIcon()}</i>` : ""}${k.includes("f") ? `<i class="c-love">${ic("favorite", true)}</i>` : ""}</span>`;
      return `<li class="wait" data-k="w${c}" data-flip="w${c}"><button data-act="res:${c}"><span class="pair">${same ? half(me.p[c], "pf", true) : half(me.p[c], "p") + half(me.f[c], "f")}</span><h2>${esc(catName(c))}</h2></button></li>`;
    }
    const r = resultOf(me, c);
    return `<li class="lit" data-k="d${c}" data-flip="w${c}"><button data-act="res:${c}"><span class="pair">${win.map((j) => `<span class="half ${win.length === 1 ? "whole" : ""}"><img src="${sized(nom(c, j).img, 1.4)}" alt="" loading="lazy" /></span>`).join("")}${r.hit ? plusMark() : ""}${r.loved ? loveMark() : ""}</span><h2>${esc(catName(c))}</h2><p>${esc(names(c, win))}</p>${r.hit ? "" : `<p class="soft">${t("You predicted", "Seu Palpite:")} ${esc(nom(c, me.p[c]).name)}</p>`}</button></li>`;
  };
  return `${left.length && left.length < 24 ? `<button class="c-left" data-act="only" aria-pressed="${!!u.onlyLeft}">${t(`Show only the ${left.length} still to come`, left.length === 1 ? "Ver só a que falta" : `Ver só as ${left.length} que faltam`)}${u.onlyLeft ? ic("close") : ""}</button>` : ""}
    <ul class="c-wall n-wall">${CATS.map((_, i) => i).filter((i) => !u.onlyLeft || !N.win[i]).map(tile).join("")}</ul>`;
};
const groupChips = () => (last() ? `<div class="n-groups">${GROUPS.map((g, i) => { const r = myRow(i); return `<button data-act="board:${i}"><b>${ord(r.place)}</b><span>${esc(g[S.lang])}</span>${move(r.up)}</button>`; }).join("")}</div>` : "");

const boardRow = (r, rows, extra = "", act = "") => {
  const tied = rows.some((x) => x !== r && x.pts === r.pts);
  return `<li data-k="${r.p.id}" data-flip="${r.p.id}" class="${r.p.me ? "me" : ""}" ${act}><b>${r.place}</b>${av(r.p)}<strong>${esc(label(r.p))}</strong>${move(r.up)}${tied ? `<span class="h">${ic("favorite", true)}${r.hearts.length}</span>` : ""}<em>${r.pts}</em>${extra}</li>`;
};

V.a = {
  name: "Ballot first",
  start: () => ({ tab: "ballot", group: null, res: null, cmp: null, onlyLeft: false }),
  render(u) {
    const page = u.tab === "ballot" ? `<div class="scroll c-page" data-k="wall">${banner()}${scoreHead()}${groupChips()}${latest()}${wall(u)}</div>` : u.tab === "board" ? this.board(u) : pages[u.tab](u);
    return page + nav(u) + resultSheet(u) + this.compare(u);
  },
  board(u) {
    const { rows, own } = last() ? cut(u.group) : { rows: [] };
    const row = (r) => boardRow(r, own && r === own ? [r, ...rows] : rows, "", `data-act="cmp:${r.p.id}" role="button" tabindex="0"`);
    return `<div class="scroll c-page" data-k="board">${banner()}<header class="c-title"><h1>${t("Leaderboard", "Classificação")}</h1></header>${chips(u)}
      ${last() ? `<p class="c-note">${t("A heart shows who is level on points. Tap a name to see what decided it.", "O coração aparece em quem está empatado em pontos. Toque no nome para ver o desempate.")}</p>
      <ol class="c-board n-board">${rows.map(row).join("")}${own ? `<li class="gap" data-k="gap">${t("Your place", "Sua posição")}</li>${row(own)}` : ""}${noBallot(u.group)}</ol>` : beforeStart(u)}</div>`;
  },
  // Tap on a row: that person beside me, or my nearest rival when it is my own row.
  compare(u) {
    if (!u.cmp || !last()) return "";
    const rows = rowsOf(u.group);
    const mineRow = rows.find((r) => r.p.me);
    let other = rows.find((r) => r.p.id === u.cmp);
    if (!other) return "";
    if (other === mineRow) other = rows.find((r) => r !== mineRow && r.pts === mineRow.pts) ?? rows[rows.indexOf(mineRow) - 1] ?? rows[1];
    const pair = [other, mineRow].sort((a, b) => rows.indexOf(a) - rows.indexOf(b));
    const tied = pair[0].pts === pair[1].pts;
    const [x, y] = pair.map((r) => r.hearts.length);
    const end = !tied
      ? t(`${label(pair[0].p)} ${pair[0].p.me ? "are" : "is"} ahead by ${pts(pair[0].pts - pair[1].pts)}.`, `${label(pair[0].p)} está na frente por ${pts(pair[0].pts - pair[1].pts)}.`)
      : x === y
        ? t(`Level on both, so you share ${ord(pair[0].place)} place.`, `Empate nos dois, então vocês dividem o ${ord(pair[0].place)} lugar.`)
        : t(`Same points, so Favorites decide: ${x} to ${y}.`, `Mesmos pontos, então a Torcida decide: ${x} a ${y}.`);
    const side = (r) => `<div>${av(r.p)}<strong>${esc(label(r.p))}</strong><b>${r.pts}</b><small>${t(r.pts === 1 ? "point" : "points", r.pts === 1 ? "ponto" : "pontos")}</small>${tied ? `<p>${ic("favorite", true)}<b>${r.hearts.length}</b></p><ul>${r.hearts.map((c) => `<li><img src="${nom(c, r.p.f[c]).img}" alt="" /><small>${esc(catName(c))}</small></li>`).join("")}</ul>` : ""}</div>`;
    return `<div class="c-scrim" data-k="scrim2" data-act="uncmp"></div><section class="c-sheet n-cmp" data-k="cmp" role="dialog"><header><h2>${esc(end)}</h2><button class="x" data-act="uncmp" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header><div class="scroll"><div class="sides">${pair.map(side).join("")}</div>${tied ? `<p class="rule">${t("Only Favorites that won where the Prediction missed count here.", "Aqui só conta a Torcida que venceu onde o Palpite errou.")}</p>` : ""}</div></section>`;
  },
};

// ---- B. The announcement first ----
V.b = {
  name: "Moment first",
  start: () => ({ tab: "ballot", group: 0, res: null, cmp: null, hushed: null }),
  render(u) {
    const first = `<button data-act="tab:ballot" ${u.tab === "ballot" ? 'aria-current="page"' : ""}>${ic("trophy", u.tab === "ballot")}${t("Tonight", "Hoje")}</button>`;
    const page = u.tab === "ballot" ? this.night(u) : u.tab === "board" ? this.board(u) : pages[u.tab](u);
    return page + nav(u, first) + resultSheet(u) + this.moment(u);
  },
  strip() {
    const all = myRow(null), g = myRow(0);
    return `<header class="n-strip"><button data-act="tab:ballot"><b>${all.pts}</b><small>${t(all.pts === 1 ? "point" : "points", all.pts === 1 ? "ponto" : "pontos")}</small></button><button data-act="board:0"><b>${ord(g.place)}</b><small>${esc(groupName(0))} ${move(g.up)}</small></button><button data-act="board:all"><b>${ord(all.place)}</b><small>${t(`of ${num(rowsOf(null).length)}`, `de ${num(rowsOf(null).length)}`)} ${move(all.up)}</small></button></header>`;
  },
  night(u) {
    const list = feed();
    const left = waiting();
    const item = (e, i) => {
      const win = N.win[e.cat] ?? [];
      const r = resultOf(me, e.cat);
      if (!i && !N.finished) return `<li class="top" data-k="f${e.cat}"><button data-act="res:${e.cat}">${win.length ? art(e.cat, win, 2.4) : ""}<h2>${esc(catName(e.cat))}</h2><strong>${esc(names(e.cat, win))}</strong></button>${fixNote(e)}${tieNote(e.cat)}${mine(e.cat)}</li>`;
      return `<li data-k="f${e.cat}"><button data-act="res:${e.cat}">${art(e.cat, win)}<span class="txt"><h3>${esc(catName(e.cat))}</h3><strong>${esc(names(e.cat, win))}</strong>${r.hit ? "" : `<small>${t("You predicted", "Seu Palpite era")} ${esc(nom(e.cat, me.p[e.cat]).name)}</small>`}</span><span class="end">${r.hit ? plusMark() : ""}${r.loved ? loveMark() : ""}</span></button></li>`;
    };
    return `<div class="scroll c-page n-night" data-k="night">${banner()}${list.length ? this.strip() : `<header class="c-when"><strong>${t("Soon", "Já já")}</strong><span>${t("Your Ballot is locked. Winners show up here as they are announced.", "Sua Cartela está fechada. Os vencedores aparecem aqui assim que saem.")}</span></header>`}
      <ol class="n-feed">${list.map(item).join("")}</ol>
      ${left.length ? `<h2 class="n-h">${t(`${left.length} still to come`, left.length === 1 ? "Falta 1" : `Faltam ${left.length}`)}</h2><ul class="n-next">${left.map((c) => `<li data-k="n${c}"><button data-act="res:${c}"><strong>${esc(catName(c))}</strong><span>${laurelIcon()}${esc(nom(c, me.p[c]).name)}</span><span>${ic("favorite", true)}${esc(nom(c, me.f[c]).name)}</span></button></li>`).join("")}</ul>` : ""}</div>`;
  },
  // Covers the phone when a Winner arrives. Goes away by itself, or on a tap.
  moment(u) {
    const e = last();
    if (!e || u.hushed === null || u.hushed === e.id || N.finished) return "";
    const win = N.win[e.cat] ?? [];
    if (!win.length) return "";
    const all = myRow(null), g = myRow(0);
    return `<section class="n-moment" data-k="m${e.id}" data-act="hush" role="alertdialog" aria-label="${esc(catName(e.cat))}">${art(e.cat, win, 2.6)}<div><h2>${esc(catName(e.cat))}</h2><h1 class="${names(e.cat, win).length > 24 ? "long" : ""}">${esc(names(e.cat, win))}</h1>${fixNote(e)}${tieNote(e.cat)}${mine(e.cat)}<p class="places"><span><b>${ord(g.place)}</b>${move(g.up)}<small>${esc(groupName(0))}</small></span><span><b>${ord(all.place)}</b>${move(all.up)}<small>${t(`of ${num(rowsOf(null).length)}`, `de ${num(rowsOf(null).length)}`)}</small></span></p></div><i class="bar"></i></section>`;
  },
  board(u) {
    const { rows, own } = last() ? cut(u.group) : { rows: [] };
    const say = (r) => (r.p.me ? `<p class="why">${esc(own ? t(`${ord(TOP)} place has ${pts(rows[TOP - 1].pts)}. You are ${pts(rows[TOP - 1].pts - r.pts)} behind it.`, `O ${ord(TOP)} lugar tem ${pts(rows[TOP - 1].pts)}. Faltam ${pts(rows[TOP - 1].pts - r.pts)} para chegar lá.`) : why(r, rows))}</p>` : "");
    return `<div class="scroll c-page" data-k="board">${banner()}<header class="c-title"><h1>${t("Leaderboard", "Classificação")}</h1></header>${chips(u)}
      ${last() ? `<ol class="c-board n-board say">${rows.map((r) => boardRow(r, rows, say(r))).join("")}${own ? `<li class="gap" data-k="gap">${t("Your place", "Sua posição")}</li>${boardRow(own, [own], say(own))}` : ""}${noBallot(u.group)}</ol><p class="c-note">${ic("favorite", true)} ${HEART_RULE()}</p>` : beforeStart(u)}</div>`;
  },
};

// ---- C. The people first ----
V.c = {
  name: "People first",
  start: () => ({ tab: "board", group: 0, res: null, cmp: null, onlyLeft: false }),
  render(u) {
    const page = u.tab === "ballot" ? `<div class="scroll c-page" data-k="wall">${banner()}${scoreHead()}${wall(u)}</div>` : u.tab === "board" ? this.ladder(u) : pages[u.tab](u);
    return page + nav(u) + resultSheet(u);
  },
  now(u, rows) {
    const e = last();
    if (N.finished) return "";
    const win = N.win[e.cat] ?? [];
    const got = rows.filter((r) => win.includes(r.p.p[e.cat]));
    const count = u.group === null
      ? ""
      : `<span class="got">${got.length ? `<span class="avs">${got.slice(0, 6).map((r) => av(r.p)).join("")}</span>${t(`${got.length} of ${rows.length} got it`, got.length === 1 ? `1 de ${rows.length} acertou` : `${got.length} de ${rows.length} acertaram`)}` : t("Nobody here got it", "Ninguém aqui acertou")}</span>`;
    return `<section class="n-now" data-k="l${e.id}"><button data-act="res:${e.cat}">${win.length ? art(e.cat, win) : `<span class="n-art none">${ic("undo")}</span>`}<span class="txt"><h2>${esc(catName(e.cat))}</h2><strong>${win.length ? esc(names(e.cat, win)) : t("Taken back. The right Winner is coming.", "Corrigindo. O vencedor certo já vem.")}</strong>${win.length ? count : ""}</span></button>${fixNote(e)}${tieNote(e.cat)}</section>`;
  },
  ladder(u) {
    const head = `${last() ? (N.finished ? "" : `<header class="c-when"><strong>${doneCats().length}/24</strong><span>${t("Winners announced", "vencedores anunciados")}</span></header>`) : `<header class="c-when"><strong>${t("Soon", "Já já")}</strong><span>${t("The Ballots are locked. The ladder starts with the first Winner.", "As Cartelas estão fechadas. A escada começa no primeiro vencedor.")}</span></header>`}<div class="n-top"></div>${chips(u)}`;
    if (!last()) return `<div class="scroll c-page" data-k="board">${banner()}${head}${beforeStart(u)}</div>`;
    const { rows, own } = cut(u.group);
    const row = (r, i, all) => {
      const top = all[i - 1]?.pts !== r.pts;
      const tied = all.some((x) => x !== r && x.pts === r.pts);
      const proof = !tied ? "" : u.group === null ? `<span class="h">${ic("favorite", true)}${r.hearts.length}</span>` : r.hearts.length ? `<span class="proof">${ic("favorite", true)}${r.hearts.map((c) => `<img src="${nom(c, r.p.f[c]).img}" alt="${esc(catName(c))}: ${esc(nom(c, r.p.f[c]).name)}" />`).join("")}</span>` : `<span class="proof">${ic("favorite")}0</span>`;
      return `<li data-k="${r.p.id}" data-flip="${r.p.id}" class="${top ? "top" : ""} ${r.p.me ? "me" : ""} ${tied ? "tied" : ""}"><em>${top ? r.pts : ""}</em><div>${av(r.p)}<span class="who"><strong>${esc(label(r.p))}</strong>${proof}</span>${r.plus > 0 && !N.finished ? plusMark() : ""}${move(r.up)}<b>${ord(r.place)}</b></div></li>`;
    };
    return `<div class="scroll c-page" data-k="board">${banner()}${head}${this.now(u, u.group === null ? rows : rowsOf(u.group))}
      <ol class="n-ladder">${rows.map(row).join("")}${own ? `<li class="gap" data-k="gap">${t("Your place", "Sua posição")}</li>${row(own, 0, [own])}` : ""}${noBallot(u.group)}</ol>
      <p class="c-note">${ic("favorite", true)} ${HEART_RULE()}${u.group === null ? "" : " " + t("The posters are the ones that count.", "Os pôsteres são os que contam.")}</p></div>`;
  },
};
