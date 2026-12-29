// PROTOTYPE. Oscar night for the Admin, three ways. They disagree about how a mistake is kept from going out:
//   1  the whole night on one screen, two taps, and 8 seconds to undo before anyone sees it
//   2  one Category at a time, pick, then a button that says exactly what will go out
//   3  no screens to open: press and hold the winning poster for a second
// Live updates and finishing the Edition are the same in all three.

const HOLD_BACK = 8000;
const sendPending = () => {
  if (!S.pend) return;
  clearTimeout(S.pend.timer);
  const { cat, list } = S.pend;
  S.pend = null;
  announce(cat, list);
  onNews();
};

Object.assign(ACT, {
  enter: (u) => (u.mode = "enter"),
  play: (u) => (u.mode = "play"),
  live: () => {
    S.live = !S.live;
    S.frozen = S.live ? null : truth();
  },
  review: (u) => Object.assign(u, { mode: "review", ask: false, more: false, open: null }),
  back: (u) => Object.assign(u, { mode: "enter", ask: false }),
  ask: (u) => (u.ask = true),
  unask: (u) => (u.ask = false),
  finish: (u) => {
    sendPending();
    S.finished = true;
    u.ask = false;
  },
  reopen: () => (S.finished = false),
  more: (u) => (u.more = !u.more),
  // 1
  open: (u, c) => Object.assign(u, { open: c, two: (S.win[c] ?? []).length > 1 ? [...S.win[c]] : null }),
  unopen: (u) => (u.open = null),
  two: (u) => (u.two = u.two ? null : [...(S.win[u.open] ?? [])]),
  pick1: (u, j) => {
    const c = u.open;
    if (u.two) {
      u.two = u.two.includes(j) ? u.two.filter((x) => x !== j) : [...u.two, j].sort((a, b) => a - b);
      if (u.two.length < 2) return;
    }
    const list = u.two ?? [j];
    u.open = null;
    if (String(S.win[c] ?? "") === String(list)) return;
    sendPending();
    S.pend = { cat: c, list, timer: setTimeout(() => (sendPending(), render()), HOLD_BACK) };
  },
  sendNow: () => sendPending(),
  drop: () => {
    clearTimeout(S.pend?.timer);
    S.pend = null;
  },
  remove: (u, c) => {
    announce(c, []);
    u.open = null;
    u.sel = [];
  },
  // 2
  go2: (u, c) => Object.assign(u, { cat2: c, sel: [...(S.win[c] ?? [])], top: true }),
  sel: (u, j) => (u.sel = u.sel.includes(j) ? u.sel.filter((x) => x !== j) : [...u.sel, j].sort((a, b) => a - b)),
  send2: (u) => {
    const isNew = !S.win[u.cat2];
    announce(u.cat2, u.sel);
    onNews();
    N = truth();
    const next = waiting().find((c) => c > u.cat2) ?? waiting()[0];
    if (isNew && next !== undefined) ACT.go2(u, next);
  },
  // 3
  hold: (u, c, j) => {
    const now = S.win[c] ?? [];
    announce(c, now.includes(j) ? now.filter((x) => x !== j) : [...now, j].sort((a, b) => a - b));
    onNews();
  },
  open3: (u, c) => (u.open = u.open === c ? null : c),
  undo3: () => {
    const l = S.log[S.log.length - 1];
    announce(l.cat, l.was);
  },
});

const sendVerb = (c, list) => (list.length > 1 ? t(`Tie: ${names(c, list)}`, `Empate: ${names(c, list)}`) : names(c, list));
const adminHead = (title, side = "") => `<header class="d-head"><button data-act="play" aria-label="${t("Back to your Ballot", "Voltar para a sua Cartela")}">${ic("arrow_back")}</button><h1>${title}</h1>${side}</header>`;
const toggle = () => `<button class="d-switch" role="switch" aria-checked="${S.live}" data-act="live"><span>${t("Live updates", "Atualização ao vivo")}<small>${S.live ? t("Everyone sees a Winner in seconds", "Todos veem o vencedor em segundos") : t("Off: people tap Update to see new Winners", "Desligada: cada um toca em Atualizar")}</small></span><i></i></button>`;
const finishBtn = () => `<button class="d-finish" data-act="review">${ic("flag")}${S.finished ? t("Edition finished", "Edição encerrada") : t("Check and finish", "Conferir e encerrar")}</button>`;

