import { CASES, ZONES, RULES } from "./cases.js";
import {
  createGame,
  currentCase,
  chooseAction,
  advanceCase,
  endingFor,
  maxScore,
  shareText,
} from "./game.js";

const $ = (selector) => document.querySelector(selector);
const pad = (value) => String(value).padStart(2, "0");
const LETTERS = ["A", "B", "C", "D"];
const STATUS_COPY = { ok: "呼吸匀称", watch: "值得留意", alert: "正在呼救" };
const STATUS_SHORT = { ok: "正常", watch: "留意", alert: "告急" };
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const compactQuery = window.matchMedia("(max-width: 680px)");

const dom = {
  ticketPaper: $("#ticketPaper"),
  signalGrid: $("#signalGrid"),
  campusMap: $("#campusMap"),
  scoreValue: $("#scoreValue"),
  scoreMax: $("#scoreMax"),
  heroProgress: $("#heroProgress"),
  heroPips: $("#heroPips"),
  manualBtn: $("#manualBtn"),
  manualDialog: $("#manualDialog"),
  manualClose: $("#manualClose"),
  manualCloseBottom: $("#manualCloseBottom"),
  reportDialog: $("#reportDialog"),
  toast: $("#toast"),
  liveRegion: $("#liveRegion"),
};

let game = createGame();
let toastTimer = 0;

const ZONE_ACCENTS = {
  library: "#ffd166",
  teaching: "#9c9bff",
  dorm: "#ffa078",
  core: "#c7f36b",
  canteen: "#f5a8d6",
  lab: "#62dfd2",
};
const MAP_WIDE = {
  width: 880,
  height: 332,
  roads: true,
  plaza: true,
  zones: {
    library: { x: 34, y: 34, w: 210, h: 114 },
    teaching: { x: 270, y: 30, w: 208, h: 114 },
    dorm: { x: 646, y: 34, w: 204, h: 114 },
    core: { x: 34, y: 192, w: 210, h: 108 },
    canteen: { x: 270, y: 192, w: 294, h: 108 },
    lab: { x: 646, y: 192, w: 204, h: 108 },
  },
};
const MAP_COMPACT = {
  width: 380,
  height: 376,
  roads: false,
  plaza: false,
  zones: {
    library: { x: 16, y: 16, w: 170, h: 106 },
    teaching: { x: 194, y: 16, w: 170, h: 106 },
    dorm: { x: 16, y: 134, w: 170, h: 106 },
    canteen: { x: 194, y: 134, w: 170, h: 106 },
    lab: { x: 16, y: 252, w: 170, h: 106 },
    core: { x: 194, y: 252, w: 170, h: 106 },
  },
};

function showToast(message, duration = 2500) {
  dom.toast.textContent = message;
  dom.toast.classList.add("is-visible");
  dom.liveRegion.textContent = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove("is-visible"), duration);
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function sparkline(trend) {
  const width = 184;
  const height = 43;
  const padX = 3;
  const padY = 6;
  let min = Math.min(...trend);
  let max = Math.max(...trend);
  if (max - min < 1e-9) {
    max += 1;
    min -= 1;
  }
  const points = trend.map((value, index) => {
    const x = padX + (index / (trend.length - 1)) * (width - padX * 2);
    const y = height - padY - ((value - min) / (max - min)) * (height - padY * 2);
    return [x, y];
  });
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${width - padX} ${height} L ${padX} ${height} Z`;
  const last = points.at(-1);
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true">
    <path class="spark-area" d="${area}"/>
    <path class="spark-line" d="${line}"/>
    <circle class="spark-dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6"/>
  </svg>`;
}

function renderHero() {
  dom.scoreValue.textContent = String(game.score).padStart(3, "0");
  dom.scoreMax.textContent = String(maxScore());
  dom.heroProgress.textContent = `${pad(game.solved.length)} / ${pad(game.totalCases)}`;
  dom.heroPips.innerHTML = Array.from({ length: game.totalCases }, (_, index) => {
    const isSolved = index < game.solved.length;
    const isCurrent = index === game.caseIndex && !isSolved;
    return `<i class="${isSolved ? "is-solved" : isCurrent ? "is-current" : ""}"></i>`;
  }).join("");
}

