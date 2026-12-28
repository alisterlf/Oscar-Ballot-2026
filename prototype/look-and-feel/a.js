// PROTOTYPE. Direction A: the two picks are kept apart by time. One question fills the screen,
// and the whole screen changes color between "Who will win?" and "Who are you cheering for?".
// The answer is one big tap target, so the IMDb links sit in their own strip below it.
const ROLE = { en: { 1: "Actor", 2: "Actress", 3: "Actor", 4: "Actress", 5: "Director" }, pt: { 1: "Ator", 2: "Atriz", 3: "Ator", 4: "Atriz", 5: "Direção" } };
let aTimer = 0;

V.a = {
  name: "One question",
  start: () => ({ tab: "ballot", cat: leftList()[0] ?? 0, step: leftList().length && pick(leftList()[0], "p") !== null ? "f" : "p", sheet: false, about: null, group: null, dir: "fwd" }),

  act: {
    tab: (u, tab) => Object.assign(u, { tab, sheet: false, about: null, group: null }),
    about: (u, cat, j) => {
      clearTimeout(aTimer);
      u.about = [cat, j];
    },
    unabout: (u) => (u.about = null),
    sheet: (u, on) => (u.sheet = !!on),
    group: (u, g) => (u.group = g),
    leave: (u) => (u.group = null),
    seen: (u, film) => toggleSeen(film),
    go: (u, cat, step) => {
      clearTimeout(aTimer);
      Object.assign(u, { dir: cat < u.cat || (cat === u.cat && step === "p") ? "back" : "fwd", tab: "ballot", cat, step, sheet: false });
    },
    pick: (u, j) => {
      const first = pick(u.cat, u.step) === null;
      const { cat, step } = u;
      clearTimeout(aTimer);
      setPick(cat, step, j);
      // A first answer moves on by itself; changing an old one stays put.
      if (first) aTimer = setTimeout(() => (V.a.act.next(u), render()), 650);
    },
    next: (u) => {
      clearTimeout(aTimer);
      u.dir = "fwd";
      if (u.step === "p") return (u.step = "f");
      const n = nextLeft(u.cat);
      if (n === null) return (u.sheet = true);
      Object.assign(u, { cat: n, step: pick(n, "p") === null ? "p" : "f" });
    },
    back: (u) => {
      clearTimeout(aTimer);
      u.dir = "back";
      if (u.step === "f") return (u.step = "p");
      Object.assign(u, { cat: (u.cat + CATS.length - 1) % CATS.length, step: "f" });
    },
  },

  render(u) {
    const page = u.tab === "groups" ? this.groups(u) : u.tab === "board" ? this.boardPage(null) : locked() ? this.lockedPage() : this.flow(u);
    const tab = (id, icon, text) => `<button data-act="tab:${id}" ${u.tab === id ? 'aria-current="page"' : ""}><i>${ic(icon, u.tab === id)}</i>${text}</button>`;
    return `${page}
      <nav class="a-nav" data-k="nav">
        ${tab("ballot", "ballot", t("Ballot", "Cartela"))}
        ${tab("groups", "groups", t("Groups", "Grupos"))}
        ${tab("board", "leaderboard", t("Leaderboard", "Classificação"))}
      </nav>
      ${u.sheet ? this.sheet() : ""}${u.about ? this.about(...u.about) : ""}`;
  },

  flow(u) {
    const { cat, step } = u;
    const isP = step === "p";
    const mine = pick(cat, step);
    const left = leftList().length;
    const ticks = CATS.map((_, i) => `<button data-act="go:${i}:${pick(i, "p") === null ? "p" : "f"}" aria-label="${esc(catName(i))}" class="${i === cat ? "now" : ""}"><b class="${pick(i, "p") !== null ? "on" : ""}"></b><b class="${pick(i, "f") !== null ? "on" : ""}"></b></button>`).join("");
    const rows = CATS[cat].items
      .map((n, j) => {
        const seen = S.seen.has(n.film);
        const other = pick(cat, isP ? "f" : "p") === j;
        const tag = other ? `<em>${ic(isP ? "favorite" : "trophy", true)}${isP ? t("Your Favorite", "Sua Torcida") : t("Your Prediction", "Seu Palpite")}</em>` : "";
        return `<li class="${mine === j ? "sel" : ""}">
          <img src="${n.img}" alt="" loading="lazy" data-act="pick:${j}" />
          <button class="a-ans" data-act="pick:${j}" role="radio" aria-checked="${mine === j}">
            <span><strong>${esc(n.name)}</strong><small>${esc(n.sub)}</small>${tag}</span>
            ${mine === j ? ic("check") : ""}
          </button>
          <div class="a-links">${this.strip(cat, j)}<button class="a-seen" data-act="seen:${n.film}" aria-pressed="${seen}" aria-label="${t("Watched", "Já vi")}: ${esc(FILMS[n.film].title)}">${ic(seen ? "visibility" : "visibility_off", seen)}<small>${seen ? t("Watched", "Visto") : t("Not yet", "Não vi")}</small></button></div>
        </li>`;
      })
      .join("");
    return `<section class="a-flow ${isP ? "is-p" : "is-f"}" data-k="flow">
      <header>
        <span class="a-lock ${lockParts().near ? "hot" : ""}">${ic("schedule")}${lockSpan()}</span>
        <button class="a-left" data-act="sheet:1">${left ? t(`${left} left`, `Faltam ${left}`) : t("All done", "Completa")}${ic("apps")}</button>
      </header>
      <div class="a-ticks">${ticks}</div>
      <div class="a-q scroll ${u.dir}" data-k="q${cat}${step}">
        <h2>${esc(catName(cat))}</h2>
        <h1>${isP ? t("Who will win?", "Quem vai ganhar?") : t("Who are you cheering for?", "Para quem você torce?")}</h1>
        <ul role="radiogroup">${rows}</ul>
      </div>
      <footer>
        <button data-act="back" aria-label="${t("Back", "Voltar")}">${ic("arrow_back")}</button>
        <button class="a-next" data-act="next">${mine === null ? t("Skip for now", "Pular por enquanto") : t("Next", "Próxima")}${ic("arrow_forward")}</button>
      </footer>
    </section>`;
  },

  // IMDb links for one answer: person and film apart, or the film and its credits.
  strip(cat, j) {
    const n = CATS[cat].items[j];
    const a = (l, text) => out(l, `<span>${esc(text)}</span>${l.site === "YouTube" ? ic("play_circle") : ""}`);
    const [one, two, ...more] = linksOf(n);
    const film = t("Film", "Filme");
    let links = "";
    if (n.kind === "person") links = a(one, ROLE[S.lang][cat]) + a(two, film);
    else if (n.kind === "song") links = a(two, film) + a(one, t("Song", "Canção"));
    else links = a(one, film) + (more.length ? `<button data-act="about:${cat}:${j}"><span>${t(`${n.credits.length} people`, `${n.credits.length} pessoas`)}</span></button>` : two ? a(two, t("Person", "Pessoa")) : "");
    return `<b>${n.kind === "song" ? "" : "IMDb"}</b>${links}`;
  },

  about(cat, j) {
    const n = CATS[cat].items[j];
    const seen = S.seen.has(n.film);
    return `<div class="a-scrim" data-k="scrim2" data-act="unabout"></div>
      <section class="a-sheet low" data-k="about" role="dialog" aria-label="${esc(n.name)}">
        <header><h2>${esc(n.name)}</h2><button data-act="unabout" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header>
        <ul class="scroll a-out">${linksOf(n).map((l) => `<li>${out(l, `${ic(l.icon)}<strong>${esc(l.name)}</strong><small>${l.site}</small>${ic("arrow_outward")}`)}</li>`).join("")}</ul>
        <button class="a-saw" data-act="seen:${n.film}" aria-pressed="${seen}">${ic(seen ? "visibility" : "visibility_off", seen)}${seen ? t("Watched", "Visto") : t("Mark as watched", "Marcar como visto")}</button>
      </section>`;
  },

  list() {
    const cell = (i, k) => {
      const n = nominee(i, k);
      return `<button class="${k}${n ? "" : " none"}" ${!locked() ? `data-act="go:${i}:${k}"` : n ? `data-act="about:${i}:${pick(i, k)}"` : "disabled"}>${ic(k === "p" ? "trophy" : "favorite", !!n)}<span>${n ? esc(n.name) : t("No pick", "Sem escolha")}</span></button>`;
    };
    return `<ul class="a-list">${CATS.map((_, i) => `<li><h3>${esc(catName(i))}</h3>${cell(i, "p")}${cell(i, "f")}</li>`).join("")}</ul>`;
  },

  sheet() {
    const left = leftList().length;
    return `<div class="a-scrim" data-k="scrim" data-act="sheet:0"></div>
      <section class="a-sheet" data-k="sheet" role="dialog" aria-label="${t("Your Ballot", "Sua Cartela")}">
        <header><h2>${left ? t(`${left} Categories left`, `Faltam ${left} categorias`) : t("Your Ballot is full", "Sua Cartela está completa")}</h2><button data-act="sheet:0" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header>
        <div class="scroll">${this.list()}</div>
      </section>`;
  },

  lockedPage() {
    return `<section class="a-page scroll" data-k="locked">
      <header class="a-hero">${ic("lock", true)}<h1>${t("Your Ballot is locked", "Sua Cartela está fechada")}</h1><p>${t("Everyone can see it now.", "Agora todo mundo pode ver.")}</p></header>
      ${this.list()}
    </section>`;
  },

  groups(u) {
    if (u.group !== null) return this.boardPage(u.group);
    return `<section class="a-page scroll" data-k="groups">
      <header class="a-title"><h1>${t("Groups", "Grupos")}</h1><button class="a-add">${ic("add")}${t("New Group", "Novo Grupo")}</button></header>
      <ul class="a-groups">${GROUPS.map(
        (g, i) => `<li><button data-act="group:${i}">
          <h2>${esc(g[S.lang])}</h2>
          <span class="avs">${board(i).slice(0, 5).map(av).join("")}</span>
          <p>${locked() ? t(`You are ${ord(myPlace(i))} of ${g.who.length}`, `Você está em ${ord(myPlace(i))} de ${g.who.length}`) : t(`${g.who.length} people`, `${g.who.length} pessoas`)}</p>
          ${ic("arrow_forward")}
        </button></li>`,
      ).join("")}</ul>
    </section>`;
  },

  boardPage(g) {
    const rows = board(g)
      .map((p, i) => `<li class="${p.me ? "me" : ""}">${locked() ? `<b>${i + 1}</b>` : ""}${av(p)}<strong>${esc(label(p))}</strong>${locked() ? `<span class="h">${ic("favorite", true)}${p.hearts}</span><span class="pts">${p.pts}</span>` : ""}</li>`)
      .join("");
    const place = myPlace(g);
    const top = locked()
      ? `<header class="a-hero"><strong class="a-place">${ord(place)}</strong><h1>${g === null ? t("Leaderboard", "Classificação") : esc(GROUPS[g][S.lang])}</h1><p>${t("9 of 24 Winners announced", "9 de 24 vencedores anunciados")}</p></header>`
      : `<header class="a-hero"><h1>${g === null ? t("Leaderboard", "Classificação") : esc(GROUPS[g][S.lang])}</h1><p>${t("Points start with the first Winner. Until the Lock, nobody sees a Ballot unless its owner shares it.", "Os pontos começam no primeiro vencedor. Até lá, ninguém vê uma Cartela que o dono não compartilhou.")}</p></header>`;
    return `<section class="a-page scroll" data-k="board${g}">
      ${g === null ? "" : `<button class="a-back" data-act="leave">${ic("arrow_back")}${t("Groups", "Grupos")}</button>`}
      ${top}<ol class="a-board">${rows}</ol>
    </section>`;
  },

  after(phone, name) {
    if (["next", "back", "go"].includes(name)) stage.querySelectorAll(".a-ticks .now").forEach((n) => n.scrollIntoView({ inline: "center", block: "nearest" }));
  },
};
