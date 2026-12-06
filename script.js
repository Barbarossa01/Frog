const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// 1. GRID & GAME CONSTANTS
const TILE = 40;
const COLS = 13;
const ROWS = 13;
const HOME_COLS = [1, 3, 6, 9, 11]; // The 5 safe slots at the top

const DIFFICULTY = {
  easy:   { lives: 5, time: 45, speedMult: 0.7, homesNeeded: 3 },
  medium: { lives: 3, time: 35, speedMult: 1.0, homesNeeded: 5 },
  hard:   { lives: 3, time: 25, speedMult: 1.4, homesNeeded: 5 }
};

// 2. GAME STATE
let state = {
  score: 0,
  lives: 3,
  timer: 35,
  homes: [false, false, false, false, false],
  isGameOver: false,
  lastTime: 0
};

let frog = { x: 6 * TILE, y: 12 * TILE, width: 32, height: 32 };
let cars = [];
let logs = [];

// 3. INITIALIZATION
function initGame() {
  const mode = DIFFICULTY[document.getElementById("difficulty").value];
  state = {
    score: 0,
    lives: mode.lives,
    timer: mode.time,
    homes: [false, false, false, false, false],
    isGameOver: false,
    lastTime: performance.now()
  };

  document.getElementById("overlay").classList.add("hidden");
  resetFrog();
  createObstacles(mode.speedMult);
  updateHUD();
  requestAnimationFrame(gameLoop);
}

function resetFrog() {
  frog.x = 6 * TILE + 4; // Centered in column 6
  frog.y = 12 * TILE + 4; // Bottom row
  state.timer = DIFFICULTY[document.getElementById("difficulty").value].time;
}

function createObstacles(mult) {
  cars = [];
  logs = [];

  // Road lanes (Rows 7 to 11)
  const roadConfig = [
    { row: 11, speed: 60,  dir: 1,  count: 3, width: 60, color: "#ef4444" },
    { row: 10, speed: 80,  dir: -1, count: 3, width: 50, color: "#eab308" },
    { row: 9,  speed: 110, dir: 1,  count: 2, width: 70, color: "#3b82f6" },
    { row: 8,  speed: 70,  dir: -1, count: 3, width: 55, color: "#a855f7" },
    { row: 7,  speed: 130, dir: 1,  count: 2, width: 60, color: "#f97316" }
  ];

  roadConfig.forEach(lane => {
    const spacing = canvas.width / lane.count;
    for (let i = 0; i < lane.count; i++) {
      cars.push({
        x: i * spacing,
        y: lane.row * TILE + 5,
        width: lane.width,
        height: TILE - 10,
        speed: lane.speed * lane.dir * mult,
        color: lane.color
      });
    }
  });

  // River lanes (Rows 1 to 5)
  const riverConfig = [
    { row: 5, speed: 45, dir: -1, count: 3, width: 100 },
    { row: 4, speed: 60, dir: 1,  count: 3, width: 90 },
    { row: 3, speed: 75, dir: -1, count: 2, width: 120 },
    { row: 2, speed: 50, dir: 1,  count: 3, width: 90 },
    { row: 1, speed: 85, dir: -1, count: 2, width: 110 }
  ];

  riverConfig.forEach(lane => {
    const spacing = canvas.width / lane.count;
    for (let i = 0; i < lane.count; i++) {
      logs.push({
        x: i * spacing,
        y: lane.row * TILE + 4,
        width: lane.width,
        height: TILE - 8,
        speed: lane.speed * lane.dir * mult
      });
    }
  });
}

