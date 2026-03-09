const TOTAL_FLOORS = 194;
const WORLD_WIDTH = 3000;
const GROUND_Y = 94;

const cache = new Map();
const pendingLoads = new Map();
const keys = {};
const platforms = [];
let relics = [];
let currentFloor = 1;
let loadToken = 0;
let relicsCollected = 0;
let relicTotal = 0;

const currentFloorEl = document.getElementById("current-floor");
const countryNameEl = document.getElementById("country-name");
const countryMessageEl = document.getElementById("country-message");
const countryMetaEl = document.getElementById("country-meta");
const countryHighlightsEl = document.getElementById("country-highlights");
const relicProgressEl = document.getElementById("relic-progress");
const doorEl = document.getElementById("elevator-door");
const npcEl = document.getElementById("npc");
const worldEl = document.getElementById("scene-world");
const windowEl = document.getElementById("scene-window");
const playerEl = document.getElementById("player");
const skyEl = document.getElementById("scene-sky");
const groundEl = document.getElementById("ground");

const player = {
  x: 94,
  y: GROUND_Y,
  w: 36,
  h: 54,
  vx: 0,
  vy: 0,
  speed: 3.7,
  jump: 12,
  gravity: -0.6,
  onGround: true,
};

const monumentParts = {
  eiffel: ["p1", "p2", "p3"],
  pyramid: ["p1"],
  taj: ["p1", "p2", "p3", "p4"],
  bigben: ["p1", "p2"],
  statue: ["p1", "p2", "p3"],
  wall: ["p1", "p2"],
  bridge: ["p1", "p2"],
  arch: ["p1", "p2"],
  christ: ["p1", "p2", "p3"],
  opera: ["p1", "p2"],
  pagoda: ["p1", "p2", "p3"],
};

function hashCode(text) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

