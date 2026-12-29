// PROTOTYPE. Draws the phones and the control bar, routes taps, and replays the night. Not part of any design.
const stage = document.getElementById("stage");
const bar = document.getElementById("bar");
const small = matchMedia("(max-width: 599px)");

const MOMENTS = { start: 0, first: 1, tie: 7, half: 13, all: 24, finished: 24 };
const q = new URLSearchParams(location.search);
for (const [key, ok] of Object.entries({ player: Object.keys(V), admin: Object.keys(A), show: ["player", "admin", "both"], theme: ["light", "dark", "both"], lang: ["en", "pt"] })) if (ok.includes(q.get(key))) S[key] = q.get(key);

const resetUi = () => {
  const id = S.log[S.log.length - 1]?.id ?? 0;
  S.ui.player = { ...V[S.player].start(), hushed: id };
  S.ui.admin = { ...V[S.player].start(), ...A[S.admin].start(), hushed: id };
};
function jump(to) {
  clearTimeout(S.pend?.timer);
  Object.assign(S, { win: {}, log: [], finished: false, live: true, frozen: null, pend: null, moment: to });
  ORDER.slice(0, MOMENTS[to]).forEach((c) => announce(c, WINNERS[c]));
  S.finished = to === "finished";
  resetUi();
}
let auto = null, hushTimer = null;
const nextCat = () => ORDER.find((c) => !S.win[c]);
// Version B covers the phone for a while and then gets out of the way.
function onNews() {
  clearTimeout(hushTimer);
  hushTimer = setTimeout(() => {
    const id = S.log[S.log.length - 1]?.id;
    S.ui.player.hushed = S.ui.admin.hushed = id;
    render();
  }, 9000);
}
const mistake = () => S.log.find((e) => S.win[e.cat] && String(S.win[e.cat]) !== String(WINNERS[e.cat]))?.cat;
const BAR = {
  next: () => { const c = nextCat(); if (c !== undefined) announce(c, WINNERS[c]), onNews(); },
  wrong: () => {
    const bad = mistake();
    if (bad !== undefined) return announce(bad, WINNERS[bad]), onNews();
    const c = nextCat();
    if (c !== undefined) announce(c, [(WINNERS[c][0] + 1) % CATS[c].items.length]), onNews();
  },
  auto: () => {
    if (auto) return (auto = clearInterval(auto));
    auto = setInterval(() => { if (nextCat() === undefined) auto = clearInterval(auto); else BAR.next(); render(); }, S.player === "b" ? 7000 : 3500);
    BAR.next();
  },
  live: () => ACT.live(),
};

const frag = (html) => { const el = document.createElement("template"); el.innerHTML = html; return el.content; };
function render() {
  const roles = S.show === "both" ? (small.matches ? ["player"] : ["admin", "player"]) : [S.show];
  const themes = S.theme === "both" ? (small.matches ? ["light"] : ["light", "dark"]) : [S.theme];
  const was = new Map();
  stage.querySelectorAll(".phone").forEach((p) => p.querySelectorAll("[data-flip]").forEach((el) => was.set(p.dataset.k + el.dataset.flip, el.getBoundingClientRect())));
  const seenLog = S.log.length;

  const phones = roles.flatMap((role) => themes.map((th) => {
    N = role === "admin" ? truth() : known();
    const body = role === "admin" ? A[S.admin].render(S.ui.admin) : V[S.player].render(S.ui.player);
    return `<div class="phone v-c ${th} ${role} p-${S.player} a-${S.admin}" data-role="${role}" data-k="${role}-${th}-${role === "admin" ? S.admin : S.player}"><p class="tag">${role === "admin" ? "Admin" : "Player"}</p>${body}</div>`;
  }));
  patch(stage, frag(phones.join("")));

  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && document.visibilityState === "visible")
    stage.querySelectorAll(".phone").forEach((p) => p.querySelectorAll("[data-flip]").forEach((el) => {
      const a = was.get(p.dataset.k + el.dataset.flip);
      if (!a) return;
      const b = el.getBoundingClientRect();
      if (Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1) el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.2,.8,.2,1)" });
    }));

  const opt = (key, val, text) => `<button data-set="${key}:${val}" aria-pressed="${S[key] === val}">${text}</button>`;
  const does = (name, text, on) => `<button data-do="${name}" ${on === undefined ? "" : `aria-pressed="${on}"`}>${text}</button>`;
  const pickers = `<div class="bar-main"><button data-step="player:-1" aria-label="Previous player version">${ic("arrow_back")}</button><strong>Player ${S.player.toUpperCase()} (${V[S.player].name})</strong><button data-step="player:1" aria-label="Next player version">${ic("arrow_forward")}</button></div>
    <div class="bar-main"><button data-step="admin:-1" aria-label="Previous Admin version">${ic("arrow_back")}</button><strong>Admin ${S.admin} (${A[S.admin].name})</strong><button data-step="admin:1" aria-label="Next Admin version">${ic("arrow_forward")}</button></div>`;
  patch(bar, frag(`${pickers}
    <div class="bar-opts">
      <div role="group" aria-label="Phones">${opt("show", "player", "Player")}${opt("show", "admin", "Admin")}${small.matches ? "" : opt("show", "both", "Both")}</div>
      <div role="group" aria-label="Theme">${opt("theme", "light", "Light")}${opt("theme", "dark", "Dark")}${small.matches ? "" : opt("theme", "both", "Both")}</div>
      <div role="group" aria-label="Language">${opt("lang", "en", "EN")}${opt("lang", "pt", "PT")}</div>
      <div role="group" aria-label="Jump to">${[["start", "Before"], ["first", "1st Winner"], ["tie", "The tie"], ["half", "Halfway"], ["all", "All 24"], ["finished", "Finished"]].map(([k, x]) => opt("moment", k, x)).join("")}</div>
      <div role="group" aria-label="Replay">${does("next", "Next Winner")}${does("auto", "Play by itself", !!auto)}${does("wrong", mistake() === undefined ? "Enter a wrong one" : "Correct it")}${does("live", S.live ? "Live updates on" : "Live updates off")}</div>
    </div>${S.note ? `<p>${S.note}</p>` : ""}`));
  S.note = "";
  document.documentElement.lang = S.lang === "pt" ? "pt-BR" : "en-US";
  try { history.replaceState(null, "", "?" + new URLSearchParams({ player: S.player, admin: S.admin, show: S.show, theme: S.theme, lang: S.lang, at: S.moment })); } catch {}
}