// Everything that was entered, to check before the Edition is finished.
const review = (u) => {
  const gaps = CATS.map((_, i) => i).filter((i) => !S.win[i]);
  const ask = u.ask
    ? `<div class="c-scrim" data-k="scrim" data-act="unask"></div><section class="c-sheet d-ask" data-k="ask" role="alertdialog"><h2>${t("Finish the 2026 Edition?", "Encerrar a Edição de 2026?")}</h2><p>${t("The Leaderboards freeze and everyone gets their results card.", "As Classificações congelam e todos recebem o cartão de resultado.")}${gaps.length ? " " + t(`${gaps.length} without a Winner will score nothing for anyone.`, gaps.length === 1 ? "1 Categoria sem vencedor não vale ponto para ninguém." : `${gaps.length} Categorias sem vencedor não valem ponto para ninguém.`) : ""}</p><button class="d-go" data-act="finish">${t("Finish the Edition", "Encerrar a Edição")}</button><button class="d-quiet" data-act="unask">${t("Not yet", "Ainda não")}</button></section>`
    : "";
  return `<div class="scroll d-review" data-k="review"><header class="d-head"><button data-act="back" aria-label="${t("Back", "Voltar")}">${ic("arrow_back")}</button><h1>${S.finished ? t("Finished", "Encerrada") : t("Check the Winners", "Confira os vencedores")}</h1></header>
      <p class="c-note">${S.finished ? t("The Leaderboards are frozen and the results cards are out.", "As Classificações estão congeladas e os cartões de resultado já saíram.") : gaps.length ? t(`${gaps.length} still without a Winner.`, gaps.length === 1 ? "Falta 1 vencedor." : `Faltam ${gaps.length} vencedores.`) : t("All 24 are in. Compare them with the Academy's list.", "Os 24 estão aqui. Compare com a lista da Academia.")}</p>
      <ul>${[...gaps, ...CATS.map((_, i) => i).filter((i) => S.win[i])].map((c) => `<li data-k="r${c}" class="${S.win[c] ? "" : "gap"}">${S.win[c] ? art(c, S.win[c]) : `<span class="n-art none">${ic("question_mark")}</span>`}<span><small>${esc(catName(c))}</small><strong>${S.win[c] ? esc(names(c, S.win[c])) : t("No Winner", "Sem vencedor")}</strong></span></li>`).join("")}</ul></div>
    <footer class="d-foot">${S.finished ? `<button class="d-quiet" data-act="reopen">${t("Reopen to correct a Winner", "Reabrir para corrigir um vencedor")}</button>` : `<button class="d-go" data-act="ask">${t("Finish the Edition", "Encerrar a Edição")}</button>`}</footer>${ask}`;
};

const adminShell = (u, body) => {
  if (u.mode === "play") return V[S.player].render(u).replace('<nav class="c-nav"', `<button class="d-pill" data-k="pill" data-act="enter">${ic("trophy", true)}${S.finished ? t("Winners", "Vencedores") : t("Enter a Winner", "Lançar vencedor")}</button><nav class="c-nav"`);
  if (u.mode === "review") return review(u);
  return body();
};
const lines = (c) => `${esc(nom(c, 0) && catName(c))}`;

