// PROTOTYPE. Choosing in a Category. The poster or photo is whole and the buttons are beside it, three ways.
//   a  Rows         a middle-sized poster, with the name and two labelled buttons beside it
//   b  On one page  small posters and two columns of round buttons, so five Nominees fit without scrolling
//   c  Big poster   the poster as large as the phone allows, with two tall buttons beside it
const pickBtn = (c, k, j, text = true) => {
  const on = pick(c, k) === j;
  return `<button class="pick ${k}" data-act="pick:${k}:${j}" aria-pressed="${on}" aria-label="${tt(WORD[k])}: ${esc(nm(nom(c, j)))}">${k === "p" ? laurelIcon() : ic("favorite", on)}${text ? `<span>${tt(WORD[k])}</span>` : ""}</button>`;
};
const ROW = {
  a: (c, n, j) => `<li>${poster(n)}<div class="info"><h2>${esc(nm(n))}</h2><p>${esc(subOf(n))}</p><div class="tools">${imdbBtn(j, nm(n))}${eyeBtn(n.film, true)}</div><div class="btns">${pickBtn(c, "p", j)}${pickBtn(c, "f", j)}</div></div></li>`,
  b: (c, n, j) => `<li>${poster(n)}<div class="info"><h2>${esc(nm(n))}</h2><p>${esc(subOf(n))}</p><div class="tools">${imdbBtn(j, nm(n))}${eyeBtn(n.film)}</div></div>${pickBtn(c, "p", j, false)}${pickBtn(c, "f", j, false)}</li>`,
  c: (c, n, j) => `<li><h2>${esc(nm(n))}</h2><p>${esc(subOf(n))}</p>${poster(n)}<div class="side"><div class="tools">${imdbBtn(j, nm(n))}${eyeBtn(n.film)}</div>${pickBtn(c, "p", j)}${pickBtn(c, "f", j)}</div></li>`,
};
const categoryPage = (u) => {
  const c = u.cat, v = S.v.cat;
  const next = nextLeft(c);
  const go = next !== null && next !== c ? next : null;
  const mine = (k) => `<span class="${k}">${k === "p" ? laurelIcon() : ic("favorite", !!picked(c, k))}<b>${picked(c, k) ? esc(nm(picked(c, k))) : t("No pick yet", "Sem escolha")}</b></span>`;
  return `<section class="cat c-${v}" data-k="cat${c}-${v}">
    <header><button class="round" data-act="close" aria-label="${t("Back to the Ballot", "Voltar para a Cartela")}">${ic("arrow_back")}</button><div><h1>${esc(catName(c))}</h1><p>${t(`You have watched ${seenIn(c)} of ${CATS[c].items.length}`, `Você viu ${seenIn(c)} de ${CATS[c].items.length}`)}</p></div>${v === "b" ? `<span class="cols"><span>${laurelIcon()}${tt(WORD.p)}</span><span class="f">${ic("favorite", true)}${tt(WORD.f)}</span></span>` : ""}</header>
    <ul class="scroll items">${CATS[c].items.map((n, j) => ROW[v](c, n, j)).join("")}</ul>
    <footer><div>${mine("p")}${mine("f")}</div><button data-act="${go === null ? "close" : `open:${go}`}">${go === null ? t("Done", "Pronto") : t("Next", "Próxima")}${ic(go === null ? "check" : "arrow_forward")}</button></footer>
  </section>${aboutPage(u)}`;
};
SCREENS.cat = { a: { name: ["Rows", "Linhas"], render: categoryPage }, b: { name: ["On one page", "Tudo numa tela"], render: categoryPage }, c: { name: ["Big poster", "Pôster grande"], render: categoryPage } };

// The IMDb page. It covers the whole phone, so no dark veil falls on the posters behind it.
const ROLES = {
  0: ["Producer", "Produção"], 1: ["Actor", "Ator"], 2: ["Actress", "Atriz"], 3: ["Actor", "Ator"], 4: ["Actress", "Atriz"], 5: ["Director", "Direção"], 6: ["Writer", "Roteiro"], 7: ["Writer", "Roteiro"], 8: ["Cinematographer", "Fotografia"], 9: ["Editor", "Montagem"],
  10: ["Production design", "Design de produção"], 11: ["Costume designer", "Figurino"], 12: ["Sound", "Som"], 13: ["Makeup and hairstyling", "Maquiagem e penteados"], 14: ["Visual effects", "Efeitos visuais"], 20: ["Composer", "Trilha sonora"], 23: ["Casting director", "Direção de elenco"],
};
const aboutPage = (u) => {
  if (u.about === null) return "";
  const n = typeof u.about === "number" ? nom(u.cat, u.about) : { kind: "film", film: u.about, ...FILMS[u.about], credits: [] };
  const role = tt(ROLES[u.cat] ?? ["Nominee", "Indicação"]);
  const rows = [
    ...(n.kind === "person" ? [["person", nm(n), n.url, role]] : n.kind === "song" ? [["play_circle", nm(n), n.url, t("Song", "Canção")]] : []),
    ["movie", filmName(n.film), filmUrl(n.film), t("Film", "Filme")],
    ...n.credits.map(([name, url]) => ["person", name, url, role]),
  ];
  return `<section class="about" data-k="about" role="dialog" aria-label="${esc(nm(n))}">
    <header>${poster(n)}<h2>${esc(nm(n))}</h2><button class="round" data-act="unabout" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header>
    <ul class="scroll">${rows.map(([icon, name, url, what]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${ic(icon)}<span><strong>${esc(name)}</strong><small>${esc(what)}</small></span>${url.includes("imdb.com") ? imdbMark() : "<small>YouTube</small>"}</a></li>`).join("")}<li class="notice">${IMDB_NOTICE}</li></ul>
  </section>`;
};