function run(el, call) {
  const [name, ...args] = call.split(":");
  const phone = el.closest(".phone");
  N = phone.dataset.role === "admin" ? truth() : known();
  ACT[name](S.ui[phone.dataset.role], ...args.map((a) => (/^-?\d+$/.test(a) ? +a : a)));
  render();
  if (["tab", "board", "go2", "send2", "back", "review"].includes(name)) phone.querySelectorAll(".scroll").forEach((s) => (s.scrollTop = 0));
  if (["go2", "send2"].includes(name)) phone.querySelector('.c-chips [aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  if (name === "board" || name === "tab") phone.querySelector(".n-board .me, .n-ladder .me")?.scrollIntoView({ block: "center" });
}
stage.addEventListener("click", (e) => { const el = e.target.closest("[data-act]"); if (el && !el.disabled) run(el, el.dataset.act); });

// Press and hold, with a finger, a mouse or the Enter key.
let held = null;
const drop = () => { if (held) clearTimeout(held.timer), held.el.classList.remove("holding"), (held = null); };
const grab = (el) => {
  drop();
  el.classList.add("holding");
  held = { el, timer: setTimeout(() => { drop(); navigator.vibrate?.(30); run(el, el.dataset.hold); }, 900) };
};
stage.addEventListener("pointerdown", (e) => { const el = e.target.closest("[data-hold]"); if (el) grab(el); });
for (const x of ["pointerup", "pointercancel"]) addEventListener(x, drop);
stage.addEventListener("contextmenu", (e) => e.target.closest("[data-hold]") && e.preventDefault());
stage.addEventListener("keyup", drop);
stage.addEventListener("keydown", (e) => {
  const el = e.target.closest("[data-hold], [role=button]");
  if (!el || !["Enter", " "].includes(e.key) || e.repeat) return;
  if (el.dataset.hold) grab(el);
  else run(el, el.dataset.act);
});

const step = (which, d) => {
  const keys = Object.keys(which === "player" ? V : A);
  S[which] = keys[(keys.indexOf(S[which]) + d + keys.length) % keys.length];
  resetUi();
  render();
};
bar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.step) { const [w, d] = b.dataset.step.split(":"); return step(w, +d); }
  if (b.dataset.do) BAR[b.dataset.do]();
  else {
    const [key, val] = b.dataset.set.split(":");
    if (key === "moment") jump(val);
    else S[key] = val;
  }
  render();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") step(S.show === "admin" ? "admin" : "player", e.key === "ArrowLeft" ? -1 : 1);
});
small.addEventListener("change", render);
jump(q.get("at") in MOMENTS ? q.get("at") : "half");
render();
