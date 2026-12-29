// PROTOTYPE. Puts the pictures on phones, and the controls in a bar.
const q = new URLSearchParams(location.search);
for (const k in OPTIONS) if (OPTIONS[k].includes(q.get(k))) S[k] = q.get(k);
if (!q.get("variant")) S.variant = CHOSEN[S.pic];
const stage = document.getElementById("stage");
const bar = document.getElementById("bar");
const full = document.getElementById("full");
const KEYS = Object.keys(V);

const draw = (variant, canvas = document.createElement("canvas")) => {
  const v = V[variant];
  const flat = S.pic === "preview";
  const pen = makePen(canvas, flat ? 1200 : 1080, flat ? 630 : 1920, S.theme === "own" ? v.own : S.theme);
  v[S.pic](pen);
  canvas.title = t("Click to see it at full size", "Clique para ver em tamanho real");
  return { canvas, log: pen.log };
};
const copy = (from) => {
  const to = document.createElement("canvas");
  to.width = from.width;
  to.height = from.height;
  to.getContext("2d").drawImage(from, 0, 0);
  return to;
};
const el = (html) => {
  const box = document.createElement("template");
  box.innerHTML = html.trim();
  return box.content.firstElementChild;
};
const put = (node, sel, canvas) => (node.querySelector(sel).prepend(canvas), node);

// The picture opened on a phone 390 px wide.
const opened = (canvas, caption) => put(el(`<figure><div class="phone open"></div><figcaption>${caption}</figcaption></figure>`), ".open", canvas);
// The same picture in a conversation: whole, and with its top and bottom cropped away.
const chat = (canvas) => {
  const f = el(`<figure><div class="phone chat"><div class="bubble one"><p>${t("Whole", "Inteira")}</p></div><div class="bubble two"><div class="crop"></div><p>${t("Cropped to the middle", "Cortada, só o meio")}</p></div></div><figcaption>${t("In a chat", "Na conversa")}</figcaption></figure>`);
  put(f, ".one", copy(canvas));
  return put(f, ".crop", copy(canvas));
};
const linkTitle = () => t("Awards Ballot, 2026 Edition", "Awards Ballot, edição de 2026");
const linkChat = (canvas, caption) => {
  const words = `<p><b>${linkTitle()}</b><small>awards-ballot.alister.dev</small></p>`;
  const f = el(`<figure><div class="phone chat flat" style="height:auto"><div class="bubble"><div class="card">${words}</div><p>https://awards-ballot.alister.dev/…</p></div><div class="bubble"><div class="card row"><div class="thumb"></div>${words}</div><p>https://awards-ballot.alister.dev/…</p></div></div><figcaption>${caption}</figcaption></figure>`);
  put(f, ".card", copy(canvas));
  return put(f, ".thumb", copy(canvas));
};
const letter = (k) => `${k.toUpperCase()}, ${t(...V[k].name[S.pic])}${CHOSEN[S.pic] === k ? t(" (chosen)", " (escolhida)") : ""}`;

