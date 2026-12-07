const catalog = window.ZEGNAY_CATALOG;
const KEY = "zegnay-v1";
const OLD_KEY = "podpierdalnik-v1";
const SCREENS = ["start", "solo-name", "teams", "join", "card"];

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
  screen: "start",
  mode: null,
  solo: { name: "", createdAt: Date.now(), entries: [] },
  memberships: {},
  teams: [],
  teamId: null,
  memberId: null,
  team: null,
  selected: null,
  bonuses: { friend: false, before: false, vodka: false },
  confirmReset: false,
  saving: false,
};

const appEl = document.getElementById("app");
const cover = document.getElementById("cover");
const soloHint = document.getElementById("solo-hint");
const soloForm = document.getElementById("solo-form");
const soloNameInput = document.getElementById("solo-name");
const soloError = document.getElementById("solo-error");
const teamForm = document.getElementById("team-form");
const teamNameInput = document.getElementById("team-name");
const teamError = document.getElementById("team-error");
const teamCreate = document.getElementById("team-create");
const teamStatus = document.getElementById("team-status");
const teamList = document.getElementById("team-list");
const joinTitle = document.getElementById("join-title");
const joinMembers = document.getElementById("join-members");
const joinForm = document.getElementById("join-form");
const joinNameInput = document.getElementById("join-name");
const joinError = document.getElementById("join-error");
const helloEl = document.getElementById("hello");
const contextEl = document.getElementById("context");
const totalEl = document.getElementById("total");
const stampEl = document.getElementById("stamp");
const blurbEl = document.getElementById("blurb");
const meter = document.getElementById("meter");
const meterBar = document.getElementById("meterBar");
const meterText = document.getElementById("meterText");
const weekStat = document.getElementById("weekStat");
const countStat = document.getElementById("countStat");
const recordStat = document.getElementById("recordStat");
const matesEl = document.getElementById("mates");
const actionsEl = document.getElementById("actions");
const noteInput = document.getElementById("note");
const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
const commitBtn = document.getElementById("commit");
const logForm = document.getElementById("log-form");
const historyEl = document.getElementById("history");
const emptyHistory = document.getElementById("empty-history");
const clearBtn = document.getElementById("clear");
const panicBtn = document.getElementById("panic");
const resumeBtn = document.getElementById("resume");
const coverDate = document.getElementById("cover-date");
const backCard = document.getElementById("back-card");

let statusTimer = 0;
let resetTimer = 0;
let pollTimer = 0;

function uid() {
  if (window.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function fmt(n) {
  return Number(n || 0).toLocaleString("pl-PL");
}

function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function rankState(points) {
  let current = RANKS[0];
  for (const rank of RANKS) if (points >= rank.min) current = rank;
  const next = RANKS.find((rank) => rank.min > points) || null;
  const progress = next ? (points - current.min) / (next.min - current.min) : 1;
  return { current, next, progress };
}

function startOfWeek(now) {
  const date = new Date(now);
  const day = (date.getDay() + 6) % 7;
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day);
  return date.getTime();
}

function clock(ts) {
  return new Date(ts).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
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

function currentMember() {
  if (!state.team) return null;
  return state.team.members.find((member) => member.id === state.memberId) || null;
}

function currentEntries() {
  if (state.mode === "team") return currentMember()?.entries || [];
  return state.solo.entries;
}

function totalPoints() {
  return currentEntries().reduce((sum, entry) => sum + entry.points, 0);
}

function quoted() {
  const ids = catalog.BONUSES.filter((bonus) => state.bonuses[bonus.id]).map((bonus) => bonus.id);
  return catalog.quote(state.selected, ids);
}

function status(text) {
  statusEl.textContent = text || "";
  window.clearTimeout(statusTimer);
  if (!text) return;
  statusTimer = window.setTimeout(() => {
    statusEl.textContent = "";
  }, 4200);
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify({
    solo: state.solo,
    memberships: state.memberships,
  }));
}

function sanitizeEntry(entry) {
  const quotedEntry = catalog.quote(entry && entry.actionId, entry && entry.bonuses);
  if (!quotedEntry) return null;
  return {
    id: typeof entry.id === "string" && entry.id ? entry.id : uid(),
    actionId: quotedEntry.actionId,
    bonuses: quotedEntry.bonuses,
    points: quotedEntry.points,
    note: String(entry.note || "").replace(/\s+/g, " ").trim().slice(0, 80),
    at: Number.isFinite(Number(entry.at)) ? Number(entry.at) : Date.now(),
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && data.solo && typeof data.solo === "object") {
        const cleaned = catalog.cleanName(data.solo.name || "", 40);
        state.solo.name = cleaned.name || "";
        state.solo.createdAt = Number.isFinite(data.solo.createdAt) ? data.solo.createdAt : Date.now();
        state.solo.entries = Array.isArray(data.solo.entries)
          ? data.solo.entries.map(sanitizeEntry).filter(Boolean).slice(-500)
          : [];
      }
      if (data && data.memberships && typeof data.memberships === "object") {
        state.memberships = data.memberships;
      }
      return;
    }
    const old = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
    if (!old || typeof old !== "object") return;
    const cleaned = catalog.cleanName(old.name || "", 40);
    state.solo = {
      name: cleaned.name || "",
      createdAt: Number.isFinite(old.createdAt) ? old.createdAt : Date.now(),
      entries: Array.isArray(old.entries) ? old.entries.map(sanitizeEntry).filter(Boolean).slice(-500) : [],
    };
    persist();
  } catch {
    // świeży start
  }
}

