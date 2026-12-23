const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const speedLabel = document.querySelector("#speed");
const gearLabel = document.querySelector("#gear");
const coordinateLabel = document.querySelector("#coordinates");
const vehicleSelect = document.querySelector("#vehicle-select");
const paintSelect = document.querySelector("#paint-select");
const wheelSelect = document.querySelector("#wheel-select");
const liftSlider = document.querySelector("#lift-slider");
const tuneSlider = document.querySelector("#tune-slider");
const spawnToast = document.querySelector("#spawn-toast");
const hint = document.querySelector("#drive-hint");

const vehicleTypes = {
  trail: { name: "Trail Pickup", subtitle: "GMT-800-inspired · 4×4", width: 80, height: 42, maxSpeed: 270, acceleration: 135, color: "#668c70" },
  utility: { name: "Utility SUV", subtitle: "All-terrain · 4×4", width: 74, height: 39, maxSpeed: 245, acceleration: 125, color: "#5681a7" },
  rally: { name: "Rally Truck", subtitle: "Sport chassis · AWD", width: 83, height: 40, maxSpeed: 320, acceleration: 170, color: "#d56b42" },
  delivery: { name: "Delivery Van", subtitle: "Cargo spec · RWD", width: 82, height: 43, maxSpeed: 210, acceleration: 105, color: "#d7d0bc" },
};

const paintNames = new Map([...paintSelect.options].map(option => [option.value, option.text]));
const vehicle = {
  x: 0, y: 0, angle: -0.5, speed: 0, color: vehicleTypes.trail.color,
  model: "trail", wheel: "alloy", lift: 25, tune: 45, spawn: 1, spawnTimer: 0,
};
const keys = new Set();
let width = 0;
let height = 0;
let pixelRatio = 1;
let lastTime = performance.now();
let toastTimer = 0;
let hintTimer = 0;
let toastTimeout;
const roadSpacing = 760;
const roadWidth = 112;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawWorld() {
  const cameraX = vehicle.x - width / 2;
  const cameraY = vehicle.y - height / 2;
  ctx.fillStyle = "#597650";
  ctx.fillRect(0, 0, width, height);

  const firstX = Math.floor(cameraX / roadSpacing) - 1;
  const lastX = Math.ceil((cameraX + width) / roadSpacing) + 1;
  const firstY = Math.floor(cameraY / roadSpacing) - 1;
  const lastY = Math.ceil((cameraY + height) / roadSpacing) + 1;

  for (let gx = firstX; gx <= lastX; gx++) {
    const screenX = gx * roadSpacing - cameraX;
    ctx.fillStyle = "#77836c";
    ctx.fillRect(screenX - roadWidth / 2 - 8, 0, roadWidth + 16, height);
    ctx.fillStyle = "#343c3b";
    ctx.fillRect(screenX - roadWidth / 2, 0, roadWidth, height);
    ctx.fillStyle = "#c3b995";
    ctx.fillRect(screenX - roadWidth / 2 - 2, 0, 2, height);
    ctx.fillRect(screenX + roadWidth / 2, 0, 2, height);
    ctx.strokeStyle = "#d7d1a266";
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 19]);
    ctx.beginPath();
    ctx.moveTo(screenX, 0);
    ctx.lineTo(screenX, height);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (let gy = firstY; gy <= lastY; gy++) {
    const screenY = gy * roadSpacing - cameraY;
    ctx.fillStyle = "#77836c";
    ctx.fillRect(0, screenY - roadWidth / 2 - 8, width, roadWidth + 16);
    ctx.fillStyle = "#343c3b";
    ctx.fillRect(0, screenY - roadWidth / 2, width, roadWidth);
    ctx.fillStyle = "#c3b995";
    ctx.fillRect(0, screenY - roadWidth / 2 - 2, width, 2);
    ctx.fillRect(0, screenY + roadWidth / 2, width, 2);
    ctx.strokeStyle = "#d7d1a266";
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 19]);
    ctx.beginPath();
    ctx.moveTo(0, screenY);
    ctx.lineTo(width, screenY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (let gx = firstX; gx < lastX; gx++) {
    for (let gy = firstY; gy < lastY; gy++) {
      drawBlock(gx, gy, cameraX, cameraY);
    }
  }
}