// 4. MAIN GAME LOOP
function gameLoop(timestamp) {
  if (state.isGameOver) return;

  // Calculate delta time (seconds passed since last frame)
  const dt = (timestamp - state.lastTime) / 1000;
  state.lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

// 5. UPDATE LOGIC (Movement & Collisions)
function update(dt) {
  // Update countdown timer
  state.timer -= dt;
  if (state.timer <= 0) {
    loseLife("Time's up!");
    return;
  }

  // Move cars & wrap around screen
  cars.forEach(car => {
    car.x += car.speed * dt;
    if (car.speed > 0 && car.x > canvas.width) car.x = -car.width;
    if (car.speed < 0 && car.x + car.width < 0) car.x = canvas.width;
  });

  // Move logs & wrap around screen
  logs.forEach(log => {
    log.x += log.speed * dt;
    if (log.speed > 0 && log.x > canvas.width) log.x = -log.width;
    if (log.speed < 0 && log.x + log.width < 0) log.x = canvas.width;
  });

  const frogRow = Math.floor((frog.y + TILE / 2) / TILE);

  // Check Road Collision (Rows 7-11)
  if (frogRow >= 7 && frogRow <= 11) {
    for (let car of cars) {
      if (isColliding(frog, car)) {
        loseLife("Hit by a car!");
        return;
      }
    }
  }

  // Check River Collision (Rows 1-5)
  if (frogRow >= 1 && frogRow <= 5) {
    let onLog = null;
    for (let log of logs) {
      if (isColliding(frog, log)) {
        onLog = log;
        break;
      }
    }

    if (onLog) {
      // Carry the frog with the log
      frog.x += onLog.speed * dt;
      // Check if carried off-screen
      if (frog.x < 0 || frog.x + frog.width > canvas.width) {
        loseLife("Floated off screen!");
        return;
      }
    } else {
      loseLife("Fell in the water!");
      return;
    }
  }

  updateHUD();
}

// Axis-Aligned Bounding Box (AABB) collision detection
function isColliding(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}


function moveFrog(dx, dy) {
  if (state.isGameOver) return;

  const nextX = frog.x + dx * TILE;
  const nextY = frog.y + dy * TILE;
  const nextRow = Math.floor((nextY + TILE / 2) / TILE);
  const nextCol = Math.floor((nextX + TILE / 2) / TILE);

  // Prevent moving outside left/right/bottom walls
  if (nextCol < 0 || nextCol >= COLS || nextRow >= ROWS) return;

  // Check if jumping into the top Home Row (Row 0)
  if (nextRow === 0) {
    const homeIndex = HOME_COLS.indexOf(nextCol);
    if (homeIndex !== -1 && !state.homes[homeIndex]) {
      state.homes[homeIndex] = true;
      state.score += 200 + Math.floor(state.timer * 10);
      checkWinCondition();
      resetFrog();
    } else {
      loseLife("Missed the home slot!");
    }
    return;
  }

  frog.x = nextX;
  frog.y = nextY;
  if (dy < 0) state.score += 10; // Reward forward progress
}

function loseLife(reason) {
  state.lives--;
  updateHUD();
  if (state.lives <= 0) {
    endGame("Game Over", `${reason} Final Score: ${state.score}`);
  } else {
    resetFrog();
  }
}

function checkWinCondition() {
  const mode = DIFFICULTY[document.getElementById("difficulty").value];
  const filledCount = state.homes.filter(Boolean).length;
  if (filledCount >= mode.homesNeeded) {
    state.score += 1000;
    endGame("You Win!", `All homes filled! Final Score: ${state.score}`);
  }
}

function endGame(title, message) {
  state.isGameOver = true;
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalMessage").textContent = message;
  document.getElementById("overlay").classList.remove("hidden");
}

function updateHUD() {
  const mode = DIFFICULTY[document.getElementById("difficulty").value];
  const filled = state.homes.filter(Boolean).length;
  document.getElementById("hud").textContent = 
    `Score: ${state.score} | Lives: ${state.lives} | Time: ${Math.ceil(state.timer)} | Homes: ${filled}/${mode.homesNeeded}`;
}

// 7. RENDERING (Drawing on Canvas)
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw Background Zones
  for (let r = 0; r < ROWS; r++) {
    if (r === 0) ctx.fillStyle = "#064e3b";      // Top Bank
    else if (r <= 5) ctx.fillStyle = "#1d4ed8";  // River
    else if (r === 6) ctx.fillStyle = "#15803d"; // Safe Median
    else if (r <= 11) ctx.fillStyle = "#334155"; // Road
    else ctx.fillStyle = "#15803d";              // Starting Grass

    ctx.fillRect(0, r * TILE, canvas.width, TILE);
  }

  // Draw Home Slots
  HOME_COLS.forEach((col, index) => {
    ctx.fillStyle = state.homes[index] ? "#4ade80" : "#022c22";
    ctx.fillRect(col * TILE + 4, 4, TILE - 8, TILE - 8);
  });

  // Draw Logs
  ctx.fillStyle = "#92400e";
  logs.forEach(log => ctx.fillRect(log.x, log.y, log.width, log.height));

  // Draw Cars
  cars.forEach(car => {
    ctx.fillStyle = car.color;
    ctx.fillRect(car.x, car.y, car.width, car.height);
  });

  // Draw Frog
  ctx.fillStyle = "#4ade80";
  ctx.fillRect(frog.x, frog.y, frog.width, frog.height);
  // Frog Eyes
  ctx.fillStyle = "#000";
  ctx.fillRect(frog.x + 6, frog.y + 4, 5, 5);
  ctx.fillRect(frog.x + 21, frog.y + 4, 5, 5);
}

// 8. EVENT LISTENERS
window.addEventListener("keydown", e => {
  if (["ArrowUp", "w", "W"].includes(e.key)) moveFrog(0, -1);
  if (["ArrowDown", "s", "S"].includes(e.key)) moveFrog(0, 1);
  if (["ArrowLeft", "a", "A"].includes(e.key)) moveFrog(-1, 0);
  if (["ArrowRight", "d", "D"].includes(e.key)) moveFrog(1, 0);
});

document.querySelectorAll(".dpad button").forEach(btn => {
  btn.addEventListener("click", () => {
    const dir = btn.dataset.dir;
    if (dir === "up") moveFrog(0, -1);
    if (dir === "down") moveFrog(0, 1);
    if (dir === "left") moveFrog(-1, 0);
    if (dir === "right") moveFrog(1, 0);
  });
});

document.getElementById("restartBtn").addEventListener("click", initGame);
document.getElementById("playAgainBtn").addEventListener("click", initGame);
document.getElementById("difficulty").addEventListener("change", initGame);

// Start on load
initGame();
