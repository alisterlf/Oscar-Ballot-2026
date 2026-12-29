// PROTOTYPE. The checks, the three ways to share, and the report.
const $ = (id) => document.getElementById(id);
const APP_ADDRESS = "awards-ballot.alister.dev";
const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const MODE = installed ? "instalado" : "navegador";
const KEY = "share-test-" + MODE;
const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
const R = saved ?? { app: "WhatsApp", lang: "pt", runs: {}, answers: {} };
const save = () => localStorage.setItem(KEY, JSON.stringify(R));
const pictures = {}; // "shared-pt" -> { file, url }
let device = "";
let facts = "";

// ---------- Texts, as issue 15 describes them ----------
const HEART_MARK = "❤️";
function textOf(kind, results) {
  Object.assign(S, { pic: results ? "results" : "shared", lang: R.lang, diff: "8" });
  const rows = ballot();
  const line = (r) => {
    const mark = results ? (r.hit ? "✅ " : "❌ ") : "";
    return `${mark}${r.cat}: ${r.p ?? "–"}${r.same || !r.f ? "" : ` ${HEART_MARK} ${r.f}`}`;
  };
  const pts = rows.filter((r) => r.hit).length;
  const head = results ? t(`${who()}, 2026 results: ${pts} of 24`, `${who()}, resultado 2026: ${pts} de 24`) : t(`${who()}, 2026 Ballot`, `${who()}, Cartela 2026`);
  const short = [0, 5, 2, 1]; // Picture, Director, Actress, Actor
  const lines = kind === "short" ? short.map((i) => line(rows.find((r) => r.i === i))) : rows.map(line);
  return `${head}\n\n${lines.join("\n")}\n\n${APP_ADDRESS}`;
}

// ---------- Pictures ----------
async function drawPicture(pic, k = 1) {
  Object.assign(S, { pic, lang: R.lang, diff: "8", score: "17", place: "group", theme: "light" });
  const canvas = document.createElement("canvas");
  const t0 = performance.now();
  const pen = makePen(canvas, 1080, 1920, "light", k);
  V[CHOSEN[pic]][pic](pen);
  const t1 = performance.now();
  const blob = await new Promise((done) => canvas.toBlob(done, "image/png"));
  const t2 = performance.now();
  const name = pic === "shared" ? t("ballot-2026", "cartela-2026") : t("results-2026", "resultado-2026");
  return { file: new File([blob], `awards-ballot-${name}${k > 1 ? "-" + 1080 * k : ""}.png`, { type: "image/png" }), draw: t1 - t0, png: t2 - t1 };
}
const SAMPLE = "AÁÃÇÉÊÍÓÕÚaáãâçéêíóõúåäöø0123456789…º“";
const loadFonts = () => Promise.all([500, 600, 700, 800, 900].flatMap((n) => [document.fonts.load(`${n} 40px "Sofia Sans Extra Condensed"`, SAMPLE), document.fonts.load(`${Math.min(n, 800)} 40px "Sofia Sans"`, SAMPLE)]));

// Widths measured in Chrome on a computer. Another font, or a weight the phone ignores, gives other numbers.
const EXPECTED = [["800 100px \"Sofia Sans Extra Condensed\"", 1407], ["600 100px \"Sofia Sans Extra Condensed\"", 1306.5], ["600 100px \"Sofia Sans\"", 1938.6]];
function fontCheck() {
  const c = document.createElement("canvas").getContext("2d");
  return EXPECTED.map(([font, want]) => {
    c.font = font;
    const got = c.measureText("Atriz Coadjuvante, Direção, Stellan Skarsgård").width;
    return { font, want, got, ok: Math.abs(got / want - 1) < 0.01 };
  });
}

async function prepare() {
  const t0 = performance.now();
  await loadFonts();
  const fonts = performance.now() - t0;
  const made = {};
  for (const pic of ["shared", "results"]) {
    made[pic] = await drawPicture(pic, pic === "results" ? 2 : 1); // the ballot stays small, to compare
    pictures[pic] = { file: made[pic].file, url: URL.createObjectURL(made[pic].file) };
    document.querySelectorAll(`img[data-pic="${pic}"]`).forEach((img) => (img.src = pictures[pic].url));
  }
  for (const k of [1.5, 2]) {
    made[k] = await drawPicture("shared", k);
    pictures[k] = { file: made[k].file };
  }
  const widths = fontCheck();
  const wrong = widths.filter((w) => !w.ok);
  const ms = (n) => Math.round(n) + " ms";
  facts = `Fontes ${wrong.length ? "ERRADAS: " + wrong.map((w) => `${w.font} ${w.got.toFixed(1)} em vez de ${w.want}`).join("; ") : "certas"}, carregadas em ${ms(fonts)}. Desenhar: cartela ${ms(made.shared.draw)} + PNG ${ms(made.shared.png)} (${Math.round(made.shared.file.size / 1024)} KB), cartão ${ms(made.results.draw)} + PNG ${ms(made.results.png)} (${Math.round(made.results.file.size / 1024)} KB). Maiores: ${[1.5, 2].map((k) => `${1080 * k}x${1920 * k} ${ms(made[k].draw + made[k].png)} (${Math.round(made[k].file.size / 1024)} KB)`).join(", ")}.`;
  $("state").textContent = `Pronto. ${MODE === "instalado" ? "Página instalada" : "No navegador"}, compartilhar imagem: ${canFile() ? "sim" : "não"}, texto e link: ${navigator.share ? "sim" : "não"}.`;
  report();
}
const canFile = () => !!pictures.shared && !!navigator.canShare?.({ files: [pictures.shared.file] });

