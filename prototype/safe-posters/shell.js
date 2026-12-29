// PROTOTYPE. Draws the phones and the control bar, and routes taps. Not part of any design.
const stage = document.getElementById("stage");
const bar = document.getElementById("bar");
const small = matchMedia("(max-width: 799px)");
SCREENS.texts = { 1: { name: TEXT_NAMES[1], render: textsPage }, 2: { name: TEXT_NAMES[2], render: textsPage }, 3: { name: TEXT_NAMES[3], render: textsPage } };

const q = new URLSearchParams(location.search);
const OK = { screen: Object.keys(SCREENS), text: ["1", "2", "3"], images: ["all", "some", "none"], theme: ["light", "dark", "both"], lang: ["en", "pt"] };
for (const k in OK) if (OK[k].includes(q.get(k))) S[k] = q.get(k);
for (const k in S.v) if ("abc".includes(q.get(k) || "-")) S.v[k] = q.get(k);
if (q.has("at")) S.at = Math.min(24, Math.max(0, +q.get("at") || 0));
if (q.has("c")) S.ui.cat = Math.min(23, Math.max(0, +q.get("c") || 0));
if (q.get("home") === "board") S.ui.home = "board";
loadFill(["part", "empty", "full"].includes(q.get("fill")) ? q.get("fill") : "part");

const frag = (html) => Object.assign(document.createElement("template"), { innerHTML: html }).content;
const now = () => (S.screen === "texts" ? S.text : S.v[S.screen]);

function render() {
  const themes = S.theme === "both" ? (small.matches ? ["light"] : ["light", "dark"]) : [S.theme];
  const body = SCREENS[S.screen][now()].render(S.ui);
  patch(stage, frag(themes.map((th) => `<div class="phone ${th}" data-k="${th}">${body}</div>`).join("")));

  const opt = (key, val, text) => `<button data-set="${key}:${val}" aria-pressed="${String(S[key]) === String(val)}">${text}</button>`;
  const group = (name, inner) => `<div class="g"><span>${name}</span><div role="group" aria-label="${name}">${inner}</div></div>`;
  const texts = S.images === "none" || S.images === "some" || S.screen === "texts";
  patch(bar, frag(`
    <div class="main">
      <button data-step="-1" aria-label="${t("Previous version", "Versão anterior")}">${ic("arrow_back")}</button>
      <strong>${String(now()).toUpperCase()} · ${tt(SCREENS[S.screen][now()].name)}</strong>
      <button data-step="1" aria-label="${t("Next version", "Próxima versão")}">${ic("arrow_forward")}</button>
    </div>
    ${group(t("Screen", "Tela"), opt("screen", "ballot", t("Ballot", "Cartela")) + opt("screen", "cat", t("Category", "Categoria")) + opt("screen", "films", t("Films", "Filmes")) + opt("screen", "night", t("Oscar night", "Noite do Oscar")) + opt("screen", "texts", t("Text Posters", "Cartazes de texto")))}
    ${S.screen === "texts" ? "" : group(t("Images", "Imagens"), opt("images", "all", t("All", "Todas")) + opt("images", "some", t("Some missing", "Faltam algumas")) + opt("images", "none", t("None", "Nenhuma")))}
    ${texts && S.screen !== "texts" ? group(t("Text Poster", "Cartaz de texto"), ["1", "2", "3"].map((k) => opt("text", k, k)).join("")) : ""}
    ${S.screen === "night" ? group(t(`Winners: ${S.at}`, `Vencedores: ${S.at}`), `<button data-at="0">0</button><button data-at="${S.at - 1}">−1</button><button data-at="${S.at + 1}">+1</button><button data-at="7">${t("Tie", "Empate")}</button><button data-at="24">24</button>`) : S.screen === "texts" ? "" : group(t("Ballot", "Cartela"), opt("fill", "empty", t("Empty", "Vazia")) + opt("fill", "part", t("Half", "Metade")) + opt("fill", "full", t("Full", "Cheia")))}
    ${group(t("Theme", "Tema"), opt("theme", "light", t("Light", "Claro")) + opt("theme", "dark", t("Dark", "Escuro")) + (small.matches ? "" : opt("theme", "both", t("Both", "Os dois"))))}
    ${group(t("Language", "Idioma"), opt("lang", "pt", "PT") + opt("lang", "en", "EN"))}
    ${S.ui.note ? `<p>${S.ui.note}</p>` : ""}`));
  S.ui.note = "";
  document.documentElement.lang = S.lang === "pt" ? "pt-BR" : "en-US";
  try {
    history.replaceState(null, "", "?" + new URLSearchParams({ screen: S.screen, ...S.v, text: S.text, images: S.images, theme: S.theme, lang: S.lang, fill: S.fill, at: S.at, c: S.ui.cat, home: S.ui.home }));
  } catch {}
}

const step = (d) => {
  const keys = Object.keys(SCREENS[S.screen]);
  const to = keys[(keys.indexOf(now()) + d + keys.length) % keys.length];
  if (S.screen === "texts") S.text = to;
  else S.v[S.screen] = to;
  render();
};
stage.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const [name, ...args] = el.dataset.act.split(":");
  ACT[name](S.ui, ...args.map((a) => (/^\d+$/.test(a) ? +a : a)));
  render();
});
bar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.step) return step(+b.dataset.step);
  if (b.dataset.at) S.at = Math.min(24, Math.max(0, +b.dataset.at));
  else {
    const [key, val] = b.dataset.set.split(":");
    if (key === "fill") loadFill(val);
    else S[key] = val;
    S.ui.about = null;
  }
  render();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});
// The light and dark phones scroll together.
stage.addEventListener("scroll", (e) => {
  const from = e.target.closest?.(".phone");
  if (!from) return;
  const at = [...from.querySelectorAll(".scroll")].indexOf(e.target);
  stage.querySelectorAll(".phone").forEach((p) => {
    const other = p.querySelectorAll(".scroll")[at];
    if (p !== from && other && Math.abs(other.scrollTop - e.target.scrollTop) > 1) other.scrollTop = e.target.scrollTop;
  });
}, true);
small.addEventListener("change", render);
// Text Posters are measured, so the font has to be here first.
Promise.race([document.fonts.load(`800 100px ${COND}`, "AÇÃÉÔ"), new Promise((r) => setTimeout(r, 3000))]).finally(render);
