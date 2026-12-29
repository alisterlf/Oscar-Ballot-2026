// PROTOTYPE. The Films wall. Watched can no longer turn a poster from gray to color, so it shows in three ways.
//   a  An eye below   a button under each poster, filled in once watched
//   b  Two shelves    watched Films leave the wall and line up on a shelf at the top
//   c  A frame        watched Films get a thick frame with the word on it
const FILM = {
  a: (f) => `<li data-k="${f.id}"><button data-act="seen:${f.id}" aria-label="${t("Watched", "Já vi")}: ${esc(nm(f))}" tabindex="-1">${filmPoster(f.id)}</button><div class="tools">${eyeBtn(f.id)}${imdbBtn(f.id, nm(f))}</div><p>${esc(nm(f))}</p></li>`,
  c: (f) => {
    const on = S.seen.has(f.id);
    return `<li data-k="${f.id}" class="${on ? "on" : ""}"><button data-act="seen:${f.id}" aria-pressed="${on}" aria-label="${t("Watched", "Já vi")}: ${esc(nm(f))}">${filmPoster(f.id)}<span class="tag">${on ? `${ic("visibility", true)}${t("Watched", "Visto")}` : t("Not yet", "Ainda não")}</span></button><div class="foot"><p>${esc(nm(f))}</p>${imdbBtn(f.id, nm(f))}</div></li>`;
  },
};
const filmsPage = (u) => {
  const all = filmList(), v = S.v.films;
  const seen = all.filter((f) => S.seen.has(f.id)), rest = all.filter((f) => !S.seen.has(f.id));
  const head = `<header class="when"><strong>${seen.length}/${all.length}</strong><span>${t("films watched. Tap a poster once you have seen it.", "filmes vistos. Toque no pôster quando assistir.")}</span></header>`;
  const body = v !== "b"
    ? `<ul class="films f-${v}">${all.map(FILM[v]).join("")}</ul>`
    : `<h2 class="h">${t("Watched", "Já vi")}</h2>
      ${seen.length ? `<ul class="shelf">${seen.map((f) => `<li data-k="s${f.id}"><button data-act="seen:${f.id}" aria-label="${t("Take off the shelf", "Tirar da prateleira")}: ${esc(nm(f))}">${filmPoster(f.id)}</button></li>`).join("")}</ul>` : `<p class="note">${t("The films you have seen line up here.", "Os filmes que você viu ficam aqui.")}</p>`}
      <h2 class="h">${t(`${rest.length} to watch`, `Faltam ${rest.length}`)}</h2>
      <ul class="films f-b">${rest.map((f) => `<li data-k="r${f.id}"><button data-act="seen:${f.id}" aria-label="${t("Watched", "Já vi")}: ${esc(nm(f))}">${filmPoster(f.id)}</button><div class="foot"><p>${esc(nm(f))}</p>${imdbBtn(f.id, nm(f))}</div></li>`).join("")}</ul>`;
  return `<div class="scroll" data-k="films-${v}">${head}${body}</div>${nav("films")}${aboutPage(u)}`;
};
SCREENS.films = { a: { name: ["An eye below", "Olho embaixo"], render: filmsPage }, b: { name: ["Two shelves", "Duas prateleiras"], render: filmsPage }, c: { name: ["A frame", "Moldura"], render: filmsPage } };
