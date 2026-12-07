const KEY = "podpierdalnik-v1";

const ACTIONS = [
  { id: "accident", points: 1, title: "Przypadkowe", text: "Przypadkowe nieumyślne podpierdolenie." },
  { id: "almost", points: 5, title: "Niby nieumyślne", text: "Niby nieumyślne podpierdolenie." },
  { id: "private", points: 10, title: "W cztery oczy", text: "Zwykła podpierdolka w cztery oczy z przełożonym bez świadków." },
  { id: "self", points: 20, title: "Donos na siebie", text: "Anonimowy donos na samego siebie, mimo, iż nie jest się winnym, byle zaistnieć." },
  { id: "witnesses", points: 30, title: "Przy świadkach", text: "Podpierdolenie w obecności świadków." },
  { id: "selfPrivate", points: 40, title: "Samopodpierdolka cicho", text: "Samopodpierdolka w cztery oczy z przełożonym." },
  { id: "selfPublic", points: 50, title: "Samopodpierdolka przy świadkach", text: "Samopodpierdolka przy świadkach." },
  { id: "accusedPrivate", points: 60, title: "Do szefa, przy delikwencie", text: "Podpierdolenie do przełożonego w obecności podpierdalanego bez innych świadków." },
  { id: "accusedPublic", points: 70, title: "Przy delikwencie i świadkach", text: "Podpierdolenie w obecności podpierdalanego przy większej ilości świadków." },
  { id: "innocent", points: 80, title: "Niewinny, a jednak", text: "Podpierdolenie w obecności podpierdalanego, pomimo, iż ten nie jest winny." },
  { id: "youDidIt", points: 90, title: "A to byłeś ty", text: "Podpierdolenie w obecności podpierdalanego, pomimo, iż ten nie jest winny, a czynu tego dokonał sam podpierdalający." },
  {
    id: "masterpiece",
    points: 100,
    title: "Arcydzieło",
    text: "Podpierdalanie w obecności podpierdalanego, pomimo, iż ten nie jest niewinny, a czynu tego dokonał sam podpierdalający na spółkę z przełożonym, do którego się podpierdala, i wmówienie podpierdalanemu jego winy.",
  },
];

const BONUSES = [
  { id: "friend", points: 10, stars: "*", title: "Najlepszy kumpel", text: "Podpierdolenie najlepszego kumpla." },
  { id: "before", points: 20, stars: "**", title: "Zanim się stało", text: "Podpierdolenie, zanim czyn zostanie dokonany." },
  { id: "vodka", points: 25, stars: "***", title: "Wczoraj jego wódka", text: "Dzień wcześniej piło się z podpierdalanym jego wódkę, w jego domu." },
];

const RANKS = [
  { min: 0, title: "Biała owca", blurb: "Karta czysta. Aż podejrzanie." },
  { min: 1, title: "Przypadkowy świadek", blurb: "Da się jeszcze zrzucić na nieuwagę." },
  { min: 25, title: "Amator czterech oczu", blurb: "Szef już kiwa głową w twoją stronę." },
  { min: 70, title: "Etyczny sygnalista", blurb: "Cudzystów wykonuje tu całą pracę." },
  { min: 140, title: "Oko open space'u", blurb: "Słyszysz ekspres z drugiego końca piętra." },
  { min: 250, title: "Zaufane źródło", blurb: "Zapraszają cię na statusy, na które nie musisz przychodzić." },
  { min: 400, title: "Mistrz wmówionej winy", blurb: "Nawet ekspres przyznaje się pierwszy." },
  { min: 600, title: "Legenda korytarza", blurb: "Ludzie cichną, kiedy skrzypi twoje krzesło." },
];

const state = {
  name: "",
  createdAt: Date.now(),
  entries: [],
  colleagues: [],
  selected: null,
  bonuses: { friend: false, before: false, vodka: false },
  confirmReset: false,
};

