// PROTOTYPE. Direction B: the two picks are kept apart by place. The whole Ballot is one long slip,
// like a football-pools card: a blue cross in the first column, a pink heart in the second.
// Picking only happens in those columns, so every name on the slip is free to be its own IMDb link.
const X = `<svg viewBox="0 0 32 32" aria-hidden="true"><path pathLength="1" d="M7 8c5 4 12 11 18 17"/><path pathLength="1" d="M25 6C19 12 12 19 6 26"/></svg>`;
const HEART = `<svg viewBox="0 0 32 32" aria-hidden="true"><path pathLength="1" d="M16 26C9 20 5 16 6 11c1-5 8-6 10 0 2-6 10-5 10 1 0 5-5 9-11 14"/></svg>`;
const tally = (n) => {
  let s = "";
  let x = 2;
  for (let i = 1; i <= n; i++) {
    if (i % 5 === 0) {
      s += `<path d="M${x - 19} 15L${x - 1} 3"/>`;
      x += 5;
    } else {
      s += `<path d="M${x} 2v14"/>`;
      x += 4.5;
    }
  }
  return `<svg class="tally" width="${x + 2}" height="18" viewBox="0 0 ${x + 2} 18" aria-hidden="true">${s}</svg>`;
};

V.b = {
  name: "The slip",
  start: () => ({ tab: "ballot", group: null, open: {} }),

  act: {
    tab: (u, tab) => (u.tab = tab),
    pick: (u, cat, kind, j) => setPick(cat, kind, j),
    seen: (u, film) => toggleSeen(film),
    jump: () => {},
    more: (u, k) => (u.open[k] = true),
    board: (u, g) => Object.assign(u, { tab: "board", group: g === "all" ? null : g }),
  },
  after(phone, name, args) {
    if (name !== "jump") return;
    const box = phone.querySelector(".b-slip");
    const to = phone.querySelector(`[data-cat="${args[0]}"]`);
    box.scrollTo({ top: to.offsetTop - phone.querySelector(".b-head").offsetHeight });
  },

  render(u) {
    const tab = (id, text) => `<button role="tab" data-act="tab:${id}" aria-selected="${u.tab === id}">${text}</button>`;
    const page = { ballot: () => this.slip(u), films: () => this.films(), groups: () => this.groups(), board: () => this.boardPage(u) }[u.tab]();
    return `<div class="b-tabs" role="tablist" data-k="tabs">
        ${tab("ballot", t("Ballot", "Cartela"))}${tab("films", t("Films", "Filmes"))}${tab("groups", t("Groups", "Grupos"))}${tab("board", t("Leaderboard", "Classificação"))}
      </div>${page}`;
  },

  // The name on the first line, the film or the credits on the second, each one a link.
  names(u, n) {
    const [first, ...rest] = linksOf(n);
    const all = u.open[n.k] || rest.length <= 3;
    const shown = all ? rest : rest.slice(0, 2);
    const more = all ? "" : `<button data-act="more:${n.k}" aria-label="${t(`Show ${rest.length - 2} more people`, `Mostrar mais ${rest.length - 2} pessoas`)}">+${rest.length - 2}</button>`;
    return `<div class="b-names">${out(first, `${esc(first.name)}${first.site === "YouTube" ? ic("play_circle") : ""}`, "one")}${rest.length ? `<p>${shown.map((l) => out(l, esc(l.name))).join("")}${more}</p>` : ""}</div>`;
  },

  slip(u) {
    const left = leftList().length;
    const cells = CATS.map((_, i) => `<button data-act="jump:${i}" class="${isDone(i) ? "done" : ""}" aria-label="${i + 1}. ${esc(catName(i))}"><span>${i + 1}</span><i class="${pick(i, "p") !== null ? "on" : ""}"></i><i class="${pick(i, "f") !== null ? "on" : ""}"></i></button>`).join("");
    const box = (i, j, kind, name) => {
      const on = pick(i, kind) === j;
      const what = kind === "p" ? t("Prediction", "Palpite") : t("Favorite", "Torcida");
      return `<button class="b-box ${kind}" role="radio" aria-checked="${on}" aria-label="${what}: ${esc(name)}" ${locked() ? "disabled" : `data-act="pick:${i}:${kind}:${j}"`}><i>${kind === "p" ? X : HEART}</i></button>`;
    };
    const cats = CATS.map(
      (c, i) => `<section class="b-cat" data-cat="${i}">
        <h2><b>${i + 1}</b>${esc(catName(i))}</h2>
        ${c.items
          .map((n, j) => {
            const seen = S.seen.has(n.film);
            return `<div class="b-row">
              <button class="b-eye" data-act="seen:${n.film}" aria-pressed="${seen}" aria-label="${t("Watched", "Já vi")}: ${esc(FILMS[n.film].title)}">${ic(seen ? "visibility" : "visibility_off", seen)}</button>
              ${this.names(u, n)}
              ${box(i, j, "p", n.name)}${box(i, j, "f", n.name)}
            </div>`;
          })
          .join("")}
      </section>`,
    ).join("");
    const when = locked() ? `${ic("lock", true)}${t("Locked", "Fechada")}` : `${t("Locks in", "Fecha em")} ${lockSpan()}`;
    return `<div class="b-slip scroll" data-k="slip">
      <div class="b-head">
        <p class="b-status ${lockParts().near ? "hot" : ""}"><strong>${left ? t(`${left} of 24 left`, `Faltam ${left} de 24`) : t("All 24 filled in", "Todas as 24 preenchidas")}</strong><span>${when}</span></p>
        <div class="b-cells">${cells}</div>
        <div class="b-cols" aria-hidden="true"><span>${t("Watched", "Visto")}</span><span class="tip">${t("Names open IMDb", "Os nomes abrem o IMDb")}${ic("arrow_outward")}</span><span class="p">${t("Prediction", "Palpite")}</span><span class="f">${t("Favorite", "Torcida")}</span></div>
      </div>
      ${cats}
    </div>`;
  },

  films() {
    const all = filmList();
    return `<div class="scroll b-page" data-k="films">
      <header><h1>${t("Films you have watched", "Filmes que você viu")}</h1><p>${t(`${S.seen.size} of ${all.length}`, `${S.seen.size} de ${all.length}`)}</p>
      <progress max="${all.length}" value="${S.seen.size}"></progress></header>
      <ul class="b-films">${all
        .map(
          (f) => `<li><button role="checkbox" aria-checked="${S.seen.has(f.id)}" data-act="seen:${f.id}">
          <i>${S.seen.has(f.id) ? ic("check") : ""}</i>
          <span><strong>${esc(f.title)}</strong><small>${tally(f.count)}${f.count === 1 ? t("1 nomination", "1 indicação") : t(`${f.count} nominations`, `${f.count} indicações`)}</small></span>
        </button>${out({ name: f.title, url: filmUrl(f.id), site: "IMDb" }, `IMDb${ic("arrow_outward")}`)}</li>`,
        )
        .join("")}</ul></div>`;
  },

  groups() {
    return `<div class="scroll b-page" data-k="groups">
      <header><h1>${t("Your Groups", "Seus Grupos")}</h1><p>${t("One Ballot counts in all of them.", "A mesma Cartela vale em todos.")}</p></header>
      <ul class="b-groups">${GROUPS.map(
        (g, i) => `<li><button data-act="board:${i}"><strong>${esc(g[S.lang])}</strong><small>${t(`${g.who.length} people`, `${g.who.length} pessoas`)}</small><b>${locked() ? ord(myPlace(i)) : ""}</b>${ic("chevron_right")}</button></li>`,
      ).join("")}</ul>
      <button class="b-new">${ic("add")}${t("New Group", "Novo Grupo")}</button>
    </div>`;
  },

  boardPage(u) {
    const chip = (g, text) => `<button data-act="board:${g === null ? "all" : g}" aria-pressed="${u.group === g}">${esc(text)}</button>`;
    const rows = board(u.group)
      .map((p, i) => `<tr class="${p.me ? "me" : ""}"><td>${locked() ? i + 1 : ""}</td><th scope="row">${av(p)}${esc(label(p))}</th><td class="p">${locked() ? p.pts : "–"}</td><td class="f">${locked() ? p.hearts : "–"}</td></tr>`)
      .join("");
    return `<div class="scroll b-page" data-k="board">
      <div class="b-chips">${chip(null, t("Everyone", "Todo mundo"))}${GROUPS.map((g, i) => chip(i, g[S.lang])).join("")}</div>
      <p class="b-note">${locked() ? t("9 of 24 Winners announced. Favorites break ties.", "9 de 24 vencedores anunciados. A Torcida desempata.") : t("Points start with the first Winner.", "Os pontos começam no primeiro vencedor.")}</p>
      <table class="b-table"><thead><tr><th></th><th></th><th class="p">${t("Predictions", "Palpites")}</th><th class="f">${t("Favorites", "Torcidas")}</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
  },
};
