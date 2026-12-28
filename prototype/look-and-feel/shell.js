// PROTOTYPE. Draws the phone(s) and the control bar, and routes taps to the current direction.
const KEYS = Object.keys(V);
const stage = document.getElementById("stage");
const bar = document.getElementById("bar");

const q = new URLSearchParams(location.search);
if (KEYS.includes(q.get("variant"))) S.variant = q.get("variant");
if (["light", "dark", "both"].includes(q.get("theme"))) S.theme = q.get("theme");
if (["en", "pt"].includes(q.get("lang"))) S.lang = q.get("lang");
if (["logo", "text"].includes(q.get("mark"))) S.mark = q.get("mark");
if (["far", "near", "locked"].includes(q.get("time"))) S.phase = q.get("time");
loadFill(["part", "empty", "full"].includes(q.get("fill")) ? q.get("fill") : "part");

const frag = (html) => {
  const el = document.createElement("template");
  el.innerHTML = html;
  return el.content;
};

function render() {
  const small = matchMedia("(max-width: 599px)").matches;
  const themes = S.theme === "both" ? (small ? ["light"] : ["light", "dark"]) : [S.theme];
  const v = V[S.variant];
  const body = v.render(S.ui[S.variant]);
  patch(stage, frag(themes.map((th) => `<div class="phone v-${S.variant} ${th}" data-k="${S.variant}-${th}">${body}</div>`).join("")));

  const opt = (key, val, text) => `<button data-set="${key}:${val}" aria-pressed="${S[key] === val}">${text}</button>`;
  const count = (k) => CATS.filter((_, i) => pick(i, k) !== null).length;
  patch(
    bar,
    frag(`
    <div class="bar-main">
      <button data-step="-1" aria-label="Previous direction">${ic("arrow_back")}</button>
      <strong>${S.variant.toUpperCase()} (${v.name})</strong>
      <button data-step="1" aria-label="Next direction">${ic("arrow_forward")}</button>
    </div>
    <div class="bar-opts">
      <div role="group" aria-label="Theme">${opt("theme", "light", "Light")}${opt("theme", "dark", "Dark")}${small ? "" : opt("theme", "both", "Both")}</div>
      <div role="group" aria-label="Language">${opt("lang", "en", "EN")}${opt("lang", "pt", "PT")}</div>
      ${S.variant === "c" ? `<div role="group" aria-label="IMDb button">${opt("mark", "logo", "IMDb logo")}${opt("mark", "text", "IMDb lettering")}</div>` : ""}
      <div role="group" aria-label="Time to the Lock">${opt("phase", "far", "Weeks left")}${opt("phase", "near", "Minutes left")}${opt("phase", "locked", "Locked")}</div>
      <div role="group" aria-label="Ballot">${opt("fill", "empty", "Empty")}${opt("fill", "part", "Part-filled")}${opt("fill", "full", "Full")}</div>
    </div>
    <p>Predictions ${count("p")}/24 · Favorites ${count("f")}/24 · Films watched ${S.seen.size}/${Object.keys(FILMS).length}</p>`),
  );
  document.documentElement.lang = S.lang === "pt" ? "pt-BR" : "en-US";
  try {
    history.replaceState(null, "", "?" + new URLSearchParams({ variant: S.variant, theme: S.theme, lang: S.lang, time: S.phase, fill: S.fill, mark: S.mark }));
  } catch {}
}

const step = (d) => {
  S.variant = KEYS[(KEYS.indexOf(S.variant) + d + KEYS.length) % KEYS.length];
  render();
};

stage.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const [name, ...args] = el.dataset.act.split(":");
  const phone = el.closest(".phone");
  V[S.variant].act[name](S.ui[S.variant], ...args.map((a) => (/^-?\d+$/.test(a) ? +a : a)));
  render();
  V[S.variant].after?.(phone, name, args);
});
bar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.step) return step(+b.dataset.step);
  const [key, val] = b.dataset.set.split(":");
  if (key === "fill") loadFill(val);
  else S[key] = val;
  render();
});
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, [contenteditable]")) return;
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});
// The light and dark phones scroll together.
stage.addEventListener(
  "scroll",
  (e) => {
    const from = e.target.closest?.(".phone");
    if (!from) return;
    const at = [...from.querySelectorAll(".scroll")].indexOf(e.target);
    stage.querySelectorAll(".phone").forEach((p) => {
      const other = p.querySelectorAll(".scroll")[at];
      if (p !== from && other && Math.abs(other.scrollTop - e.target.scrollTop) > 1) other.scrollTop = e.target.scrollTop;
    });
  },
  true,
);
matchMedia("(max-width: 599px)").addEventListener("change", render);
setInterval(() => document.querySelectorAll("[data-lock]").forEach((el) => (el.textContent = el.dataset.lock === "clock" ? lockParts().clock : lockShort())), 1000);
render();