async function api(path, options = {}) {
  const config = window.ZEGNAY_CONFIG || {};
  const url = String(config.url || "").replace(/\/$/, "");
  const anonKey = String(config.anonKey || "");
  if (!url || !anonKey) {
    throw new Error("Wpisz adres i klucz anon Supabase w config.js.");
  }
  const method = options.method || "GET";
  const body = options.body || {};
  let fn = "";
  let args = {};
  if (method === "GET" && path === "/api/teams") {
    fn = "list_teams";
  } else if (method === "POST" && path === "/api/teams") {
    fn = "create_team";
    args = { p_name: body.name };
  } else {
    const join = path.match(/^\/api\/teams\/([^/]+)\/members$/);
    const entries = path.match(/^\/api\/teams\/([^/]+)\/members\/([^/]+)\/entries$/);
    const entry = path.match(/^\/api\/teams\/([^/]+)\/members\/([^/]+)\/entries\/([^/]+)$/);
    if (method === "POST" && join) {
      fn = "join_team";
      args = { p_team_id: join[1], p_name: body.name };
    } else if (method === "POST" && entries) {
      fn = "add_entry";
      args = {
        p_team_id: entries[1],
        p_member_id: entries[2],
        p_token: options.token || "",
        p_action_id: body.actionId,
        p_bonuses: body.bonuses || [],
        p_note: body.note || "",
      };
    } else if (method === "DELETE" && entries) {
      fn = "clear_entries";
      args = {
        p_team_id: entries[1],
        p_member_id: entries[2],
        p_token: options.token || "",
      };
    } else if (method === "DELETE" && entry) {
      fn = "remove_entry";
      args = {
        p_team_id: entry[1],
        p_member_id: entry[2],
        p_token: options.token || "",
        p_entry_id: entry[3],
      };
    }
  }
  if (!fn) throw new Error("Nie ma takiej ścieżki.");
  let response;
  try {
    response = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        ...(anonKey.startsWith("eyJ") ? { Authorization: `Bearer ${anonKey}` } : {}),
      },
      body: JSON.stringify(args),
    });
  } catch {
    throw new Error("Nie ma połączenia z Supabase.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.message || data.error || "Coś nie zadziałało.";
    if (/could not find the function/i.test(message)) {
      throw new Error("W Supabase nie ma jeszcze funkcji Żegnay. Wklej supabase/schema.sql w SQL Editor.");
    }
    throw new Error(message);
  }
  if (fn === "list_teams") return { teams: Array.isArray(data) ? data : [] };
  return data;
}

function show(screen) {
  state.screen = screen;
  for (const id of SCREENS) document.getElementById(`screen-${id}`).hidden = id !== screen;
  window.scrollTo(0, 0);
  if (screen !== "card") document.title = "Żegnay";
  if (screen === "teams" || (screen === "card" && state.mode === "team")) startPoll();
  else stopPoll();
}