function renderSignals(ticket) {
  dom.signalGrid.innerHTML = ticket.signals
    .map(
      (signal) => `
      <article class="signal-card" data-status="${signal.status}">
        <div class="signal-top"><span class="signal-label">${signal.label}</span><span class="signal-state"><i aria-hidden="true"></i>${STATUS_SHORT[signal.status]}</span></div>
        <div class="signal-value"><strong>${signal.value}</strong><span>${signal.unit}</span></div>
        <div class="signal-bottom">
          <span class="signal-delta">${signal.delta}</span>
          <span class="sparkline">${sparkline(signal.trend)}</span>
        </div>
      </article>`,
    )
    .join("");
}

function iconFor(id) {
  const icons = {
    library: `<path d="M3 8h14c4 0 6 2 6 6v24H9c-3 0-6-2-6-6V8Z"/><path d="M23 14c0-4 2-6 6-6h12v30H29c-3 0-6 2-6 6V14Z"/><path d="M8 15h8M8 21h8M29 15h6M29 21h6"/>`,
    teaching: `<rect x="2" y="5" width="40" height="26" rx="4"/><path d="M11 14h13M11 20h21M22 31v8M12 41h20"/>`,
    dorm: `<path d="M31 4a18 18 0 1 0 11 30A19 19 0 0 1 31 4Z" fill="currentColor" fill-opacity=".17"/><path d="M5 14h9l-9 9h9M19 7h6l-6 7h6"/>`,
    lab: `<path d="M16 5h12M19 5v14L7 35c-2 4 1 8 5 8h20c4 0 7-4 5-8L25 19V5"/><path d="M14 30h16"/><circle cx="20" cy="36" r="1.4" fill="currentColor"/><circle cx="28" cy="33" r="1" fill="currentColor"/>`,
    canteen: `<path d="M4 22h38c0 11-8 18-19 18S4 33 4 22Z"/><path d="M15 7c-3 5 3 7 0 12M27 5c-3 5 3 7 0 12"/><path d="M17 41h12"/>`,
    core: `<rect x="10" y="2" width="28" height="40" rx="4"/><rect x="16" y="8" width="16" height="7" rx="2"/><rect x="16" y="19" width="16" height="7" rx="2"/><rect x="16" y="30" width="16" height="7" rx="2"/><circle cx="33" cy="11.5" r="1.1" fill="currentColor"/><circle cx="33" cy="22.5" r="1.1" fill="currentColor"/><circle cx="33" cy="33.5" r="1.1" fill="currentColor"/>`,
  };
  return icons[id];
}

