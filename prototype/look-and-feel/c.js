// PROTOTYPE. Direction C: the two picks are kept apart as objects. Each Category is a pair of posters,
// laurels on the one that will win and a red heart on the one you cheer for. Same film: one whole poster.

V.c = {
  name: "Two posters",
  start: () => ({ tab: "ballot", cat: null, group: null, onlyLeft: false }),

  act: {
    tab: (u, tab) => Object.assign(u, { tab, cat: null }),
    open: (u, cat) => (u.cat = cat),
    close: (u) => (u.cat = null),
    only: (u) => (u.onlyLeft = !u.onlyLeft),
    pick: (u, kind, j) => setPick(u.cat, kind, j),
    seen: (u, film) => toggleSeen(film),
    board: (u, g) => Object.assign(u, { tab: "board", group: g === "all" ? null : g }),
  },

  render(u) {
    if (u.cat !== null) return this.category(u);
    const page = { ballot: () => this.wall(u), films: () => this.films(), groups: () => this.groups(), board: () => this.boardPage(u) }[u.tab]();
    const tab = (id, icon, text) => `<button data-act="tab:${id}" ${u.tab === id ? 'aria-current="page"' : ""}>${ic(icon, u.tab === id)}${text}</button>`;
    return `${page}<nav class="c-nav" data-k="nav">
        ${tab("ballot", "ballot", t("Ballot", "Cartela"))}${tab("films", "movie", t("Films", "Filmes"))}${tab("groups", "groups", t("Groups", "Grupos"))}${tab("board", "leaderboard", t("Leaderboard", "Classificação"))}
      </nav>`;
  },

  wall(u) {
    const left = leftList();
    const half = (i, k) => {
      const n = nominee(i, k);
      const badge = k === "p" ? `<i class="c-win">${laurelIcon()}</i>` : `<i class="c-love">${ic("favorite", true)}</i>`;
      return n
        ? `<span class="half"><img src="${n.img}" alt="${esc(n.name)}" loading="lazy" />${badge}</span>`
        : `<span class="half none">${k === "p" ? laurelIcon() : ic("favorite")}<small>${k === "p" ? t("Will win", "Vai ganhar") : t("Cheering", "Torcida")}</small></span>`;
    };
    const tiles = CATS.map((_, i) => i)
      .filter((i) => !u.onlyLeft || left.includes(i))
      .map((i) => {
        const same = pick(i, "p") !== null && pick(i, "p") === pick(i, "f");
        const n = nominee(i, "p");
        const art = same ? `<span class="half whole"><img src="${n.img}" alt="${esc(n.name)}" loading="lazy" /><i class="c-win">${laurelIcon()}</i><i class="c-love">${ic("favorite", true)}</i></span>` : half(i, "p") + half(i, "f");
        return `<li data-k="t${i}"><button data-act="open:${i}"><span class="pair">${art}</span><h2>${esc(catName(i))}</h2></button></li>`;
      })
      .join("");
    const l = lockParts();
    const when = locked()
      ? `<strong>${t("Locked", "Fechada")}</strong><span>${t("Everyone can see your Ballot", "Todos podem ver sua Cartela")}</span>`
      : l.near
        ? `<strong data-lock="clock">${l.clock}</strong><span>${t("to the Lock", "para fechar")}</span>`
        : `<strong>${l.d} ${t("days", "dias")}</strong><span>${t("to the Lock, March 14", "para fechar, em 14 de março")}</span>`;
    return `<div class="scroll c-page" data-k="wall">
      <header class="c-when ${l.near ? "hot" : ""}">${when}</header>
      <button class="c-left" data-act="only" aria-pressed="${u.onlyLeft}">${left.length ? t(`Show only the ${left.length} left`, `Ver só as ${left.length} que faltam`) : t("All 24 filled in", "Todas as 24 preenchidas")}${u.onlyLeft ? ic("close") : ""}</button>
      <ul class="c-wall">${tiles}</ul>
    </div>`;
  },

  category(u) {
    const i = u.cat;
    const next = nextLeft(i);
    const go = next !== null && next !== i ? next : null;
    const items = CATS[i].items
      .map((n, j) => {
        const p = pick(i, "p") === j;
        const f = pick(i, "f") === j;
        const seen = S.seen.has(n.film);
        const off = locked() ? "disabled" : "";
        const words = t(["WILL", "WIN"], ["VAI", "GANHAR"]);
        return `<li>
          <div class="c-poster">
            <img src="${n.img}" alt="" loading="lazy" />
            ${p ? `<i class="c-win big" data-k="w">${laurel(`<text x="50" y="50" text-anchor="middle" font-size="22" font-weight="800">${words[0]}</text><text x="50" y="69" text-anchor="middle" font-size="22" font-weight="800">${words[1]}</text>`)}</i>` : ""}
            ${f ? `<i class="c-love big" data-k="l">${ic("favorite", true)}</i>` : ""}
            <button class="c-eye" data-act="seen:${n.film}" aria-pressed="${seen}" aria-label="${t("Watched", "Já vi")}: ${esc(FILMS[n.film].title)}">${ic(seen ? "visibility" : "visibility_off", seen)}</button>
          </div>
          <h2>${esc(n.name)}</h2><p>${esc(n.sub)}</p>
          <div class="c-btns">
            <button data-act="pick:p:${j}" aria-pressed="${p}" class="p" ${off}>${laurelIcon()}${t("Will win", "Vai ganhar")}</button>
            <button data-act="pick:f:${j}" aria-pressed="${f}" class="f" ${off}>${ic("favorite", f)}${t("Cheering", "Torcida")}</button>
          </div>
        </li>`;
      })
      .join("");
    const mine = (k) => {
      const n = nominee(i, k);
      return `<span class="${k}">${k === "p" ? laurelIcon() : ic("favorite", !!n)}<b>${n ? esc(n.name) : t("No pick yet", "Sem escolha")}</b></span>`;
    };
    return `<section class="c-cat" data-k="cat${i}">
      <div class="scroll">
        <header><button data-act="close" aria-label="${t("Back to the Ballot", "Voltar para a Cartela")}">${ic("arrow_back")}</button><h1>${esc(catName(i))}</h1><p>${t(`You have watched ${seenIn(i)} of ${CATS[i].items.length}`, `Você viu ${seenIn(i)} de ${CATS[i].items.length}`)}</p></header>
        <ul class="c-items">${items}</ul>
      </div>
      <footer><div>${mine("p")}${mine("f")}</div><button data-act="${go === null ? "close" : `open:${go}`}">${go === null ? t("Done", "Pronto") : t("Next", "Próxima")}${ic(go === null ? "check" : "arrow_forward")}</button></footer>
    </section>`;
  },

  films() {
    const all = filmList();
    return `<div class="scroll c-page" data-k="films">
      <header class="c-when"><strong>${S.seen.size}/${all.length}</strong><span>${t("films watched. Tap a poster once you have seen it.", "filmes vistos. Toque no pôster quando assistir.")}</span></header>
      <ul class="c-films">${all.map((f) => `<li><button data-act="seen:${f.id}" aria-pressed="${S.seen.has(f.id)}" aria-label="${esc(f.title)}"><img src="${f.img}" alt="" loading="lazy" />${S.seen.has(f.id) ? `<i>${ic("visibility", true)}</i>` : ""}</button></li>`).join("")}</ul>
    </div>`;
  },

  groups() {
    return `<div class="scroll c-page" data-k="groups">
      <header class="c-title"><h1>${t("Groups", "Grupos")}</h1><button>${ic("add")}${t("New Group", "Novo Grupo")}</button></header>
      <ul class="c-groups">${GROUPS.map(
        (g, i) => `<li><button data-act="board:${i}"><b>${locked() ? ord(myPlace(i)) : g.who.length}</b><span><strong>${esc(g[S.lang])}</strong><small>${locked() ? t(`of ${g.who.length} people`, `de ${g.who.length} pessoas`) : t("people", "pessoas")}</small></span><span class="avs">${board(i).slice(0, 4).map(av).join("")}</span></button></li>`,
      ).join("")}</ul>
    </div>`;
  },

  boardPage(u) {
    const chip = (g, text) => `<button data-act="board:${g === null ? "all" : g}" aria-pressed="${u.group === g}">${esc(text)}</button>`;
    return `<div class="scroll c-page" data-k="board">
      <header class="c-title"><h1>${t("Leaderboard", "Classificação")}</h1></header>
      <div class="c-chips">${chip(null, t("Everyone", "Todo mundo"))}${GROUPS.map((g, i) => chip(i, g[S.lang])).join("")}</div>
      <p class="c-note">${locked() ? t("9 of 24 Winners announced", "9 de 24 vencedores anunciados") : t("Points start with the first Winner.", "Os pontos começam no primeiro vencedor.")}</p>
      <ol class="c-board">${board(u.group)
        .map((p, i) => `<li class="${p.me ? "me" : ""}">${locked() ? `<b>${i + 1}</b>` : ""}${av(p)}<strong>${esc(label(p))}</strong>${locked() ? `<span>${ic("favorite", true)}${p.hearts}</span><em>${p.pts}</em>` : ""}</li>`)
        .join("")}</ol>
    </div>`;
  },
};