// ---------- Sharing, and what happens without it ----------
const link = () => `${location.origin}/l/${R.lang}/${crypto.randomUUID().slice(0, 8)}`;
async function copyText(s) {
  await navigator.clipboard.writeText(s);
  return "copiado";
}
async function saveImage(file) {
  const desktop = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (desktop && window.ClipboardItem) {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]).catch(() => {});
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  return desktop ? "baixada e copiada" : "baixada";
}
async function share(data, fallback) {
  if (!fallback && navigator.canShare?.(data)) {
    await navigator.share(data);
    return "enviado";
  }
  if (data.files) return "sem compartilhar: " + (await saveImage(data.files[0]));
  return "sem compartilhar: " + (await copyText(data.url ?? data.text));
}

// ---------- The checks ----------
const CHECKS = [
  { id: "ballot", title: "Imagem da cartela", pic: "shared", button: "Imagem", hint: "Mande e veja primeiro na conversa, sem abrir. Depois abra.", ask: ["Chegou inteira na conversa?", "Nítida, aberta e com zoom?", "Dá para ler tudo, aberta?"], run: () => share({ files: [pictures.shared.file] }) },
  { id: "results", title: "Cartão de resultados", pic: "results", button: "Imagem", hint: "Olhe os três números do topo na conversa, sem abrir.", ask: ["Os três números aparecem na conversa?", "Dá para ler tudo, aberto?"], run: () => share({ files: [pictures.results.file] }) },
  { id: "full", title: "Texto completo", button: "Texto", hint: "24 Categorias, uma por linha.", ask: ["Categorias separadas, sem emendar uma na outra?", "Acentos e corações certos?"], run: () => share({ text: textOf("full") }) },
  { id: "short", title: "Texto curto", button: "Texto", hint: "4 Categorias, para caber no X.", ask: ["Quebras de linha certas?", "Acentos e corações certos?"], run: () => share({ text: textOf("short") }) },
  { id: "marks", title: "Texto do resultado", button: "Texto", hint: "Com certo e errado em cada Categoria.", ask: ["✅ e ❌ aparecem?"], run: () => share({ text: textOf("full", true) }) },
  { id: "link", title: "Link", button: "Link", hint: "Espere a prévia aparecer antes de mandar. Depois veja na conversa.", ask: ["Mostrou a figura?", "Mostrou o título?", "Figura grande, na largura da mensagem?", "Dá para ler AWARDS BALLOT inteiro na figura?"], run: () => share({ url: link() }) },
  { id: "both", title: "Imagem e texto juntos", button: "Imagem + texto", hint: "O teste que explica por que são três botões. Basta uma vez por celular.", ask: ["Chegou a imagem?", "Chegou o texto?"], run: () => share({ files: [pictures.shared.file], text: textOf("short") }) },
  { id: "late", title: "Desenhar só depois do toque", button: "Imagem, desenhada agora", hint: "O contrário do combinado, para saber se o celular recusa. Pode cancelar o envio.", ask: [], run: async () => { const p = await drawPicture("shared", 2); const said = await share({ files: [p.file] }); return `${said}, desenhada em ${Math.round(p.draw + p.png)} ms`; } },
  { id: "none", title: "Sem compartilhar", button: ["Imagem", "Texto", "Link"], hint: "O que cada botão faz onde não dá para compartilhar, como em alguns navegadores de computador.", ask: ["A imagem foi baixada?", "Texto e link foram copiados?"], run: (n) => share([{ files: [pictures.shared.file] }, { text: textOf("full") }, { url: link() }][n], true) },
  ...[1.5, 2].map((k) => ({ id: "big" + k, title: `Imagem maior, ${1080 * k} × ${1920 * k}`, button: "Imagem", hint: "Mande uma vez normal e, se o WhatsApp mostrar HD na tela de envio, outra vez com HD. Compare as duas abertas, com zoom.", ask: ["Apareceu a opção HD?", "Nítida, sem HD?", "Nítida, com HD?"], run: () => share({ files: [pictures[k].file] }) })),
];
const ERRORS = { AbortError: "cancelado", NotAllowedError: "RECUSADO pelo celular (NotAllowedError)" };
const at = (id) => `${R.app}|${id}`;