// ---- 1. The whole night on one screen ----
A[1] = {
  name: "Two taps, 8 seconds to undo",
  start: () => ({ mode: "enter", open: null, two: null, ask: false }),
  render(u) {
    return adminShell(u, () => {
      const cell = (c) => {
        const p = S.pend?.cat === c;
        const w = p ? S.pend.list : S.win[c];
        return `<li><button data-act="open:${c}" class="${p ? "going" : w ? "done" : ""}"><strong>${lines(c)}</strong>${w ? `<small>${p ? ic("schedule") : ic("check")}<span>${esc(names(c, w))}</span></small>` : ""}</button></li>`;
      };
      const l = S.log[S.log.length - 1];
      const bar = S.pend
        ? `<div class="d-bar going" data-k="p${S.pend.cat}-${S.pend.list}"><span><small>${esc(catName(S.pend.cat))}</small><strong>${esc(sendVerb(S.pend.cat, S.pend.list))}</strong></span><button data-act="drop">${ic("undo")}${t("Undo", "Desfazer")}</button><button class="now" data-act="sendNow">${t("Send now", "Enviar já")}</button><i class="bar"></i></div>`
        : l
          ? `<div class="d-bar" data-k="s"><span><small>${t("Sent", "Enviado")} ${clock(l.at)}, ${esc(catName(l.cat))}</small><strong>${l.list.length ? esc(sendVerb(l.cat, l.list)) : t("Winner removed", "Vencedor retirado")}</strong></span><button data-act="open:${l.cat}">${t("Change", "Alterar")}</button></div>`
          : `<div class="d-bar" data-k="s"><span><small>${t("Tap the Category being presented, then the Winner.", "Toque na Categoria que está no palco e depois no vencedor.")}</small></span></div>`;
      return `<div class="scroll d-one" data-k="one">${adminHead(t("Winners", "Vencedores"), `<b>${doneCats().length}/24</b>`)}<ul class="d-grid">${CATS.map((_, i) => cell(i)).join("")}</ul><div class="d-night">${toggle()}${finishBtn()}</div></div>${bar}${this.sheet(u)}`;
    });
  },
  sheet(u) {
    if (u.open === null) return "";
    const c = u.open;
    const on = u.two ?? S.win[c] ?? [];
    return `<div class="c-scrim" data-k="scrim" data-act="unopen"></div><section class="c-sheet d-pick" data-k="pick" role="dialog"><header><h2>${esc(catName(c))}</h2><button class="tie" data-act="two" aria-pressed="${!!u.two}">${t("It's a tie", "É empate")}</button><button class="x" data-act="unopen" aria-label="${t("Close", "Fechar")}">${ic("close")}</button></header>
      ${u.two ? `<p class="c-note">${u.two.length ? t("Now tap the other Winner.", "Agora toque no outro vencedor.") : t("Tap both Winners.", "Toque nos dois vencedores.")}</p>` : S.win[c] ? `<p class="c-note">${t("Tap the right Winner to replace this one.", "Toque no vencedor certo para trocar.")}</p>` : ""}
      <ul class="scroll">${CATS[c].items.map((n, j) => `<li><button data-act="pick1:${j}" aria-pressed="${on.includes(j)}"><img src="${n.img}" alt="" /><span><strong>${esc(n.name)}</strong><small>${esc(n.sub)}</small></span>${on.includes(j) ? ic("trophy", true) : ""}</button></li>`).join("")}</ul>
      ${S.win[c] ? `<button class="d-quiet" data-act="remove:${c}">${t("Remove the Winner", "Retirar o vencedor")}</button>` : ""}</section>`;
  },
};

// ---- 2. One Category at a time ----
A[2] = {
  name: "Pick, then confirm",
  start: () => ({ mode: "enter", cat2: ORDER.find((c) => !S.win[c]) ?? 0, sel: [], more: false, ask: false }),
  render(u) {
    return adminShell(u, () => {
      const c = u.cat2;
      const now = S.win[c] ?? [];
      const same = String(now) === String(u.sel);
      const l = S.log[S.log.length - 1];
      const order = [...CATS.map((_, i) => i).filter((i) => !S.win[i]), ...CATS.map((_, i) => i).filter((i) => S.win[i])];
      const word = !u.sel.length
        ? now.length ? t("Remove the Winner", "Retirar o vencedor") : t("Tap the Winner", "Toque no vencedor")
        : (now.length ? (same ? t("Sent", "Enviado") : t("Correct to", "Corrigir para")) : t("Announce", "Anunciar")) + (u.sel.length > 1 ? t(" a tie", " empate") : "");
      const off = !u.sel.length && !now.length ? "disabled" : same && now.length ? "disabled" : "";
      return `<div class="d-two" data-k="two">${adminHead(t("Winners", "Vencedores"), `<b>${doneCats().length}/24</b><button data-act="more" aria-label="${t("Live updates and finishing", "Ao vivo e encerramento")}">${ic("tune")}</button>`)}
        <div class="c-chips" data-k="chips">${order.map((i) => `<button data-k="c${i}" data-act="go2:${i}" aria-pressed="${i === c}" class="${S.win[i] ? "done" : ""}">${S.win[i] ? ic("check") : ""}${esc(catName(i))}</button>`).join("")}</div>
        <div class="scroll" data-k="n${c}"><h2 class="title">${esc(catName(c))}</h2><ul class="${CATS[c].items.length > 5 ? "many" : ""}">${CATS[c].items.map((n, j) => `<li><button data-act="sel:${j}" aria-pressed="${u.sel.includes(j)}"><img src="${n.img}" alt="" /><span><strong>${esc(n.name)}</strong><small>${esc(n.sub)}</small></span>${u.sel.includes(j) ? ic("trophy", true) : ""}</button></li>`).join("")}</ul></div></div>
        <footer class="d-foot">${l ? `<p><span>${t("Sent", "Enviado")} ${clock(l.at)}: ${esc(catName(l.cat))}, ${l.list.length ? esc(names(l.cat, l.list)) : t("removed", "retirado")}</span>${l.cat === c ? "" : `<button data-act="go2:${l.cat}">${t("Change", "Alterar")}</button>`}</p>` : `<p>${t("Tap two for a tie.", "Toque em dois se for empate.")}</p>`}<button class="d-go" data-act="send2" ${off}><small>${word}</small>${u.sel.length ? `<strong>${esc(names(c, u.sel))}</strong>` : ""}</button></footer>
        ${u.more ? `<div class="c-scrim" data-k="scrim" data-act="more"></div><section class="c-sheet d-more" data-k="more">${toggle()}${finishBtn()}</section>` : ""}`;
    });
  },
};