function drawBlock(gx, gy, cameraX, cameraY) {
  const left = gx * roadSpacing + roadWidth / 2 + 12 - cameraX;
  const top = gy * roadSpacing + roadWidth / 2 + 12 - cameraY;
  const size = roadSpacing - roadWidth - 24;
  const roll = hash(gx, gy);
  if (roll < 0.2) {
    ctx.fillStyle = "#54714c";
    ctx.fillRect(left, top, size, size);
    for (let i = 0; i < 12; i++) {
      const tx = left + 25 + hash(gx + i, gy + 2) * (size - 50);
      const ty = top + 25 + hash(gx - i, gy + 8) * (size - 50);
      drawTree(tx, ty, 12 + hash(i, gy) * 7);
    }
    return;
  }

  ctx.fillStyle = roll < 0.32 ? "#7d8564" : "#85806a";
  ctx.fillRect(left, top, size, size);
  ctx.strokeStyle = "#d3c69a";
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 3, top + 3, size - 6, size - 6);

  const buildingCount = 1 + Math.floor(hash(gx + 11, gy - 5) * 3);
  for (let i = 0; i < buildingCount; i++) {
    const bx = left + 48 + hash(gx, gy + i * 7) * (size - 200);
    const by = top + 42 + hash(gx + i * 5, gy) * (size - 185);
    const bw = 105 + hash(gx + i, gy + 2) * 105;
    const bh = 88 + hash(gx - 3, gy + i) * 110;
    const roof = ["#756c5c", "#817667", "#70786b", "#8a7962"][Math.floor(hash(gx + i, gy - i) * 4)];
    ctx.fillStyle = "#4e5145";
    ctx.fillRect(bx + 8, by + 9, bw, bh);
    ctx.fillStyle = roof;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#9d9277";
    ctx.fillRect(bx + 8, by + 8, bw - 16, 4);
    ctx.fillStyle = "#535b50";
    for (let wy = by + 22; wy < by + bh - 12; wy += 25) {
      for (let wx = bx + 14; wx < bx + bw - 10; wx += 27) ctx.fillRect(wx, wy, 8, 8);
    }
  }

  ctx.fillStyle = "#b1a17b";
  for (let p = 0; p < 5; p++) {
    const px = left + 34 + p * 30;
    ctx.fillRect(px, top + size - 23, 19, 2);
  }
  drawTree(left + size - 34, top + 40, 11);
}