async function run(check, n) {
  const t0 = performance.now();
  let said;
  try {
    said = await check.run(n);
  } catch (e) {
    said = ERRORS[e.name] ?? `ERRO ${e.name}: ${e.message}`;
  }
  said += ` (${((performance.now() - t0) / 1000).toFixed(1)} s)`;
  (R.runs[at(check.id)] ??= []).push((Array.isArray(check.button) ? check.button[n] + " " : "") + said);
  save();
  render();
}

const seg = (box, key, options) => {
  box.innerHTML = options.map(([v, words]) => `<button data-${key}="${v}" aria-pressed="${R[key] === v}">${words}</button>`).join("");
};
function render() {
  seg($("app"), "app", [["WhatsApp", "WhatsApp"], ["Outro app", "Outro app"], ["Computador", "Computador"]]);
  seg($("lang"), "lang", [["pt", "Português"], ["en", "English"]]);
  $("checks").innerHTML = CHECKS.map((c, i) => {
    const runs = R.runs[at(c.id)] ?? [];
    const buttons = [c.button].flat().map((b, n) => `<button class="go" data-run="${c.id}" data-n="${n}">${b}</button>`).join("");
    const asks = c.ask.map((q, n) => {
      const got = R.answers[at(c.id)]?.[n];
      return `<li><span>${q}</span><span class="yn"><button data-ask="${c.id}" data-n="${n}" data-v="sim" aria-pressed="${got === "sim"}">Sim</button><button data-ask="${c.id}" data-n="${n}" data-v="não" aria-pressed="${got === "não"}">Não</button></span></li>`;
    }).join("");
    const pic = c.pic ? `<button class="thumb" data-full="${c.pic}" aria-label="Ver a imagem inteira"><img data-pic="${c.pic}" src="${pictures[c.pic]?.url ?? ""}" alt="" /></button>` : "";
    return `<section class="check"><h2>${i + 1}. ${c.title}</h2><div class="body">${pic}<div><p>${c.hint}</p><div class="row">${buttons}</div>${runs.length ? `<p class="said">${runs.at(-1)}</p>` : ""}</div></div>${asks ? `<ul>${asks}</ul>` : ""}</section>`;
  }).join("");
  report();
}
function report() {
  const lines = [`Teste de compartilhar, ${MODE}`, device, facts];
  for (const app of ["WhatsApp", "Outro app", "Computador"]) {
    for (const c of CHECKS) {
      const runs = R.runs[`${app}|${c.id}`], answers = R.answers[`${app}|${c.id}`];
      if (!runs && !answers) continue;
      const said = c.ask.map((q, n) => answers?.[n] && `${q} ${answers[n]}`).filter(Boolean);
      lines.push(`[${app}] ${c.title}: ${(runs ?? ["sem toque"]).join("; ")}${said.length ? " | " + said.join(" ") : ""}`);
    }
  }
  $("report").textContent = lines.filter(Boolean).join("\n");
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.run) return run(CHECKS.find((c) => c.id === d.run), Number(d.n));
  if (d.app) R.app = d.app;
  else if (d.lang) R.lang = d.lang;
  else if (d.ask) (R.answers[at(d.ask)] ??= [])[d.n] = d.v;
  else if (d.full) {
    $("full").querySelector("img").src = pictures[d.full].url;
    return $("full").showModal();
  } else if (b.id === "copy") {
    await copyText($("report").textContent);
    b.textContent = "Copiado";
    return setTimeout(() => (b.textContent = "Copiar relatório"), 1500);
  } else if (b.id === "clear") {
    if (!confirm("Apagar as respostas deste celular?")) return;
    Object.assign(R, { runs: {}, answers: {} });
  } else return;
  save();
  render();
  if (d.lang) prepare();
});
$("full").addEventListener("click", () => $("full").close());

// iPhones hide their model and version, so the owner reads them in Settings.
(async () => {
  const ua = await navigator.userAgentData?.getHighEntropyValues(["model", "platformVersion", "fullVersionList"]).catch(() => null);
  const browser = ua?.fullVersionList?.find((x) => !/Not|Chromium/.test(x.brand));
  device = ua ? `${ua.model || "computador"}, ${ua.platform} ${ua.platformVersion}, ${browser?.brand ?? "Chromium"} ${browser?.version ?? ""}` : navigator.userAgent;
  report();
})();
render();
prepare().catch((e) => ($("state").textContent = "Não deu para preparar: " + e.message));