function startPoll() {
  stopPoll();
  pollTimer = window.setInterval(() => {
    refreshTeams().then(() => {
      if (state.screen === "teams") renderTeams();
      if (state.screen === "card" && state.mode === "team") {
        const team = state.teams.find((item) => item.id === state.teamId);
        if (!team) return;
        state.team = team;
        renderScore();
        renderHistory();
        renderMates();
      }
    }).catch(() => {});
  }, 8000);
}

function stopPoll() {
  window.clearInterval(pollTimer);
}

function renderStart() {
  const name = state.solo.name;
  soloHint.textContent = name
    ? `Karta ${name} jest w tej przeglądarce.`
    : "Imię i wynik zostają w tej przeglądarce.";
}

function resetComposer() {
  state.selected = null;
  for (const bonus of catalog.BONUSES) state.bonuses[bonus.id] = false;
  noteInput.value = "";
  state.confirmReset = false;
  window.clearTimeout(resetTimer);
}

function openSoloName() {
  soloNameInput.value = state.solo.name || "";
  soloError.textContent = "";
  show("solo-name");
  soloNameInput.focus();
}

function openCardSolo() {
  state.mode = "solo";
  state.team = null;
  state.teamId = null;
  state.memberId = null;
  resetComposer();
  show("card");
  backCard.textContent = "Start";
  renderCard();
}

async function openTeams() {
  teamError.textContent = "";
  teamStatus.textContent = "Ładuję zespoły…";
  show("teams");
  try {
    await refreshTeams();
    teamStatus.textContent = state.teams.length ? "" : "Jeszcze nie ma zespołów. Załóż pierwszy.";
    renderTeams();
  } catch (error) {
    teamStatus.textContent = error.message;
    teamList.replaceChildren();
  }
}

async function refreshTeams() {
  const data = await api("/api/teams");
  state.teams = Array.isArray(data.teams) ? data.teams : [];
}

