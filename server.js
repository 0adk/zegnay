const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const catalog = require("./catalog");

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const DB = path.join(ROOT, "data", "db.json");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

let queue = Promise.resolve();

function withDb(mutate) {
  const run = queue.then(async () => {
    const db = loadDb();
    const result = await mutate(db);
    if (result && result.save) saveDb(db);
    return result && result.body;
  });
  queue = run.then(() => {}, () => {});
  return run;
}

function loadDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB, "utf8"));
    if (!parsed || !Array.isArray(parsed.teams)) return { teams: [] };
    return parsed;
  } catch {
    return { teams: [] };
  }
}

function saveDb(db) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  const tmp = `${DB}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  try {
    fs.renameSync(tmp, DB);
  } catch {
    fs.rmSync(DB, { force: true });
    fs.renameSync(tmp, DB);
  }
}

function uid() {
  return crypto.randomBytes(8).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function publicMember(member) {
  const entries = member.entries.map((entry) => ({
    id: entry.id,
    actionId: entry.actionId,
    bonuses: entry.bonuses,
    points: entry.points,
    note: entry.note,
    at: entry.at,
  }));
  return {
    id: member.id,
    name: member.name,
    points: entries.reduce((sum, entry) => sum + entry.points, 0),
    entries,
  };
}

function publicTeam(team) {
  const members = team.members
    .map(publicMember)
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "pl"));
  return {
    id: team.id,
    name: team.name,
    createdAt: team.createdAt,
    points: members.reduce((sum, member) => sum + member.points, 0),
    members,
  };
}

function publicTeams(db) {
  return db.teams
    .map(publicTeam)
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

function bearer(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

function authedMember(team, memberId, token) {
  const member = team.members.find((item) => item.id === memberId);
  if (!member || !token) return null;
  const left = Buffer.from(hashToken(token));
  const right = Buffer.from(member.tokenHash);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  return member;
}

function fail(status, error) {
  const err = new Error(error);
  err.status = status;
  throw err;
}

function createTeam(db, rawName) {
  const cleaned = catalog.cleanName(rawName, 40);
  if (cleaned.error) fail(400, cleaned.error);
  if (db.teams.some((team) => catalog.sameName(team.name, cleaned.name))) {
    fail(409, "Taki zespół już jest.");
  }
  const team = { id: uid(), name: cleaned.name, createdAt: Date.now(), members: [] };
  db.teams.push(team);
  return { save: true, body: { team: publicTeam(team) } };
}

function createMember(db, teamId, rawName) {
  const team = db.teams.find((item) => item.id === teamId);
  if (!team) fail(404, "Nie ma takiego zespołu.");
  const cleaned = catalog.cleanName(rawName, 40);
  if (cleaned.error) fail(400, cleaned.error);
  if (team.members.some((member) => catalog.sameName(member.name, cleaned.name))) {
    fail(409, "Takie imię już jest w tym zespole.");
  }
  const token = crypto.randomBytes(18).toString("base64url");
  const member = {
    id: uid(),
    name: cleaned.name,
    tokenHash: hashToken(token),
    createdAt: Date.now(),
    entries: [],
  };
  team.members.push(member);
  return { save: true, body: { token, memberId: member.id, team: publicTeam(team) } };
}

function addEntry(db, teamId, memberId, token, payload) {
  const team = db.teams.find((item) => item.id === teamId);
  if (!team) fail(404, "Nie ma takiego zespołu.");
  const member = authedMember(team, memberId, token);
  if (!member) fail(401, "Brak klucza członka. Dołącz do zespołu jeszcze raz z tej przeglądarki.");
  if (member.entries.length >= 500) fail(400, "Na tej karcie jest już 500 wpisów.");
  const quoted = catalog.quote(payload && payload.actionId, payload && payload.bonuses);
  if (!quoted) fail(400, "Nie ma takiego wyczynu.");
  const note = String((payload && payload.note) || "").replace(/\s+/g, " ").trim().slice(0, 80);
  member.entries.push({
    id: uid(),
    actionId: quoted.actionId,
    bonuses: quoted.bonuses,
    points: quoted.points,
    note,
    at: Date.now(),
  });
  return { save: true, body: { team: publicTeam(team), points: quoted.points } };
}

function removeEntry(db, teamId, memberId, token, entryId) {
  const team = db.teams.find((item) => item.id === teamId);
  if (!team) fail(404, "Nie ma takiego zespołu.");
  const member = authedMember(team, memberId, token);
  if (!member) fail(401, "Brak klucza członka.");
  const before = member.entries.length;
  member.entries = member.entries.filter((entry) => entry.id !== entryId);
  if (member.entries.length === before) fail(404, "Nie ma takiego wpisu.");
  return { save: true, body: { team: publicTeam(team) } };
}

function clearEntries(db, teamId, memberId, token) {
  const team = db.teams.find((item) => item.id === teamId);
  if (!team) fail(404, "Nie ma takiego zespołu.");
  const member = authedMember(team, memberId, token);
  if (!member) fail(401, "Brak klucza członka.");
  member.entries = [];
  return { save: true, body: { team: publicTeam(team) } };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 20000) {
        reject(Object.assign(new Error("Za duży request."), { status: 413 }));
        req.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("To nie jest JSON."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, body) {
  const payload = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": payload.length,
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  });
  res.end(payload);
}

async function handleApi(req, res, parts) {
  if (req.method === "OPTIONS") {
    send(res, 204, {});
    return;
  }
  try {
    if (req.method === "GET" && parts.length === 1 && parts[0] === "health") {
      send(res, 200, { ok: true });
      return;
    }
    if (req.method === "GET" && parts.length === 1 && parts[0] === "teams") {
      const body = await withDb((db) => ({ body: { teams: publicTeams(db) } }));
      send(res, 200, body);
      return;
    }
    if (req.method === "POST" && parts.length === 1 && parts[0] === "teams") {
      const payload = await readBody(req);
      const body = await withDb((db) => createTeam(db, payload.name));
      send(res, 201, body);
      return;
    }
    if (req.method === "POST" && parts.length === 3 && parts[0] === "teams" && parts[2] === "members") {
      const payload = await readBody(req);
      const body = await withDb((db) => createMember(db, parts[1], payload.name));
      send(res, 201, body);
      return;
    }
    if (req.method === "POST" && parts.length === 5 && parts[0] === "teams" && parts[2] === "members" && parts[4] === "entries") {
      const payload = await readBody(req);
      const body = await withDb((db) => addEntry(db, parts[1], parts[3], bearer(req), payload));
      send(res, 201, body);
      return;
    }
    if (req.method === "DELETE" && parts.length === 5 && parts[0] === "teams" && parts[2] === "members" && parts[4] === "entries") {
      const body = await withDb((db) => clearEntries(db, parts[1], parts[3], bearer(req)));
      send(res, 200, body);
      return;
    }
    if (req.method === "DELETE" && parts.length === 6 && parts[0] === "teams" && parts[2] === "members" && parts[4] === "entries") {
      const body = await withDb((db) => removeEntry(db, parts[1], parts[3], bearer(req), parts[5]));
      send(res, 200, body);
      return;
    }
    send(res, 404, { error: "Nie ma takiej ścieżki." });
  } catch (error) {
    send(res, error.status || 500, { error: error.message || "Błąd backendu." });
  }
}

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT, rel);
  const fromRoot = path.relative(ROOT, resolved);
  if (fromRoot.startsWith("..") || path.isAbsolute(fromRoot)) return null;
  const top = fromRoot.split(path.sep)[0];
  if (top === "data" || top === ".git" || top === "node_modules") return null;
  return resolved;
}

function serveStatic(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) {
      send(res, 404, { error: "Nie ma takiego pliku." });
      return;
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    const parts = url.pathname.split("/").filter(Boolean).slice(1);
    handleApi(req, res, parts);
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, { error: "Ta metoda tu nie pasuje." });
    return;
  }
  const file = safeFile(url.pathname);
  if (!file) {
    send(res, 403, { error: "Tego nie podaję." });
    return;
  }
  serveStatic(res, file);
});

server.listen(PORT, HOST, () => {
  console.log(`Żegnay: http://127.0.0.1:${PORT}`);
});