function render() {
  document.documentElement.lang = S.lang === "pt" ? "pt-BR" : "en-US";
  const { canvas, log } = draw(S.variant);
  const flat = S.pic === "preview";
  if (S.show === "all") stage.replaceChildren(...KEYS.map((k) => (flat ? linkChat : opened)(draw(k).canvas, letter(k))));
  else if (flat) {
    const big = el(`<figure><div class="big"></div><figcaption>1200 × 630</figcaption></figure>`);
    canvas.style.width = "600px";
    stage.replaceChildren(put(big, ".big", canvas), linkChat(canvas, t("In a chat, large and small", "Na conversa, grande e pequena")));
  } else stage.replaceChildren(opened(canvas, t("Opened on the phone", "Aberta no celular")), chat(canvas));

  const set = (key, name, words) => `<div class="set" role="group" aria-label="${name}">${name ? `<span>${name}</span>` : ""}${OPTIONS[key].map((v, i) => `<button data-set="${key}:${v}" aria-pressed="${S[key] === v}">${words[i]}</button>`).join("")}</div>`;
  const cases = {
    shared: [["diff", t("Different Favorites", "Torcidas diferentes"), ["0", "8", "24"]], ["fill", t("Filled", "Preenchida"), ["24", "18"]]],
    results: [["score", t("Points", "Pontos"), [t("Typical", "Normal"), t("Few", "Poucos"), t("All", "Todos")]], ["place", t("Place", "Posição"), [t("Group", "Grupo"), "Global", t("None", "Sem")]], ["fill", t("Filled", "Preenchida"), ["24", "18"]]],
    preview: [],
  }[S.pic];
  if (!flat) cases.push(["titles", t("Titles", "Títulos"), [t("Typical", "Normais"), t("Longest", "Mais longos")]], ["name", t("Name", "Nome"), [t("Short", "Curto"), t("Long", "Longo")]]);
  bar.innerHTML = `
    <div class="main">
      ${set("pic", "", [t("Shared image", "Imagem compartilhada"), t("Results Card", "Cartão de resultados"), t("Link preview", "Prévia do link")])}
      ${set("variant", "", KEYS.map(letter))}
      ${set("show", "", [t("One", "Uma"), t("All three", "As três")])}
    </div>
    <div class="opts">
      ${set("lang", "", ["EN", "PT"])}
      ${set("theme", "", [t("As drawn", "Original"), t("Light", "Claro"), t("Dark", "Escuro")])}
      ${cases.map((c) => set(...c)).join("")}
      <button data-save>${t("Download PNG", "Baixar PNG")}</button>
    </div>
    <p id="state"></p>`;
  const scale = flat ? 292 / 1200 : 390 / 1080;
  const cut = [...log.cut].map(([a, b]) => `“${a}” → “${b}”`).join("; ");
  canvas.toBlob((b) => {
    const p = document.getElementById("state");
    if (p) p.textContent = `${S.variant.toUpperCase()}: ${t("smallest text", "menor texto")} ${Math.round(log.min)} px = ${(log.min * scale).toFixed(1)} px ${t("on the phone", "no celular")}. PNG ${Math.round(b.size / 1024)} KB. ${cut ? t("Shortened: ", "Encurtados: ") + cut : t("Nothing shortened.", "Nada encurtado.")}`;
  });
  try {
    history.replaceState(null, "", "?" + new URLSearchParams(S));
  } catch {}
}

bar.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if ("save" in b.dataset) {
    draw(S.variant).canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `awards-ballot-${S.pic}-${S.variant}-${S.lang}.png`;
      a.click();
    });
    return;
  }
  const [key, val] = b.dataset.set.split(":");
  S[key] = val;
  if (key === "pic") S.variant = CHOSEN[val];
  render();
  bar.querySelector(`[data-set="${key}:${val}"]`)?.focus();
});
stage.addEventListener("click", (e) => {
  if (e.target.nodeName !== "CANVAS") return;
  full.replaceChildren(copy(e.target));
  full.showModal();
});
full.addEventListener("click", () => full.close());
document.addEventListener("keydown", (e) => {
  if (full.open || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  S.variant = KEYS[(KEYS.indexOf(S.variant) + (e.key === "ArrowRight" ? 1 : -1) + KEYS.length) % KEYS.length];
  render();
});

// A canvas does not wait for web fonts, so ask for every weight, with the accents, before drawing.
const SAMPLE = "AÁÃÇÉÊÍÓÕÚaáãâçéêíóõúåäöø0123456789…º“";
Promise.all([500, 600, 700, 800, 900].flatMap((n) => [document.fonts.load(`${n} 40px "Sofia Sans Extra Condensed"`, SAMPLE), document.fonts.load(`${Math.min(n, 800)} 40px "Sofia Sans"`, SAMPLE)])).then(render, render);