function renderTeams() {
  teamList.replaceChildren();
  teamStatus.textContent = state.teams.length ? "" : "Jeszcze nie ma zespołów. Załóż pierwszy.";
  if (!state.teams.length) return;
  for (const team of state.teams) {
    const card = document.createElement("article");
    card.className = "team";
    const head = document.createElement("div");
    head.className = "team-head";
    const title = document.createElement("h2");
    title.textContent = team.name;
    const points = document.createElement("p");
    points.className = "team-points";
    points.textContent = `${fmt(team.points)} pkt`;
    head.append(title, points);
    card.append(head);
    if (!team.members.length) {
      const empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = "Jeszcze nikt nie liczy.";
      card.append(empty);
    } else {
      for (const member of team.members) {
        card.append(memberRow(member, false));
      }
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn";
    const known = state.memberships[team.id];
    button.textContent = known ? `Licz jako ${known.name}` : "Licz w tym zespole";
    button.addEventListener("click", () => openTeam(team.id));
    card.append(button);
    teamList.append(card);
  }
}

function memberRow(member, markYou) {
  const row = document.createElement("div");
  row.className = "member-row";
  if (markYou) row.classList.add("is-you");
  const who = document.createElement("p");
  const name = document.createElement("span");
  name.className = "who";
  name.textContent = member.name;
  who.append(name);
  if (markYou) {
    const tag = document.createElement("span");
    tag.className = "you-tag";
    tag.textContent = "ty";
    who.append(tag);
  }
  const points = document.createElement("p");
  points.className = "member-points";
  points.textContent = fmt(member.points);
  row.append(who, points);
  return row;
}

async function openTeam(teamId) {
  const known = state.memberships[teamId];
  if (!known) {
    openJoin(teamId);
    return;
  }
  try {
    await refreshTeams();
  } catch (error) {
    teamStatus.textContent = error.message;
    return;
  }
  const team = state.teams.find((item) => item.id === teamId);
  if (!team || !team.members.some((member) => member.id === known.memberId)) {
    delete state.memberships[teamId];
    persist();
    openJoin(teamId, "Nie ma już takiej karty w zespole. Dołącz jeszcze raz.");
    return;
  }
  state.mode = "team";
  state.teamId = teamId;
  state.memberId = known.memberId;
  state.team = team;
  resetComposer();
  show("card");
  backCard.textContent = "Zespoły";
  renderCard();
}

function openJoin(teamId, message) {
  state.teamId = teamId;
  const team = state.teams.find((item) => item.id === teamId);
  joinTitle.textContent = team ? team.name : "Zespół";
  joinNameInput.value = "";
  joinError.textContent = message || "";
  joinMembers.replaceChildren();
  if (team) {
    if (!team.members.length) {
      const empty = document.createElement("p");
      empty.className = "lead";
      empty.textContent = "W tym zespole nikt jeszcze nie liczy.";
      joinMembers.append(empty);
    } else {
      for (const member of team.members) joinMembers.append(memberRow(member, false));
    }
  }
  show("join");
  joinNameInput.focus();
}

function renderCard() {
  renderScore();
  renderSelection();
  renderHistory();
  renderMates();
  renderClear();
}

function renderScore() {
  const points = totalPoints();
  const rank = rankState(points);
  const entries = currentEntries();
  helloEl.textContent = state.mode === "team"
    ? `Żegnay, ${currentMember()?.name || ""}`
    : `Żegnay, ${state.solo.name}`;
  contextEl.textContent = state.mode === "team" && state.team
    ? `Zespół ${state.team.name} · ${fmt(state.team.points)} pkt razem`
    : "Twoja karta w tej przeglądarce";
  document.getElementById("rename").hidden = state.mode !== "solo";
  totalEl.textContent = fmt(points);
  stampEl.textContent = rank.current.title;
  blurbEl.textContent = rank.current.blurb;
  const percent = Math.round(Math.max(0, Math.min(1, rank.progress)) * 100);
  meter.setAttribute("aria-valuenow", String(percent));
  meterBar.style.width = `${percent}%`;
  meterText.textContent = rank.next
    ? `Brakuje ${fmt(rank.next.min - points)} pkt do rangi „${rank.next.title}”.`
    : "Wyżej tej karty już nie ma.";
  const weekStart = startOfWeek(Date.now());
  const week = entries.reduce((sum, entry) => (entry.at >= weekStart ? sum + entry.points : sum), 0);
  weekStat.textContent = `${fmt(week)} pkt`;
  countStat.textContent = `${fmt(entries.length)} ${plural(entries.length, "wpis", "wpisy", "wpisów")}`;
  const record = entries.reduce((max, entry) => Math.max(max, entry.points), 0);
  recordStat.textContent = entries.length ? `${fmt(record)} pkt` : "—";
  if (!appEl.hidden) document.title = `${fmt(points)} pkt · Żegnay`;
}

function renderMates() {
  if (state.mode !== "team" || !state.team) {
    matesEl.hidden = true;
    matesEl.replaceChildren();
    return;
  }
  matesEl.hidden = false;
  matesEl.replaceChildren();
  const label = document.createElement("p");
  label.className = "mates-label";
  label.textContent = "W zespole";
  matesEl.append(label);
  for (const member of state.team.members) {
    matesEl.append(memberRow(member, member.id === state.memberId));
  }
}

function renderSelection() {
  const buttons = [...actionsEl.querySelectorAll("[data-action]")];
  buttons.forEach((button, index) => {
    const on = button.dataset.action === state.selected;
    button.classList.toggle("is-selected", on);
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.tabIndex = (state.selected ? on : index === 0) ? 0 : -1;
  });
  for (const button of document.querySelectorAll("[data-bonus]")) {
    const on = Boolean(state.bonuses[button.dataset.bonus]);
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }
  const picked = quoted();
  previewEl.textContent = picked ? `${fmt(picked.points)} pkt` : "—";
  commitBtn.disabled = !picked || state.saving;
  commitBtn.textContent = picked ? `Zalicz ${fmt(picked.points)}` : "Zalicz";
}

function renderHistory() {
  historyEl.replaceChildren();
  const entries = [...currentEntries()].reverse();
  emptyHistory.hidden = entries.length > 0;
  let lastDay = "";
  for (const entry of entries) {
    const label = dayLabel(entry.at);
    if (label !== lastDay) {
      lastDay = label;
      const heading = document.createElement("p");
      heading.className = "kicker";
      heading.textContent = label;
      historyEl.append(heading);
    }
    const action = catalog.ACTIONS.find((item) => item.id === entry.actionId);
    if (!action) continue;
    const item = document.createElement("article");
    item.className = "log-item";
    const main = document.createElement("div");
    const title = document.createElement("p");
    title.className = "log-title";
    title.textContent = `${action.points} PKT - ${action.text}`;
    const meta = document.createElement("p");
    meta.className = "log-meta";
    const bits = [clock(entry.at)];
    if (entry.bonuses.length) {
      bits.push(entry.bonuses.map((id) => catalog.BONUSES.find((bonus) => bonus.id === id)?.text || "").filter(Boolean).join(" "));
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

function renderClear() {
  clearBtn.disabled = currentEntries().length === 0 || state.saving;
  clearBtn.textContent = state.confirmReset ? "Na pewno wyczyścić?" : "Wyczyść kartę";
}

function buildActions() {
  for (const action of catalog.ACTIONS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "action";
    button.dataset.action = action.id;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    const pts = document.createElement("span");
    pts.className = "action-pts";
    pts.textContent = `${action.points} PKT`;
    const text = document.createElement("span");
    text.className = "action-text";
    text.textContent = action.text;
    button.append(pts, text);
    actionsEl.append(button);
  }
  for (const button of document.querySelectorAll("[data-bonus]")) {
    const bonus = catalog.BONUSES.find((item) => item.id === button.dataset.bonus);
    if (bonus) button.textContent = bonus.text;
  }
}

async function commit() {
  const picked = quoted();
  if (!picked) {
    status("Najpierw wybierz wyczyn.");
    return;
  }
  const note = noteInput.value.replace(/\s+/g, " ").trim().slice(0, 80);
  if (state.mode === "solo") {
    if (state.solo.entries.length >= 500) {
      status("Na tej karcie jest już 500 wpisów.");
      return;
    }
    state.solo.entries.push({
      id: uid(),
      actionId: picked.actionId,
      bonuses: picked.bonuses,
      points: picked.points,
      note,
      at: Date.now(),
    });
    for (const bonus of catalog.BONUSES) state.bonuses[bonus.id] = false;
    noteInput.value = "";
    state.confirmReset = false;
    persist();
    renderCard();
    status(`Dopisane: ${fmt(picked.points)} pkt.`);
    return;
  }
  const known = state.memberships[state.teamId];
  state.saving = true;
  renderSelection();
  try {
    const data = await api(`/api/teams/${state.teamId}/members/${known.memberId}/entries`, {
      method: "POST",
      token: known.token,
      body: { actionId: picked.actionId, bonuses: picked.bonuses, note },
    });
    state.team = data.team;
    const index = state.teams.findIndex((item) => item.id === data.team.id);
    if (index >= 0) state.teams[index] = data.team;
    for (const bonus of catalog.BONUSES) state.bonuses[bonus.id] = false;
    noteInput.value = "";
    state.confirmReset = false;
    status(`Dopisane: ${fmt(data.points)} pkt.`);
  } catch (error) {
    status(error.message);
  } finally {
    state.saving = false;
    renderCard();
  }
}

async function removeEntry(entryId) {
  if (state.mode === "solo") {
    state.solo.entries = state.solo.entries.filter((entry) => entry.id !== entryId);
    state.confirmReset = false;
    persist();
    renderCard();
    status("Wpis usunięty.");
    return;
  }
  const known = state.memberships[state.teamId];
  try {
    const data = await api(`/api/teams/${state.teamId}/members/${known.memberId}/entries/${entryId}`, {
      method: "DELETE",
      token: known.token,
    });
    state.team = data.team;
    renderCard();
    status("Wpis usunięty.");
  } catch (error) {
    status(error.message);
  }
}

async function clearCard() {
  if (!currentEntries().length) return;
  if (!state.confirmReset) {
    state.confirmReset = true;
    renderClear();
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      state.confirmReset = false;
      renderClear();
    }, 4000);
    return;
  }
  window.clearTimeout(resetTimer);
  state.confirmReset = false;
  if (state.mode === "solo") {
    state.solo.entries = [];
    persist();
    renderCard();
    status("Karta wyczyszczona.");
    return;
  }
  const known = state.memberships[state.teamId];
  try {
    const data = await api(`/api/teams/${state.teamId}/members/${known.memberId}/entries`, {
      method: "DELETE",
      token: known.token,
    });
    state.team = data.team;
    renderCard();
    status("Twoja karta w zespole jest pusta.");
  } catch (error) {
    status(error.message);
  }
}

function showNotes() {
  appEl.hidden = true;
  cover.hidden = false;
  document.title = "Notatki ze spotkania";
  resumeBtn.focus();
}

function showApp() {
  cover.hidden = true;
  appEl.hidden = false;
  renderScore();
  panicBtn.focus();
}

function bind() {
  document.getElementById("go-solo").addEventListener("click", () => {
    if (state.solo.name) openCardSolo();
    else openSoloName();
  });
  document.getElementById("go-team").addEventListener("click", () => {
    openTeams();
  });
  document.getElementById("back-solo-name").addEventListener("click", () => {
    renderStart();
    show("start");
  });
  soloForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const cleaned = catalog.cleanName(soloNameInput.value, 40);
    if (cleaned.error) {
      soloError.textContent = cleaned.error;
      return;
    }
    state.solo.name = cleaned.name;
    if (!state.solo.createdAt) state.solo.createdAt = Date.now();
    persist();
    openCardSolo();
  });
  document.getElementById("back-teams").addEventListener("click", () => {
    renderStart();
    show("start");
  });
  teamForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    teamError.textContent = "";
    const cleaned = catalog.cleanName(teamNameInput.value, 40);
    if (cleaned.error) {
      teamError.textContent = cleaned.error;
      return;
    }
    if (state.teams.some((team) => catalog.sameName(team.name, cleaned.name))) {
      teamError.textContent = "Taki zespół już jest.";
      return;
    }
    teamCreate.disabled = true;
    try {
      const data = await api("/api/teams", { method: "POST", body: { name: cleaned.name } });
      teamNameInput.value = "";
      await refreshTeams();
      teamStatus.textContent = "";
      renderTeams();
      openJoin(data.team.id);
    } catch (error) {
      teamError.textContent = error.message;
    } finally {
      teamCreate.disabled = false;
    }
  });
  document.getElementById("back-join").addEventListener("click", () => {
    openTeams();
  });
  joinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    joinError.textContent = "";
    const cleaned = catalog.cleanName(joinNameInput.value, 40);
    if (cleaned.error) {
      joinError.textContent = cleaned.error;
      return;
    }
    const team = state.teams.find((item) => item.id === state.teamId);
    if (team && team.members.some((member) => catalog.sameName(member.name, cleaned.name))) {
      joinError.textContent = "Takie imię już jest w tym zespole.";
      return;
    }
    try {
      const data = await api(`/api/teams/${state.teamId}/members`, {
        method: "POST",
        body: { name: cleaned.name },
      });
      state.memberships[state.teamId] = {
        memberId: data.memberId,
        token: data.token,
        name: cleaned.name,
      };
      persist();
      state.team = data.team;
      const index = state.teams.findIndex((item) => item.id === data.team.id);
      if (index >= 0) state.teams[index] = data.team;
      else state.teams.push(data.team);
      state.mode = "team";
      state.memberId = data.memberId;
      resetComposer();
      show("card");
      backCard.textContent = "Zespoły";
      renderCard();
    } catch (error) {
      joinError.textContent = error.message;
    }
  });
  document.getElementById("rename").addEventListener("click", openSoloName);
  backCard.addEventListener("click", () => {
    if (state.mode === "team") openTeams();
    else {
      renderStart();
      show("start");
    }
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
    state.bonuses[button.dataset.bonus] = !state.bonuses[button.dataset.bonus];
    renderSelection();
  });
  logForm.addEventListener("submit", (event) => {
    event.preventDefault();
    commit();
  });
  historyEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    removeEntry(button.dataset.remove);
  });
  clearBtn.addEventListener("click", clearCard);
  panicBtn.addEventListener("click", showNotes);
  resumeBtn.addEventListener("click", showApp);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && appEl.hidden) showApp();
  });
}

load();
buildActions();
bind();
coverDate.textContent = new Date().toLocaleDateString("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
renderStart();
show("start");