function drawTree(x, y, radius) {
  ctx.fillStyle = "#3e4a39";
  ctx.beginPath();
  ctx.arc(x + 3, y + 5, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#304a37";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#63815a";
  ctx.beginPath();
  ctx.arc(x - radius * .28, y - radius * .3, radius * .52, 0, Math.PI * 2);
  ctx.fill();
}

function drawTruck(timestamp) {
  const spec = vehicleTypes[vehicle.model];
  const centerX = width / 2;
  const centerY = height / 2;
  const spawnScale = vehicle.spawn;
  const lift = vehicle.lift / 100;
  const tireScale = 1 + lift * .45;
  const bodyWidth = spec.width * spawnScale;
  const bodyHeight = spec.height * spawnScale;
  const bob = vehicle.spawnTimer > 0 ? Math.sin(timestamp * .015) * vehicle.spawnTimer * 3 : 0;

  ctx.save();
  ctx.translate(centerX, centerY + bob);
  ctx.rotate(vehicle.angle);
  ctx.scale(spawnScale, spawnScale);
  ctx.fillStyle = "#18211c7a";
  ctx.beginPath();
  ctx.ellipse(-2, 6, spec.width * .58 * tireScale, spec.height * .62 * tireScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const wheelColor = vehicle.wheel === "steel" ? "#8c948f" : vehicle.wheel === "offroad" ? "#252b29" : "#bbc1b5";
  const wheels = [[-21, -bodyHeight / 2 + 1], [-21, bodyHeight / 2 - 1], [21, -bodyHeight / 2 + 1], [21, bodyHeight / 2 - 1]];
  for (const [wx, wy] of wheels) {
    ctx.fillStyle = "#1b211f";
    ctx.beginPath();
    ctx.roundRect(wx - 7, wy - 4 * tireScale, 15, 8 * tireScale, 3);
    ctx.fill();
    ctx.fillStyle = wheelColor;
    ctx.beginPath();
    ctx.arc(wx, wy, vehicle.wheel === "offroad" ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = vehicle.color;
  ctx.strokeStyle = "#dce5d485";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (vehicle.model === "delivery") {
    ctx.roundRect(-bodyWidth / 2, -bodyHeight / 2, bodyWidth, bodyHeight, 7);
  } else {
    ctx.moveTo(-bodyWidth / 2 + 7, -bodyHeight / 2);
    ctx.lineTo(bodyWidth / 2 - 13, -bodyHeight / 2);
    ctx.lineTo(bodyWidth / 2, -bodyHeight / 2 + 6);
    ctx.lineTo(bodyWidth / 2, bodyHeight / 2 - 6);
    ctx.lineTo(bodyWidth / 2 - 13, bodyHeight / 2);
    ctx.lineTo(-bodyWidth / 2 + 7, bodyHeight / 2);
    ctx.quadraticCurveTo(-bodyWidth / 2, bodyHeight / 2, -bodyWidth / 2, bodyHeight / 2 - 7);
    ctx.lineTo(-bodyWidth / 2, -bodyHeight / 2 + 7);
    ctx.quadraticCurveTo(-bodyWidth / 2, -bodyHeight / 2, -bodyWidth / 2 + 7, -bodyHeight / 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#424b45";
  ctx.fillRect(-bodyWidth / 2 + 4, -bodyHeight / 2 + 4, 18, bodyHeight - 8);
  ctx.fillStyle = "#9eafa9";
  ctx.beginPath();
  ctx.moveTo(-bodyWidth / 2 + 24, -bodyHeight / 2 + 4);
  ctx.lineTo(bodyWidth / 2 - 17, -bodyHeight / 2 + 4);
  ctx.lineTo(bodyWidth / 2 - 20, bodyHeight / 2 - 4);
  ctx.lineTo(-bodyWidth / 2 + 24, bodyHeight / 2 - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#667872";
  ctx.fillRect(-bodyWidth / 2 + 27, -bodyHeight / 2 + 5, bodyWidth * .26, bodyHeight - 10);
  ctx.fillStyle = "#e5d9a0";
  ctx.fillRect(bodyWidth / 2 - 4, -bodyHeight / 2 + 5, 3, 7);
  ctx.fillRect(bodyWidth / 2 - 4, bodyHeight / 2 - 12, 3, 7);
  ctx.fillStyle = "#a84742";
  ctx.fillRect(-bodyWidth / 2 + 1, -bodyHeight / 2 + 5, 3, 6);
  ctx.fillRect(-bodyWidth / 2 + 1, bodyHeight / 2 - 11, 3, 6);
  ctx.restore();

  if (vehicle.spawnTimer > 0) {
    ctx.strokeStyle = `rgba(212, 240, 112, ${Math.min(vehicle.spawnTimer, .8)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, 62 + (1 - vehicle.spawnTimer) * 90, 35 + (1 - vehicle.spawnTimer) * 53, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function update(delta) {
  const forward = keys.has("w") || keys.has("arrowup");
  const backward = keys.has("s") || keys.has("arrowdown");
  const left = keys.has("a") || keys.has("arrowleft");
  const right = keys.has("d") || keys.has("arrowright");
  const handbrake = keys.has(" ");
  const tune = Number(vehicle.tune) / 100;
  const spec = vehicleTypes[vehicle.model];
  const maxSpeed = spec.maxSpeed * (0.8 + tune * .55);
  const acceleration = spec.acceleration * (0.75 + tune * .7);

  if (forward) vehicle.speed += acceleration * delta;
  if (backward) vehicle.speed -= acceleration * delta * (vehicle.speed > 0 ? 1.8 : .7);
  if (handbrake) vehicle.speed *= Math.max(0, 1 - 4.4 * delta);
  else if (!forward && !backward) vehicle.speed *= Math.max(0, 1 - 0.75 * delta);
  vehicle.speed = Math.max(-maxSpeed * .43, Math.min(maxSpeed, vehicle.speed));

  const steer = (right ? 1 : 0) - (left ? 1 : 0);
  const speedFactor = Math.min(1, Math.abs(vehicle.speed) / 50);
  if (steer) vehicle.angle += steer * delta * (0.75 + speedFactor * 1.7) * (vehicle.speed < 0 ? -1 : 1);
  vehicle.x += Math.cos(vehicle.angle) * vehicle.speed * delta;
  vehicle.y += Math.sin(vehicle.angle) * vehicle.speed * delta;
  vehicle.spawn = Math.min(1, vehicle.spawn + delta * 1.1);
  vehicle.spawnTimer = Math.max(0, vehicle.spawnTimer - delta * .6);
  hintTimer += delta;

  speedLabel.textContent = String(Math.round(Math.abs(vehicle.speed) * .32)).padStart(2, "0");
  gearLabel.textContent = Math.abs(vehicle.speed) < 2 ? "PARK" : vehicle.speed < 0 ? "REVERSE" : "DRIVE";
  coordinateLabel.textContent = `X ${String(Math.round(vehicle.x)).padStart(4, "0")} · Y ${String(Math.round(vehicle.y)).padStart(4, "0")}`;
  if (hintTimer > 9) hint.style.opacity = "0";
}

function frame(timestamp) {
  const delta = Math.min((timestamp - lastTime) / 1000, .04);
  lastTime = timestamp;
  update(delta);
  drawWorld();
  drawTruck(timestamp);
  requestAnimationFrame(frame);
}

function spawnVehicle(model) {
  vehicle.model = model;
  vehicle.color = vehicleTypes[model].color;
  vehicle.spawn = .08;
  vehicle.spawnTimer = 1;
  vehicle.speed = 0;
  paintSelect.value = vehicle.color;
  paintSelect.dispatchEvent(new Event("change"));
  document.querySelector("#vehicle-name").textContent = vehicleTypes[model].name;
  document.querySelector("#vehicle-subtitle").textContent = vehicleTypes[model].subtitle;
  document.querySelector("#vehicle-select").value = model;
  showToast(`${vehicleTypes[model].name.toUpperCase()} DROPPED IN`);
}

function showToast(message) {
  spawnToast.textContent = message;
  spawnToast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => spawnToast.classList.remove("show"), 1800);
}

function updatePaint() {
  vehicle.color = paintSelect.value;
  document.querySelector("#paint-name").textContent = paintNames.get(vehicle.color)?.toUpperCase() ?? "CUSTOM";
  document.querySelector("#paint-swatch").style.backgroundColor = vehicle.color;
  document.querySelector(".truck-icon").style.setProperty("--truck-color", vehicle.color);
}

function updateLift() {
  vehicle.lift = Number(liftSlider.value);
  document.querySelector("#lift-value").textContent = vehicle.lift < 18 ? "Low" : vehicle.lift < 54 ? "Stock" : vehicle.lift < 82 ? "Lifted" : "Max";
}

function updateTune() {
  vehicle.tune = Number(tuneSlider.value);
  document.querySelector("#tune-value").textContent = vehicle.tune < 34 ? "Cruise" : vehicle.tune < 68 ? "Street" : "Sport";
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) hintTimer = 0;
});
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
vehicleSelect.addEventListener("change", () => spawnVehicle(vehicleSelect.value));
document.querySelector("#spawn-button").addEventListener("click", () => spawnVehicle(vehicleSelect.value));
paintSelect.addEventListener("change", updatePaint);
wheelSelect.addEventListener("change", () => { vehicle.wheel = wheelSelect.value; });
liftSlider.addEventListener("input", updateLift);
tuneSlider.addEventListener("input", updateTune);

const helpDialog = document.querySelector("#help-dialog");
document.querySelector("#help-button").addEventListener("click", () => helpDialog.showModal());
document.querySelector("#close-help").addEventListener("click", () => helpDialog.close());
document.querySelector("#start-driving").addEventListener("click", () => helpDialog.close());
helpDialog.addEventListener("click", event => {
  if (event.target === helpDialog) helpDialog.close();
});

resizeCanvas();
updatePaint();
updateLift();
updateTune();
requestAnimationFrame(frame);