// ---- 3. Press and hold ----
A[3] = {
  name: "Hold the poster",
  start: () => ({ mode: "enter", open: null, ask: false }),
  render(u) {
    return adminShell(u, () => {
      const strip = (c) => `<ul class="strip ${CATS[c].items.length > 5 ? "many" : ""}">${CATS[c].items.map((n, j) => {
        const on = (S.win[c] ?? []).includes(j);
        return `<li><button data-hold="hold:${c}:${j}" aria-pressed="${on}" aria-label="${t("Hold to announce", "Segure para anunciar")} ${esc(n.name)}"><span class="im"><img src="${n.img}" alt="" draggable="false" />${on ? `<i>${ic("trophy", true)}</i>` : ""}<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" pathLength="1" /></svg></span><small>${esc(n.name)}</small></button></li>`;
      }).join("")}</ul>`;
      const l = S.log[S.log.length - 1];
      const fresh = l && S.win[l.cat] ? l.cat : null;
      const left = waiting();
      const done = feed().map((e) => e.cat).filter((c) => c !== fresh && S.win[c]);
      return `<div class="scroll d-three" data-k="three">${adminHead(t("Hold the Winner", "Segure o vencedor"), `<b>${doneCats().length}/24</b>`)}
        ${fresh !== null ? `<section class="fresh" data-k="h${fresh}" data-flip="h${fresh}"><header><h2>${esc(catName(fresh))}</h2><button data-act="undo3">${ic("undo")}${t("Undo", "Desfazer")}</button></header>${strip(fresh)}<p>${S.win[fresh].length > 1 ? t("Sent as a tie.", "Enviado como empate.") : t("Sent. If it was a tie, hold the other Winner too.", "Enviado. Se foi empate, segure também o outro vencedor.")}</p></section>` : ""}
        ${left.map((c) => `<section data-k="h${c}" data-flip="h${c}"><h2>${esc(catName(c))}</h2>${strip(c)}</section>`).join("")}
        ${done.length ? `<h2 class="n-h" data-k="dh">${t("Already sent", "Já enviados")}</h2>` : ""}${done.map((c) => `<section class="old" data-k="h${c}" data-flip="h${c}"><button data-act="open3:${c}" aria-expanded="${u.open === c}"><span><small>${esc(catName(c))}</small><strong>${esc(names(c, S.win[c]))}</strong></span>${ic(u.open === c ? "expand_less" : "edit")}</button>${u.open === c ? `<p>${t("Hold the wrong one to take it back, then the right one.", "Segure o errado para retirar e depois o certo.")}</p>${strip(c)}` : ""}</section>`).join("")}
        <div class="d-night" data-k="ctl">${toggle()}${finishBtn()}</div></div>`;
    });
  },
};