function loadCountryScript(fileName) {
  if ((window.COUNTRY_DATA && window.COUNTRY_DATA[fileName]) || cache.has(fileName)) {
    return Promise.resolve();
  }
  if (pendingLoads.has(fileName)) return pendingLoads.get(fileName);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `./countries/${fileName}`;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${fileName}`));
    document.head.appendChild(script);
  });

  pendingLoads.set(fileName, promise);
  return promise.finally(() => pendingLoads.delete(fileName));
}

async function loadCountryForFloor(floor) {
  const files = window.COUNTRY_FILES || [];
  const fileName = files[floor - 1];
  if (!fileName) throw new Error(`Missing country file for floor ${floor}`);

  if (cache.has(fileName)) return cache.get(fileName);

  await loadCountryScript(fileName);
  const data = window.COUNTRY_DATA && window.COUNTRY_DATA[fileName];
  if (!data) throw new Error(`Country data unavailable for ${fileName}`);

  cache.set(fileName, data);
  return data;
}

function resetPlayer() {
  player.x = 94;
  player.y = GROUND_Y;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
}

function clearSceneDecor() {
  worldEl.querySelectorAll(".platform, .monument, .relic").forEach((n) => n.remove());
  platforms.length = 0;
  relics = [];
}

function createPart(className) {
  const part = document.createElement("div");
  part.className = `part ${className}`;
  return part;
}

function createMonumentNode(monument, x) {
  const node = document.createElement("div");
  const type = monument.type || "tower";
  node.className = `monument mono-${type}`;
  node.style.left = `${x}px`;

  const parts = monumentParts[type] || ["p1"];
  for (const partName of parts) node.appendChild(createPart(partName));

  const label = document.createElement("div");
  label.className = "label";
  label.textContent = monument.label || type;
  node.appendChild(label);
  return node;
}

function createRelic(x, y) {
  const node = document.createElement("div");
  node.className = "relic";
  node.style.left = `${x}px`;
  node.style.bottom = `${y}px`;
  worldEl.appendChild(node);
  return { x, y, w: 20, h: 20, el: node, collected: false };
}

function buildPlatforms(seed, rank) {
  const baseSpots = [360, 690, 1020, 1350, 1680, 2010, 2340];
  const extraSpots = [880, 1520, 2200];
  const spots = [...baseSpots, ...extraSpots.slice(0, Math.max(0, rank - 2))];
  for (let i = 0; i < spots.length; i += 1) {
    const x = spots[i];
    const width = 100 + ((seed + i * 29) % 85) + rank * 2;
    const bottom = 145 + ((seed + i * 11) % 190) + Math.min(26, rank * 5);

    const p = document.createElement("div");
    p.className = "platform";
    p.style.left = `${x}px`;
    p.style.width = `${width}px`;
    p.style.bottom = `${bottom}px`;
    worldEl.appendChild(p);

    platforms.push({ x, w: width, y: bottom, h: 24 });

    const rx = x + Math.max(12, Math.floor(width * 0.45));
    const ry = bottom + 38;
    relics.push(createRelic(rx, ry));
  }
}

function applyPalette(country) {
  const p = country.palette;
  skyEl.style.background = `linear-gradient(180deg, ${p.skyTop} 0%, ${p.skyMid} 44%, ${p.skyLow} 100%)`;
  groundEl.style.background = `repeating-linear-gradient(90deg, ${p.groundA}, ${p.groundA} 20px, ${p.groundB} 20px, ${p.groundB} 40px)`;
}

function renderCountryScene(country) {
  clearSceneDecor();
  applyPalette(country);
  const rank = Math.max(1, Math.min(5, Number(country.rank || 1)));

  const seed = hashCode(country.name);
  buildPlatforms(seed, rank);

  const monumentSpots = [560, 1180, 1820];
  const monuments = country.monuments || [];
  for (let i = 0; i < Math.min(3, monuments.length); i += 1) {
    worldEl.appendChild(createMonumentNode(monuments[i], monumentSpots[i]));
  }

  relicTotal = relics.length;
  relicsCollected = 0;
  relicProgressEl.textContent = `Relics: 0 / ${relicTotal} (${country.relic})`;

  countryNameEl.textContent = `${country.displayName} - Floor ${currentFloor} - Rank ${rank}`;
  countryMessageEl.textContent = `Elevator opened. Explore ${country.displayName} and collect relics.`;
  countryMetaEl.innerHTML = `<strong>Capital:</strong> ${country.capital} | <strong>Language:</strong> ${country.language} | <strong>Tier:</strong> ${rank}/5`;
  countryHighlightsEl.textContent = `Monuments: ${(country.monuments || []).map((m) => m.label).join(" • ")}`;
}

async function updateFloor(nextFloor) {
  currentFloor = Math.max(1, Math.min(TOTAL_FLOORS, nextFloor));
  currentFloorEl.textContent = String(currentFloor);

  doorEl.classList.add("open");
  npcEl.hidden = false;
  resetPlayer();

  const token = ++loadToken;
  const country = await loadCountryForFloor(currentFloor);
  if (token !== loadToken) return;

  renderCountryScene(country);
}

function landingOnPlatform(prevY, nextY, platform) {
  const top = platform.y + platform.h;
  const insideX = player.x + player.w > platform.x && player.x < platform.x + platform.w;
  return insideX && prevY >= top && nextY <= top;
}

function intersects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function updateRelicCollection() {
  const box = { x: player.x, y: player.y, w: player.w, h: player.h };
  for (const relic of relics) {
    if (relic.collected) continue;
    const target = { x: relic.x, y: relic.y, w: relic.w, h: relic.h };
    if (intersects(box, target)) {
      relic.collected = true;
      relic.el.remove();
      relicsCollected += 1;
      relicProgressEl.textContent = `Relics: ${relicsCollected} / ${relicTotal}`;
      if (relicsCollected === relicTotal) {
        countryMessageEl.textContent = "Level clear. Ride the elevator to the next country.";
      }
    }
  }
}

function updatePlayer() {
  const left = keys.ArrowLeft || keys.a;
  const right = keys.ArrowRight || keys.d;
  const jump = keys.ArrowUp || keys.w || keys[" "];

  player.vx = 0;
  if (left) player.vx = -player.speed;
  if (right) player.vx = player.speed;

  if (jump && player.onGround) {
    player.vy = player.jump;
    player.onGround = false;
  }

  const prevY = player.y;
  player.vy += player.gravity;
  player.x += player.vx;
  player.y += player.vy;
  player.onGround = false;

  for (const platform of platforms) {
    if (player.vy <= 0 && landingOnPlatform(prevY, player.y, platform)) {
      player.y = platform.y + platform.h;
      player.vy = 0;
      player.onGround = true;
      break;
    }
  }

  if (player.y <= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = 0;
    player.onGround = true;
  }

  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x));

  playerEl.style.left = `${player.x}px`;
  playerEl.style.bottom = `${player.y}px`;

  const viewWidth = windowEl.clientWidth;
  const camX = Math.max(0, Math.min(WORLD_WIDTH - viewWidth, player.x - viewWidth * 0.42));
  worldEl.style.transform = `translateX(${-camX}px)`;

  updateRelicCollection();
}

function loop() {
  updatePlayer();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys[key] = true;
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys[key] = false;
});

document.getElementById("up-btn").addEventListener("click", () => {
  updateFloor(currentFloor + 1).catch(console.error);
});

document.getElementById("down-btn").addEventListener("click", () => {
  updateFloor(currentFloor - 1).catch(console.error);
});

updateFloor(1).catch((error) => {
  countryMessageEl.textContent = "Failed to load country data. Reload the page.";
  console.error(error);
});
loop();