function renderMap(ticket) {
  const compact = compactQuery.matches;
  const layout = compact ? MAP_COMPACT : MAP_WIDE;
  dom.campusMap.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
  dom.campusMap.classList.toggle("is-compact", compact);
  const points = Object.fromEntries(
    ZONES.map((zone) => {
      const config = layout.zones[zone.id];
      return [zone.id, `${config.x + config.w / 2},${config.y + config.h / 2}`];
    }),
  );
  const links = [
    `${points.core} ${points.library}`,
    `${points.core} ${points.teaching}`,
    `${points.core} ${points.dorm}`,
    `${points.core} ${points.canteen}`,
    `${points.core} ${points.lab}`,
  ]
    .map((pair) => {
      const [a, b] = pair.split(" ");
      return `<line x1="${a.split(",")[0]}" y1="${a.split(",")[1]}" x2="${b.split(",")[0]}" y2="${b.split(",")[1]}"/>`;
    })
    .join("");
  const buildings = ZONES.map((zone) => {
    const config = layout.zones[zone.id];
    const state = ticket.zones[zone.id];
    const iconX = config.w - (compact ? 57 : 64);
    const iconY = compact ? 25 : 34;
    const labelY = config.h - (compact ? 29 : 32);
    return `
      <g class="zone-node zone-node--${state.status}" data-zone="${zone.id}" style="--zone-color:${ZONE_ACCENTS[zone.id]}" transform="translate(${config.x} ${config.y})">
        <rect class="zone-halo" x="-5" y="-5" width="${config.w + 10}" height="${config.h + 10}" rx="24"/>
        <rect class="zone-box" width="${config.w}" height="${config.h}" rx="19"/>
        <text class="zone-code" x="${compact ? 13 : 18}" y="${compact ? 22 : 25}">${zone.code} · ${STATUS_SHORT[state.status]}</text>
        <circle class="zone-beacon" cx="${config.w - (compact ? 17 : 23)}" cy="${compact ? 18 : 23}" r="${compact ? 4 : 5}"/>
        <g class="zone-icon" transform="translate(${iconX} ${iconY})" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${iconFor(zone.id)}</g>
        <text class="zone-name" x="${compact ? 13 : 18}" y="${labelY}">${zone.name}</text>
        <text class="zone-reading" x="${compact ? 13 : 18}" y="${config.h - 11}">${state.reading}</text>
      </g>`;
  }).join("");

  const aria = `校园网络当前状态图：${ZONES.map((zone) => {
    const state = ticket.zones[zone.id];
    return `${zone.name}${STATUS_COPY[state.status]}，读数${state.reading}`;
  }).join("；")}。`;
  dom.campusMap.setAttribute("aria-label", aria);
  dom.campusMap.innerHTML = `
    <defs>
      <pattern id="map-dots" width="22" height="22" patternUnits="userSpaceOnUse">
        <circle cx="1.2" cy="1.2" r="1.05" fill="#a5a2e7" opacity=".25"/>
      </pattern>
      <radialGradient id="map-glow" cx=".5" cy=".45" r=".6">
        <stop offset="0" stop-color="#34306d" stop-opacity=".55"/>
        <stop offset="1" stop-color="#0d0c21" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${layout.width}" height="${layout.height}" rx="24" fill="#0d0c21"/>
    <rect width="${layout.width}" height="${layout.height}" rx="24" fill="url(#map-glow)"/>
    <rect x="1" y="1" width="${layout.width - 2}" height="${layout.height - 2}" rx="23" fill="url(#map-dots)" opacity=".85"/>
    ${layout.roads ? `<g class="map-roads" aria-hidden="true">
      <path d="M257-10V342"/>
      <path d="M606 150V342"/>
      <path d="M-10 169H890"/>
      <path class="map-road-dash" d="M257-10V342M606 150V342M-10 169H890"/>
    </g>` : ""}
    <g class="map-links" aria-hidden="true">${links}</g>
    ${layout.plaza ? `<g class="map-plaza" aria-hidden="true">
      <circle cx="555" cy="88" r="23" fill="none" stroke="#5a5795" stroke-width="1.3" stroke-dasharray="2 6"/>
      <circle cx="555" cy="88" r="11" fill="#1b1a3b" stroke="#4a487d" stroke-width="1.3"/>
      <path d="M555 66v-8M555 110v8M533 88h-8M577 88h8" stroke="#4a487d" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="592" cy="55" r="7" fill="#1b2e34" stroke="#3c6c68" stroke-width="1.2"/>
      <circle cx="592" cy="51" r="8" fill="#1f3337"/>
      <circle cx="606" cy="245" r="8" fill="#1f3337"/>
      <circle cx="606" cy="250" r="6" fill="#1b2e34" stroke="#3c6c68" stroke-width="1.2"/>
    </g>` : ""}
    ${buildings}
  `;
}

function renderActions(ticket) {
  const wrong = new Set(game.wrongChoices);
  const buttons = ticket.actions
    .map((action, index) => {
      const isWrong = wrong.has(action.id);
      return `
        <button class="action-option${isWrong ? " is-wrong" : ""}" type="button" data-choice="${action.id}" ${isWrong ? 'disabled aria-disabled="true"' : ""}>
          <span class="action-letter" aria-hidden="true">${LETTERS[index]}</span>
          <span class="action-copy"><strong>${action.text}</strong><small>${action.detail}</small></span>
          <span class="action-tail" aria-hidden="true">${isWrong ? "×" : "→"}</span>
        </button>`;
    })
    .join("");
  const feedback =
    game.lastOutcome?.kind === "wrong"
      ? `<div class="feedback-box" role="alert"><span class="feedback-mark" aria-hidden="true">!</span><div><strong>思路偏了，再听一会儿。<em>−${RULES.wrongPenalty} 守护值</em></strong><p>${game.lastOutcome.feedback}</p></div></div>`
      : "";
  return `
    <div class="response-heading"><h3>怎么处置？</h3><span>选一个最像合格夜巡网管会做的事</span></div>
    <div class="action-list">${buttons}</div>
    ${feedback}`;
}