const sheet = document.getElementById("sheet");
const cover = document.getElementById("cover");
const nameInput = document.getElementById("name");
const cardMeta = document.getElementById("cardMeta");
const totalEl = document.getElementById("total");
const stampEl = document.getElementById("stamp");
const blurbEl = document.getElementById("blurb");
const meter = document.getElementById("meter");
const meterBar = document.getElementById("meterBar");
const meterText = document.getElementById("meterText");
const weekStat = document.getElementById("weekStat");
const countStat = document.getElementById("countStat");
const recordStat = document.getElementById("recordStat");
const actionsEl = document.getElementById("actions");
const detailEl = document.getElementById("detail");
const noteInput = document.getElementById("note");
const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
const commitBtn = document.getElementById("commit");
const logForm = document.getElementById("logForm");
const rulesEl = document.getElementById("rules");
const historyEl = document.getElementById("history");
const emptyHistory = document.getElementById("emptyHistory");
const clearBtn = document.getElementById("clear");
const sharePreview = document.getElementById("sharePreview");
const copyBtn = document.getElementById("copy");
const officeForm = document.getElementById("officeForm");
const colleagueCode = document.getElementById("colleagueCode");
const boardEl = document.getElementById("board");
const soloEl = document.getElementById("solo");
const panicBtn = document.getElementById("panic");
const resumeBtn = document.getElementById("resume");
const coverDate = document.getElementById("coverDate");

let statusTimer = 0;
let resetTimer = 0;

function uid() {
  if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function fmt(n) {
  return n.toLocaleString("pl-PL");
}

function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function displayName() {
  const name = state.name.replace(/\s+/g, " ").trim();
  return name || "Anonim";
}

function sameName(a, b) {
  return a.toLocaleLowerCase("pl") === b.toLocaleLowerCase("pl");
}

function total() {
  return state.entries.reduce((sum, entry) => sum + entry.points, 0);
}

function startOfWeek(now) {
  const date = new Date(now);
  const day = (date.getDay() + 6) % 7;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day);
  return date.getTime();
}

function weekPoints() {
  const start = startOfWeek(Date.now());
  return state.entries.reduce((sum, entry) => (entry.at >= start ? sum + entry.points : sum), 0);
}

function record() {
  return state.entries.reduce((max, entry) => Math.max(max, entry.points), 0);
}

function quoted() {
  const action = ACTIONS.find((item) => item.id === state.selected);
  if (!action) return 0;
  return BONUSES.reduce((sum, bonus) => sum + (state.bonuses[bonus.id] ? bonus.points : 0), action.points);
}

function rankState(points) {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (points >= rank.min) current = rank;
  }
  const next = RANKS.find((rank) => rank.min > points) || null;
  let progress = 1;
  if (next) {
    const span = next.min - current.min;
    progress = span === 0 ? 1 : (points - current.min) / span;
  }
  return { current, next, progress };
}

function makeCode() {
  return `PD1|${displayName()}|${total()}|${state.entries.length}`;
}

function parseCode(raw) {
  const match = String(raw).match(/PD1\|([^|\n]{1,40})\|(\d{1,7})\|(\d{1,6})/);
  if (!match) return null;
  const name = match[1].replace(/\s+/g, " ").trim();
  if (!name) return null;
  return {
    name: name.slice(0, 40),
    points: Number(match[2]),
    entries: Number(match[3]),
  };
}

function dayKey(ts) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(ts) {
  const date = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Dziś";
  if (date.toDateString() === yesterday.toDateString()) return "Wczoraj";
  return date.toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
}

function clock(ts) {
  return new Date(ts).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
}

function cardNumber() {
  return String((state.createdAt % 90000) + 10000);
}

function createdLabel() {
  return new Date(state.createdAt).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function status(text) {
  statusEl.textContent = text;
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => {
    statusEl.textContent = "";
  }, 4200);
}

function sanitizeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const action = ACTIONS.find((item) => item.id === entry.actionId);
  if (!action) return null;
  const seen = new Set();
  const bonuses = [];
  const rawBonuses = Array.isArray(entry.bonuses) ? entry.bonuses : [];
  for (const id of rawBonuses) {
    if (seen.has(id) || !BONUSES.some((bonus) => bonus.id === id)) continue;
    seen.add(id);
    bonuses.push(id);
  }
  const points = bonuses.reduce((sum, id) => sum + BONUSES.find((bonus) => bonus.id === id).points, action.points);
  return {
    id: typeof entry.id === "string" && entry.id ? entry.id : uid(),
    actionId: action.id,
    bonuses,
    points,
    note: String(entry.note || "").replace(/\s+/g, " ").trim().slice(0, 80),
    at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : Date.now(),
  };
}

function sanitizeColleague(colleague) {
  if (!colleague || typeof colleague !== "object") return null;
  const name = String(colleague.name || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const points = Number(colleague.points);
  const entries = Number(colleague.entries);
  if (!name || !Number.isFinite(points) || points < 0 || points > 1000000) return null;
  return {
    name,
    points: Math.round(points),
    entries: Number.isFinite(entries) && entries >= 0 ? Math.min(Math.round(entries), 100000) : 0,
    at: Number.isFinite(Number(colleague.at)) ? Number(colleague.at) : Date.now(),
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return;
    if (typeof data.name === "string") state.name = data.name.replace(/\|/g, "").slice(0, 40);
    if (Number.isFinite(data.createdAt)) state.createdAt = data.createdAt;
    if (Array.isArray(data.entries)) {
      state.entries = data.entries.map(sanitizeEntry).filter(Boolean).slice(-500);
    }
    if (Array.isArray(data.colleagues)) {
      state.colleagues = data.colleagues.map(sanitizeColleague).filter(Boolean).slice(0, 30);
    }
  } catch {
    // świeża karta
  }
}

function persist() {
  const payload = {
    version: 1,
    name: state.name,
    createdAt: state.createdAt,
    entries: state.entries,
    colleagues: state.colleagues,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    status("Nie udało się zapisać karty w tej przeglądarce.");
  }
}

function pop() {
  totalEl.classList.remove("pop");
  void totalEl.offsetWidth;
  totalEl.classList.add("pop");
  stampEl.classList.remove("inked");
  void stampEl.offsetWidth;
  stampEl.classList.add("inked");
}

function renderSelection() {
  const buttons = [...actionsEl.querySelectorAll("[data-action]")];
  buttons.forEach((button, index) => {
    const on = button.dataset.action === state.selected;
    button.classList.toggle("is-selected", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
    const tabbable = state.selected ? on : index === 0;
    button.tabIndex = tabbable ? 0 : -1;
  });

  for (const button of document.querySelectorAll("[data-bonus]")) {
    const on = Boolean(state.bonuses[button.dataset.bonus]);
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }

  detailEl.replaceChildren();
  const points = quoted();
  if (!state.selected) {
    detailEl.textContent = "Wybierz wyczyn z listy. Bonusy dokładają się do niego i można je łączyć.";
    previewEl.textContent = "—";
    commitBtn.disabled = true;
    commitBtn.textContent = "Zalicz na kartę";
    return;
  }

  const action = ACTIONS.find((item) => item.id === state.selected);
  const text = document.createElement("p");
  text.className = "detail-text";
  text.textContent = `${action.points} pkt — ${action.text}`;
  const math = document.createElement("p");
  math.className = "detail-math";
  const parts = [String(action.points)];
  for (const bonus of BONUSES) {
    if (state.bonuses[bonus.id]) parts.push(String(bonus.points));
  }
  math.textContent = parts.length > 1 ? `${parts.join(" + ")} = ${fmt(points)} pkt` : `${fmt(points)} pkt`;
  detailEl.append(text, math);
  previewEl.textContent = `${fmt(points)} pkt`;
  commitBtn.disabled = false;
  commitBtn.textContent = `Zalicz ${fmt(points)} pkt`;
}

function renderHero() {
  const points = total();
  const rank = rankState(points);
  totalEl.textContent = fmt(points);
  stampEl.textContent = rank.current.title;
  blurbEl.textContent = rank.current.blurb;
  const percent = Math.round(rank.progress * 100);
  meter.setAttribute("aria-valuenow", String(percent));
  meterBar.style.width = `${percent}%`;
  meterText.textContent = rank.next
    ? `Brakuje ${fmt(rank.next.min - points)} pkt do rangi „${rank.next.title}”.`
    : "Wyżej tej karty już nie ma.";
  meter.setAttribute("aria-valuetext", meterText.textContent);
  weekStat.textContent = fmt(weekPoints());
  const count = state.entries.length;
  countStat.textContent = `${fmt(count)} ${plural(count, "wpis", "wpisy", "wpisów")}`;
  recordStat.textContent = count ? `${fmt(record())} pkt` : "—";
  cardMeta.textContent = `Karta nr ${cardNumber()} · od ${createdLabel()}`;
  if (!sheet.hidden) document.title = `${fmt(points)} pkt · Podpierdalnik`;
}

function renderHistory() {
  historyEl.replaceChildren();
  emptyHistory.hidden = state.entries.length > 0;
  const list = [...state.entries].reverse();
  let lastDay = "";
  for (const entry of list) {
    const key = dayKey(entry.at);
    if (key !== lastDay) {
      lastDay = key;
      const heading = document.createElement("p");
      heading.className = "log-day";
      heading.textContent = dayLabel(entry.at);
      historyEl.append(heading);
    }
    const action = ACTIONS.find((item) => item.id === entry.actionId);
    if (!action) continue;
    const item = document.createElement("article");
    item.className = "log-item";
    const main = document.createElement("div");
    const title = document.createElement("p");
    title.className = "log-title";
    title.textContent = action.title;
    const meta = document.createElement("p");
    meta.className = "log-meta";
    const bits = [clock(entry.at)];
    if (entry.bonuses.length) {
      bits.push(entry.bonuses.map((id) => {
        const bonus = BONUSES.find((item) => item.id === id);
        return bonus ? `${bonus.title} +${bonus.points}` : "";
      }).filter(Boolean).join(", "));
    }
    if (entry.note) bits.push(entry.note);
    meta.textContent = bits.join(" · ");
    main.append(title, meta);
    const side = document.createElement("div");
    side.className = "log-side";
    const pts = document.createElement("p");
    pts.className = "log-pts";
    pts.textContent = `+${fmt(entry.points)}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "textbtn";
    remove.dataset.remove = entry.id;
    remove.textContent = "usuń";
    side.append(pts, remove);
    item.append(main, side);
    historyEl.append(item);
  }
}

function renderBoard() {
  const rows = [
    {
      name: displayName(),
      points: total(),
      entries: state.entries.length,
      self: true,
    },
    ...state.colleagues.map((colleague) => ({ ...colleague, self: false })),
  ];
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "pl"));
  let place = 1;
  for (let i = 0; i < rows.length; i += 1) {
    if (i > 0 && rows[i].points < rows[i - 1].points) place = i + 1;
    rows[i].place = place;
  }

  boardEl.replaceChildren();
  for (const row of rows) {
    const person = document.createElement("div");
    person.className = "person";
    if (row.self) person.classList.add("is-self");
    if (row.place === 1 && rows.length > 1) person.classList.add("is-lead");

    const placeEl = document.createElement("span");
    placeEl.className = "place";
    placeEl.textContent = String(row.place);

    const body = document.createElement("div");
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = row.name;
    body.append(who);
    if (row.self) {
      const badge = document.createElement("span");
      badge.className = "you";
      badge.textContent = "ty";
      body.append(badge);
    }
    const meta = document.createElement("span");
    meta.className = "person-meta";
    const entryWord = plural(row.entries, "wpis", "wpisy", "wpisów");
    meta.textContent = row.self
      ? `${fmt(row.entries)} ${entryWord}`
      : `${fmt(row.entries)} ${entryWord} · kod z ${dayLabel(row.at).toLocaleLowerCase("pl")}, ${clock(row.at)}`;
    body.append(meta);
    if (!row.self) {
      const drop = document.createElement("button");
      drop.type = "button";
      drop.className = "textbtn";
      drop.dataset.drop = row.name;
      drop.textContent = "usuń";
      body.append(document.createTextNode(" "));
      body.append(drop);
    }

    const points = document.createElement("span");
    points.className = "person-points";
    points.textContent = fmt(row.points);

    person.append(placeEl, body, points);
    boardEl.append(person);
  }

  soloEl.hidden = state.colleagues.length > 0;
  soloEl.textContent = "Biuro to na razie jednoosobowa działalność.";
}

function renderShare() {
  const count = state.entries.length;
  sharePreview.textContent = `${displayName()} ma ${fmt(total())} pkt w Podpierdalniku (${fmt(count)} ${plural(count, "wpis", "wpisy", "wpisów")}). Kod: ${makeCode()}`;
}

function renderClear() {
  clearBtn.disabled = state.entries.length === 0;
  clearBtn.textContent = state.confirmReset ? "Na pewno wyczyścić?" : "Wyczyść kartę";
}

function render() {
  renderHero();
  renderSelection();
  renderHistory();
  renderBoard();
  renderShare();
  renderClear();
}

function commit() {
  if (!state.selected) {
    status("Najpierw wybierz wyczyn.");
    return;
  }
  if (state.entries.length >= 500) {
    status("Karta ma już 500 wpisów. Usuń coś albo wyczyść.");
    return;
  }
  const before = total();
  const bonuses = BONUSES.filter((bonus) => state.bonuses[bonus.id]).map((bonus) => bonus.id);
  const points = quoted();
  state.entries.push({
    id: uid(),
    actionId: state.selected,
    bonuses,
    points,
    note: noteInput.value.replace(/\s+/g, " ").trim().slice(0, 80),
    at: Date.now(),
  });
  noteInput.value = "";
  for (const bonus of BONUSES) state.bonuses[bonus.id] = false;
  state.confirmReset = false;
  persist();
  render();
  pop();
  const top = RANKS[RANKS.length - 1].min;
  if (before < top && total() >= top) {
    status("Legenda korytarza. Krzesła wokół ciebie właśnie ucichły.");
  } else {
    status(`Dopisane: ${fmt(points)} pkt.`);
  }
}

function addColleague(raw) {
  const parsed = parseCode(raw);
  if (!parsed) {
    status("Nie widzę kodu. Szukam fragmentu PD1|Imię|120|4.");
    colleagueCode.focus();
    return;
  }
  if (sameName(parsed.name, displayName())) {
    status("To twoje imię. Wklej kod kogoś z biura.");
    colleagueCode.focus();
    return;
  }
  const existing = state.colleagues.find((colleague) => sameName(colleague.name, parsed.name));
  if (existing) {
    existing.name = parsed.name;
    existing.points = parsed.points;
    existing.entries = parsed.entries;
    existing.at = Date.now();
    status(`Zaktualizowane: ${parsed.name}, ${fmt(parsed.points)} pkt.`);
  } else {
    if (state.colleagues.length >= 30) {
      status("Tablica mieści 30 osób. Usuń kogoś.");
      return;
    }
    state.colleagues.push({ ...parsed, at: Date.now() });
    status(`Na tablicy: ${parsed.name}, ${fmt(parsed.points)} pkt.`);
  }
  colleagueCode.value = "";
  persist();
  render();
}

function selectShare() {
  const range = document.createRange();
  range.selectNodeContents(sharePreview);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function showNotes() {
  sheet.hidden = true;
  cover.hidden = false;
  document.title = "Notatki ze spotkania";
  resumeBtn.focus();
}

function showCard() {
  cover.hidden = true;
  sheet.hidden = false;
  renderHero();
  panicBtn.focus();
}

function buildActions() {
  for (const action of ACTIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "action";
    button.dataset.action = action.id;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    button.setAttribute("aria-label", `${action.points} pkt. ${action.title}`);
    const pts = document.createElement("span");
    pts.className = "action-pts";
    pts.textContent = String(action.points);
    const title = document.createElement("span");
    title.textContent = action.title;
    button.append(pts, title);
    actionsEl.append(button);
  }
}

function buildRules() {
  const list = document.createElement("ul");
  list.className = "rule-list";
  for (const action of ACTIONS) {
    const item = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = `${action.points} pkt. `;
    item.append(strong, document.createTextNode(action.text));
    list.append(item);
  }
  const bonusTitle = document.createElement("p");
  bonusTitle.className = "kicker";
  bonusTitle.textContent = "Bonusy";
  const bonuses = document.createElement("ul");
  bonuses.className = "rule-list";
  for (const bonus of BONUSES) {
    const item = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = `${bonus.stars} +${bonus.points} pkt. `;
    item.append(strong, document.createTextNode(bonus.text));
    bonuses.append(item);
  }
  rulesEl.append(list, bonusTitle, bonuses);
}

function bind() {
  nameInput.addEventListener("input", () => {
    const next = nameInput.value.replace(/\|/g, "").slice(0, 40);
    if (next !== nameInput.value) nameInput.value = next;
    state.name = next;
    persist();
    renderHero();
    renderBoard();
    renderShare();
  });

  actionsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    state.selected = button.dataset.action;
    renderSelection();
  });

  actionsEl.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = [...actionsEl.querySelectorAll("[data-action]")];
    const current = buttons.findIndex((button) => button.dataset.action === state.selected);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const start = current === -1 ? (direction === 1 ? -1 : 0) : current;
    const next = buttons[(start + direction + buttons.length) % buttons.length];
    state.selected = next.dataset.action;
    renderSelection();
    next.focus();
    event.preventDefault();
  });

  document.querySelector(".bonuses").addEventListener("click", (event) => {
    const button = event.target.closest("[data-bonus]");
    if (!button) return;
    const id = button.dataset.bonus;
    state.bonuses[id] = !state.bonuses[id];
    renderSelection();
  });

  logForm.addEventListener("submit", (event) => {
    event.preventDefault();
    commit();
  });

  historyEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    state.entries = state.entries.filter((entry) => entry.id !== button.dataset.remove);
    state.confirmReset = false;
    window.clearTimeout(resetTimer);
    persist();
    render();
    pop();
    status("Wpis usunięty.");
  });

  clearBtn.addEventListener("click", () => {
    if (!state.entries.length) return;
    if (!state.confirmReset) {
      state.confirmReset = true;
      clearBtn.textContent = "Na pewno wyczyścić?";
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        state.confirmReset = false;
        clearBtn.textContent = "Wyczyść kartę";
      }, 4000);
      return;
    }
    window.clearTimeout(resetTimer);
    state.confirmReset = false;
    state.entries = [];
    persist();
    render();
    pop();
    status("Karta wyczyszczona. Osoby na tablicy zostały.");
  });

  copyBtn.addEventListener("click", async () => {
    const text = sharePreview.textContent;
    try {
      await navigator.clipboard.writeText(text);
      status("Skopiowane. Można wkleić na Slacka albo w komunikatorze.");
    } catch {
      selectShare();
      status("Nie udało się skopiować automatycznie. Wiadomość jest zaznaczona.");
    }
  });

  officeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addColleague(colleagueCode.value);
  });

  boardEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-drop]");
    if (!button) return;
    state.colleagues = state.colleagues.filter((colleague) => colleague.name !== button.dataset.drop);
    persist();
    render();
  });

  panicBtn.addEventListener("click", showNotes);
  resumeBtn.addEventListener("click", showCard);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sheet.hidden) showCard();
  });
}

load();
buildActions();
buildRules();
bind();
nameInput.value = state.name;
coverDate.textContent = new Date().toLocaleDateString("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
render();
try {
  if (!localStorage.getItem(KEY)) persist();
} catch {
  // przeglądarka bez pamięci — karta działa do odświeżenia
}