function renderVerdict(ticket) {
  const outcome = game.lastOutcome;
  const earned = outcome?.earned ?? 0;
  const penalties = outcome?.penalty ?? 0;
  const finished = game.phase === "finished";
  return `
    <div class="verdict-box">
      <div class="verdict-stamp" aria-hidden="true">已<br>结<br>案</div>
      <p class="verdict-kicker">CASE CLOSED · ${ticket.ticket}</p>
      <h3>${ticket.verdict.title}</h3>
      <p class="verdict-body">${ticket.verdict.body}</p>
      <div class="verdict-lesson"><span>今夜多会的一件事</span><p>${ticket.verdict.lesson}</p></div>
      <div class="verdict-score"><span>本单守护值</span><strong>+${earned}</strong>${penalties > 0 ? `<small>误判扣了 ${penalties}</small>` : "<small>一次命中</small>"}</div>
      <button class="next-button" id="nextCaseBtn" type="button"><span>${finished ? "再看一眼整夜回执" : game.caseIndex >= game.totalCases - 1 ? "收下整夜回执" : "接下一张工单"}</span><span aria-hidden="true">→</span></button>
    </div>`;
}

function renderTicket() {
  const ticket = currentCase(game);
  const resolved = game.phase === "resolved" || game.phase === "finished";
  dom.ticketPaper.className = `ticket-paper ticket-paper--${ticket.severity.toLowerCase()}`;
  dom.ticketPaper.innerHTML = `
    <div class="ticket-head"><span class="eyebrow">NIGHT TICKET · 深夜工单</span><span class="ticket-count">${pad(game.caseIndex + 1)} / ${pad(game.totalCases)}</span></div>
    <div class="ticket-meta">
      <span class="severity-badge">${ticket.severity} · ${ticket.severityLabel}</span>
      <span class="ticket-zone">${ticket.zone}</span>
      <span class="ticket-clock">${ticket.time}</span>
    </div>
    <h2>${ticket.headline}</h2>
    <p class="ticket-story">${ticket.story}</p>
    <div class="clue-block">
      <div class="clue-heading"><span>值班员听见的</span><small>OBSERVATIONS</small></div>
      <ul class="clue-list">${ticket.clues.map((clue) => `<li>${clue}</li>`).join("")}</ul>
    </div>
    <div class="ticket-response">${resolved ? renderVerdict(ticket) : renderActions(ticket)}</div>
    <div class="ticket-foot"><span>#${ticket.ticket} · ${ticket.timeNote}</span><span>${resolved ? "已归档" : "值班员：你"}</span></div>`;
  dom.ticketPaper.classList.toggle("is-resolved", resolved);
  dom.ticketPaper.setAttribute("aria-label", `夜班工单 ${pad(game.caseIndex + 1)}：${ticket.headline}${resolved ? "（已结案）" : ""}`);
}

function renderAll() {
  const ticket = currentCase(game);
  renderHero();
  renderTicket();
  renderSignals(ticket);
  renderMap(ticket);
  document.body.dataset.phase = game.phase;
}

function handleChoice(actionId) {
  if (game.phase !== "investigating") return;
  const ticket = currentCase(game);
  const before = game;
  const { state, event } = chooseAction(game, actionId);
  if (event.type !== "wrong" && event.type !== "correct") return;
  game = state;
  renderAll();
  if (event.type === "wrong") {
    dom.ticketPaper.classList.remove("is-shaking");
    void dom.ticketPaper.offsetWidth;
    dom.ticketPaper.classList.add("is-shaking");
    dom.liveRegion.textContent = `这条思路没走通：${event.feedback} 本单已经扣 ${RULES.wrongPenalty} 守护值。`;
    window.setTimeout(() => {
      const box = dom.ticketPaper.querySelector(".feedback-box");
      if (box && !reduceMotion.matches) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 50);
  } else {
    dom.liveRegion.textContent = `工单 ${ticket.ticket} 已结案。${ticket.verdict.title} 本单获得 ${event.earned} 守护值，当前共 ${game.score} 分。`;
    window.setTimeout(() => {
      const next = dom.ticketPaper.querySelector("#nextCaseBtn");
      if (next) next.focus({ preventScroll: true });
    }, 40);
  }
  void before;
}

function openReport() {
  const ending = endingFor(game.score);
  const rows = game.solved
    .map(
      (entry, index) => `
        <li>
          <span class="report-no">${pad(index + 1)}</span>
          <div><strong>${entry.headline}</strong><small>${entry.time} · ${entry.ticket} · ${entry.penalties === 0 ? "干净利落，一次命中" : `误判 ${entry.penalties} 次`}</small></div>
          <b>+${entry.points}</b>
        </li>`,
    )
    .join("");
  dom.reportDialog.innerHTML = `
    <div class="report-paper">
      <button class="dialog-close report-close" type="button" data-report-action="close" aria-label="关闭夜班回执">×</button>
      <div class="report-top"><span>SHIFT REPORT · 06:00</span><span>夜巡 NOC · 天亮了</span></div>
      <p class="report-kicker">今夜的值班鉴定是——</p>
      <h2 id="reportTitle">${ending.title}</h2>
      <p class="report-line">${ending.line}</p>
      <div class="report-score"><strong>${game.score}</strong><span>守护值<br><small>/ ${maxScore()} 满分</small></span></div>
      <ol class="report-list">${rows}</ol>
      <div class="report-actions">
        <button class="report-primary" type="button" data-report-action="again" autofocus>再值一夜 <span aria-hidden="true">→</span></button>
        <button class="report-quiet" type="button" data-report-action="copy">复制回执</button>
      </div>
      <p class="report-foot">“天亮了，校园里没人知道昨晚发生了什么。这就是夜巡 NOC。”</p>
    </div>`;
  if (typeof dom.reportDialog.showModal === "function") dom.reportDialog.showModal();
}

function handleNext() {
  if (game.phase === "resolved") {
    game = advanceCase(game);
    renderAll();
    if (game.phase === "finished") {
      openReport();
    } else {
      const ticket = currentCase(game);
      dom.liveRegion.textContent = `下一张工单：${ticket.headline}`;
      if (window.matchMedia("(max-width: 980px)").matches) {
        dom.ticketPaper.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      }
    }
  } else if (game.phase === "finished") {
    openReport();
  }
}

async function handleReportAction(action, button) {
  if (action === "close") {
    dom.reportDialog.close();
  } else if (action === "again") {
    game = createGame();
    dom.reportDialog.close();
    renderAll();
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    showToast("新的一夜开始了。值班室的屏幕重新亮起。");
  } else if (action === "copy") {
    const ending = endingFor(game.score);
    const ok = await copyText(shareText(game, ending));
    if (ok) {
      showToast("夜班回执已复制，去给朋友看看你的心跳。");
      if (button) {
        const original = button.textContent;
        button.textContent = "已复制 ✓";
        window.setTimeout(() => {
          if (button.isConnected) button.textContent = original;
        }, 1700);
      }
    } else {
      showToast("复制没有成功，可以直接截图保存这张回执。");
    }
  }
}

function bindEvents() {
  dom.ticketPaper.addEventListener("click", (event) => {
    const choice = event.target.closest("button[data-choice]");
    if (choice && !choice.disabled) {
      handleChoice(choice.dataset.choice);
      return;
    }
    if (event.target.closest("#nextCaseBtn")) handleNext();
  });
  dom.manualBtn.addEventListener("click", () => dom.manualDialog.showModal());
  dom.manualClose.addEventListener("click", () => dom.manualDialog.close());
  dom.manualCloseBottom.addEventListener("click", () => dom.manualDialog.close());
  dom.manualDialog.addEventListener("click", (event) => {
    if (event.target === dom.manualDialog) dom.manualDialog.close();
  });
  dom.reportDialog.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-report-action]");
    if (actionButton) handleReportAction(actionButton.dataset.reportAction, actionButton);
    else if (event.target === dom.reportDialog) dom.reportDialog.close();
  });
  compactQuery.addEventListener("change", () => {
    if (game) renderMap(currentCase(game));
  });
}

bindEvents();
renderAll();
