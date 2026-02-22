import { AssetManager } from "./assets.js";
import { AudioManager } from "./audio.js";
import { Background } from "./entities/Background.js";
import { Bat } from "./entities/Bat.js";
import { ObstaclePair } from "./entities/ObstaclePair.js";
import { intersectsAABB, intersectsAABBTriangle } from "./utils/collision.js";
import { clamp, formatScore, randomRange, resizeCanvasToFit } from "./utils/helpers.js";

const LOGICAL_WIDTH = 480;
const LOGICAL_HEIGHT = 640;
const GROUND_MARGIN = 56;
const BEST_SCORE_KEY = "flappy-bat-best-score";
const HEART_REWARD_SCORE = 10;
const HEART_COLLISION_IMMUNITY_MS = 900;
const HEART_COLLISION_FLAP_SCALE = 0.78;
const POWER_MODE_MUSIC_VOLUME = 0.38;
const DEBUG = new URLSearchParams(window.location.search).get("debug") === "1";
const SHOW_OBSTACLE_HITBOXES = false;

const TUNING = {
  gravity: 1580,
  flapImpulse: -470,
  maxFallSpeed: 680,
  obstacleWidth: 80,
  initialGapSize: 184,
  lateGapSize: 146,
  easyPairs: 5,
  gapTransitionPairs: 8,
  obstacleSpeed: 178,
  spawnIntervalMs: 1450,
  minTopHeight: 92,
  maxTopHeight: 330,
  backgroundSpeed: 38,
};

const canvas = document.getElementById("game-canvas");
const gameFrame = document.getElementById("game-frame");
const scoreValue = document.getElementById("score-value");
const stateTitle = document.getElementById("state-title");
const stateMessage = document.getElementById("state-message");
const resultScore = document.getElementById("result-score");
const bestScore = document.getElementById("best-score");
const centerPanel = document.getElementById("center-panel");
const restartButton = document.getElementById("restart-button");
const topBar = document.getElementById("top-bar");
const titleScreen = document.getElementById("title-screen");
const titleFxCanvas = document.getElementById("title-fx-canvas");
const startGameLink = document.getElementById("start-game-link");
const instructionsLink = document.getElementById("instructions-link");
const instructionsModal = document.getElementById("instructions-modal");
const instructionsClose = document.getElementById("instructions-close");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Missing #game-canvas element");
}
if (!(gameFrame instanceof HTMLElement)) {
  throw new Error("Missing #game-frame element");
}
if (!(topBar instanceof HTMLElement)) {
  throw new Error("Missing #top-bar element");
}
if (!(titleScreen instanceof HTMLElement)) {
  throw new Error("Missing #title-screen element");
}
if (!(titleFxCanvas instanceof HTMLCanvasElement)) {
  throw new Error("Missing #title-fx-canvas element");
}
if (!(centerPanel instanceof HTMLElement)) {
  throw new Error("Missing #center-panel element");
}
if (!(startGameLink instanceof HTMLAnchorElement)) {
  throw new Error("Missing #start-game-link element");
}
if (!(instructionsLink instanceof HTMLAnchorElement)) {
  throw new Error("Missing #instructions-link element");
}
if (!(instructionsModal instanceof HTMLElement)) {
  throw new Error("Missing #instructions-modal element");
}
if (!(instructionsClose instanceof HTMLButtonElement)) {
  throw new Error("Missing #instructions-close element");
}
if (!(restartButton instanceof HTMLButtonElement)) {
  throw new Error("Missing #restart-button element");
}

const ctx = canvas.getContext("2d");
if (!ctx) {
  throw new Error("2D canvas context unavailable");
}
const titleFxCtx = titleFxCanvas.getContext("2d");
if (!titleFxCtx) {
  throw new Error("2D title canvas context unavailable");
}

const assets = new AssetManager();
const audio = new AudioManager();
const background = new Background({
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  scrollSpeed: TUNING.backgroundSpeed,
});
const bat = new Bat({
  x: LOGICAL_WIDTH * 0.31,
  y: LOGICAL_HEIGHT * 0.5,
  width: 66,
  height: 46,
  frameDurationMs: 90,
});

const state = {
  mode: "title",
  score: 0,
  bestScore: loadBestScore(),
  obstacles: [],
  spawnTimerMs: 0,
  obstaclesSpawned: 0,
  heartsUsed: 0,
  collisionImmunityMs: 0,
};
let fullscreenStageActive = null;
const TITLE_LEAF_COLORS = ["#d5863c", "#bf572e", "#d0a050", "#9f582f", "#b3482c"];

const titleFx = {
  width: 0,
  height: 0,
  dpr: 1,
  time: 0,
  leafSpawnMs: randomRange(120, 280),
  leaves: [],
  fireflies: [],
  mouseTime: 0,
  blinkTimer: randomRange(1.8, 4.4),
  blinkProgress: 0,
};

function randomInt(min, max) {
  return Math.floor(randomRange(min, max + 1));
}

function resizeTitleFxCanvas() {
  const bounds = titleFxCanvas.getBoundingClientRect();
  const nextWidth = Math.max(1, Math.round(bounds.width));
  const nextHeight = Math.max(1, Math.round(bounds.height));
  const nextDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));

  if (titleFx.width === nextWidth && titleFx.height === nextHeight && titleFx.dpr === nextDpr) {
    return;
  }

  titleFx.width = nextWidth;
  titleFx.height = nextHeight;
  titleFx.dpr = nextDpr;

  titleFxCanvas.width = Math.round(nextWidth * nextDpr);
  titleFxCanvas.height = Math.round(nextHeight * nextDpr);
  titleFxCtx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
  seedTitleFireflies();
}

function seedTitleFireflies() {
  if (titleFx.width <= 0 || titleFx.height <= 0) {
    return;
  }

  titleFx.fireflies = Array.from({ length: 13 }, () => ({
    x: randomRange(titleFx.width * 0.06, titleFx.width * 0.96),
    y: randomRange(titleFx.height * 0.08, titleFx.height * 0.78),
    size: randomRange(1.4, 3.1),
    phase: randomRange(0, Math.PI * 2),
    speed: randomRange(1.2, 2.9),
    driftX: randomRange(5, 16),
    driftY: randomRange(4, 13),
  }));
}

function spawnTitleLeaf() {
  if (titleFx.width <= 0 || titleFx.height <= 0) {
    return;
  }

  if (titleFx.leaves.length >= 18) {
    return;
  }

  const size = randomRange(7, 15);
  titleFx.leaves.push({
    x: titleFx.width + randomRange(18, 82),
    y: randomRange(titleFx.height * 0.12, titleFx.height * 0.82),
    speed: randomRange(92, 186),
    driftY: randomRange(-26, 26),
    wobbleAmp: randomRange(8, 22),
    wobbleRate: randomRange(2.8, 5.6),
    wobbleOffset: randomRange(0, Math.PI * 2),
    rotation: randomRange(-0.8, 0.8),
    spin: randomRange(-1.8, 1.8),
    alpha: randomRange(0.58, 0.88),
    size,
    color: TITLE_LEAF_COLORS[randomInt(0, TITLE_LEAF_COLORS.length - 1)],
    age: 0,
  });
}

function updateTitleEffects(dt) {
  resizeTitleFxCanvas();
  titleFx.time += dt;

  if (state.mode !== "title") {
    titleFx.leafSpawnMs = randomRange(120, 280);
    titleFx.leaves = [];
    titleFx.mouseTime = 0;
    titleFx.blinkProgress = 0;
    return;
  }

  titleFx.mouseTime += dt;

  titleFx.leafSpawnMs -= dt * 1000;
  if (titleFx.leafSpawnMs <= 0) {
    spawnTitleLeaf();
    titleFx.leafSpawnMs = randomRange(130, 300);
  }

  for (const leaf of titleFx.leaves) {
    leaf.age += dt;
    leaf.x -= leaf.speed * dt;
    leaf.y += leaf.driftY * dt + Math.sin(leaf.age * leaf.wobbleRate + leaf.wobbleOffset) * leaf.wobbleAmp * dt;
    leaf.rotation += leaf.spin * dt;
  }
  titleFx.leaves = titleFx.leaves.filter((leaf) => leaf.x > -42 && leaf.y > -30 && leaf.y < titleFx.height + 30);

  for (const fly of titleFx.fireflies) {
    fly.phase += dt * fly.speed;
    fly.x += Math.sin(titleFx.time * 0.7 + fly.phase) * fly.driftX * dt;
    fly.y += Math.cos(titleFx.time * 0.84 + fly.phase * 0.8) * fly.driftY * dt;

    if (fly.x < -8) fly.x = titleFx.width + 8;
    if (fly.x > titleFx.width + 8) fly.x = -8;
    if (fly.y < 4) fly.y = titleFx.height * 0.72;
    if (fly.y > titleFx.height * 0.9) fly.y = 8;
  }

  if (titleFx.blinkProgress > 0) {
    titleFx.blinkProgress = Math.min(1, titleFx.blinkProgress + dt / 0.24);
    if (titleFx.blinkProgress >= 1) {
      titleFx.blinkProgress = 0;
      titleFx.blinkTimer = randomRange(1.7, 4.2);
    }
  } else {
    titleFx.blinkTimer -= dt;
    if (titleFx.blinkTimer <= 0) {
      titleFx.blinkProgress = 0.001;
    }
  }
}

function drawTitleLeaf(leaf) {
  const sway = Math.sin(leaf.age * leaf.wobbleRate + leaf.wobbleOffset) * 0.24;

  titleFxCtx.save();
  titleFxCtx.translate(leaf.x, leaf.y);
  titleFxCtx.rotate(leaf.rotation + sway);
  titleFxCtx.globalAlpha = leaf.alpha;
  titleFxCtx.fillStyle = leaf.color;
  titleFxCtx.beginPath();
  titleFxCtx.moveTo(0, -leaf.size * 0.72);
  titleFxCtx.quadraticCurveTo(leaf.size * 0.72, -leaf.size * 0.2, leaf.size * 0.56, leaf.size * 0.62);
  titleFxCtx.quadraticCurveTo(0, leaf.size * 0.95, -leaf.size * 0.56, leaf.size * 0.62);
  titleFxCtx.quadraticCurveTo(-leaf.size * 0.72, -leaf.size * 0.2, 0, -leaf.size * 0.72);
  titleFxCtx.fill();
  titleFxCtx.strokeStyle = "rgba(67, 38, 21, 0.36)";
  titleFxCtx.lineWidth = 1;
  titleFxCtx.beginPath();
  titleFxCtx.moveTo(0, -leaf.size * 0.56);
  titleFxCtx.lineTo(0, leaf.size * 0.62);
  titleFxCtx.stroke();
  titleFxCtx.restore();
}

function drawTitleFireflies() {
  titleFxCtx.save();

  for (const fly of titleFx.fireflies) {
    const pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(titleFx.time * 3.4 * fly.speed + fly.phase));
    const core = fly.size * pulse;
    const glow = core * 2.7;

    titleFxCtx.globalAlpha = 0.18 + pulse * 0.48;
    titleFxCtx.fillStyle = "#ffd372";
    titleFxCtx.beginPath();
    titleFxCtx.arc(fly.x, fly.y, glow, 0, Math.PI * 2);
    titleFxCtx.fill();

    titleFxCtx.globalAlpha = 0.34 + pulse * 0.56;
    titleFxCtx.fillStyle = "#fff4c8";
    titleFxCtx.beginPath();
    titleFxCtx.arc(fly.x, fly.y, core, 0, Math.PI * 2);
    titleFxCtx.fill();
  }

  titleFxCtx.restore();
}

function drawTitleLanternFire() {
  const x = titleFx.width * 0.78;
  const y = titleFx.height * 0.63;
  const flicker = 0.78 + Math.sin(titleFx.time * 11.8) * 0.12 + Math.sin(titleFx.time * 7.2 + 1.1) * 0.1;

  titleFxCtx.save();

  const glowRadius = 22 + flicker * 24;
  const glow = titleFxCtx.createRadialGradient(x, y + 8, 2, x, y + 8, glowRadius);
  glow.addColorStop(0, "rgba(255, 226, 148, 0.72)");
  glow.addColorStop(0.45, "rgba(255, 156, 72, 0.42)");
  glow.addColorStop(1, "rgba(255, 115, 36, 0)");
  titleFxCtx.fillStyle = glow;
  titleFxCtx.beginPath();
  titleFxCtx.arc(x, y + 8, glowRadius, 0, Math.PI * 2);
  titleFxCtx.fill();

  titleFxCtx.translate(x, y);
  titleFxCtx.rotate(Math.sin(titleFx.time * 4.6) * 0.05);
  const flameHeight = 22 + flicker * 8;
  titleFxCtx.fillStyle = "rgba(255, 181, 82, 0.95)";
  titleFxCtx.beginPath();
  titleFxCtx.moveTo(0, -flameHeight * 0.58);
  titleFxCtx.bezierCurveTo(flameHeight * 0.22, -flameHeight * 0.18, flameHeight * 0.3, flameHeight * 0.34, 0, flameHeight * 0.52);
  titleFxCtx.bezierCurveTo(-flameHeight * 0.3, flameHeight * 0.34, -flameHeight * 0.22, -flameHeight * 0.18, 0, -flameHeight * 0.58);
  titleFxCtx.fill();

  titleFxCtx.fillStyle = "rgba(255, 245, 210, 0.82)";
  titleFxCtx.beginPath();
  titleFxCtx.ellipse(0, -flameHeight * 0.1, flameHeight * 0.18, flameHeight * 0.24, 0, 0, Math.PI * 2);
  titleFxCtx.fill();

  titleFxCtx.restore();
}

function drawTitleMouse() {
  const cycleDuration = 5.2;
  const runWindow = 0.4;
  const cycleProgress = (titleFx.mouseTime % cycleDuration) / cycleDuration;
  if (cycleProgress > runWindow) {
    return;
  }

  const t = cycleProgress / runWindow;
  const x = -34 + t * (titleFx.width + 72);
  const y = titleFx.height * 0.89 + Math.sin(t * Math.PI * 12) * 1.8;

  titleFxCtx.save();
  titleFxCtx.translate(x, y);

  titleFxCtx.fillStyle = "#f6f0e8";
  titleFxCtx.strokeStyle = "rgba(49, 33, 31, 0.9)";
  titleFxCtx.lineWidth = 1.3;
  titleFxCtx.beginPath();
  titleFxCtx.ellipse(0, 0, 13, 8.5, 0, 0, Math.PI * 2);
  titleFxCtx.fill();
  titleFxCtx.stroke();

  titleFxCtx.fillStyle = "#ffdbe3";
  titleFxCtx.strokeStyle = "rgba(95, 57, 67, 0.74)";
  titleFxCtx.lineWidth = 1;
  titleFxCtx.beginPath();
  titleFxCtx.arc(-5, -8.5, 4.5, 0, Math.PI * 2);
  titleFxCtx.fill();
  titleFxCtx.stroke();

  titleFxCtx.strokeStyle = "rgba(237, 176, 193, 0.95)";
  titleFxCtx.lineWidth = 2.1;
  titleFxCtx.beginPath();
  titleFxCtx.moveTo(11.5, 2.5);
  titleFxCtx.quadraticCurveTo(19, 0, 25, 3);
  titleFxCtx.stroke();

  titleFxCtx.fillStyle = "#120c0b";
  titleFxCtx.beginPath();
  titleFxCtx.arc(4, -1.2, 1.8, 0, Math.PI * 2);
  titleFxCtx.fill();
  titleFxCtx.fillStyle = "#ffffff";
  titleFxCtx.beginPath();
  titleFxCtx.arc(3.5, -1.8, 0.7, 0, Math.PI * 2);
  titleFxCtx.fill();

  titleFxCtx.fillStyle = "rgba(74, 51, 40, 0.9)";
  for (let i = 0; i < 4; i += 1) {
    titleFxCtx.beginPath();
    titleFxCtx.arc(-6 + i * 4, 8.2, 0.9, 0, Math.PI * 2);
    titleFxCtx.fill();
  }

  titleFxCtx.restore();
}

function drawTitleBlink() {
  if (titleFx.blinkProgress <= 0) {
    return;
  }

  const amount = Math.sin(Math.PI * clamp(titleFx.blinkProgress, 0, 1));
  if (amount <= 0.03) {
    return;
  }

  const leftEyeX = titleFx.width * 0.478;
  const leftEyeY = titleFx.height * 0.688;
  const rightEyeX = titleFx.width * 0.562;
  const rightEyeY = titleFx.height * 0.679;

  titleFxCtx.save();
  titleFxCtx.fillStyle = "rgba(33, 24, 41, 0.9)";

  const drawLid = (x, y, width, baseHeight, tilt) => {
    titleFxCtx.save();
    titleFxCtx.translate(x, y);
    titleFxCtx.rotate(tilt);
    titleFxCtx.beginPath();
    titleFxCtx.ellipse(0, 0, width * 0.5, Math.max(1.2, baseHeight * amount), 0, 0, Math.PI * 2);
    titleFxCtx.fill();
    titleFxCtx.restore();
  };

  drawLid(leftEyeX, leftEyeY, 35, 6.2, 0.08);
  drawLid(rightEyeX, rightEyeY, 31, 5.7, -0.08);

  titleFxCtx.restore();
}

function drawTitleEffects() {
  resizeTitleFxCanvas();
  titleFxCtx.clearRect(0, 0, titleFx.width, titleFx.height);

  if (state.mode !== "title") {
    return;
  }

  drawTitleFireflies();

  for (const leaf of titleFx.leaves) {
    drawTitleLeaf(leaf);
  }

  drawTitleLanternFire();
  drawTitleMouse();
  drawTitleBlink();
}

function isMobileFullscreenPreferred() {
  if (typeof window.matchMedia === "function") {
    if (window.matchMedia("(pointer: coarse)").matches) {
      return true;
    }

    if (window.matchMedia("(any-pointer: coarse)").matches && !window.matchMedia("(hover: hover)").matches) {
      return true;
    }
  }

  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function loadBestScore() {
  const raw = localStorage.getItem(BEST_SCORE_KEY);
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
}

function saveBestScore(value) {
  localStorage.setItem(BEST_SCORE_KEY, String(value));
}

function isInstructionsOpen() {
  return !instructionsModal.classList.contains("hidden");
}

function openInstructions() {
  instructionsModal.classList.remove("hidden");
}

function closeInstructions() {
  instructionsModal.classList.add("hidden");
}

function resetRunState() {
  state.score = 0;
  state.obstacles = [];
  state.spawnTimerMs = 0;
  state.obstaclesSpawned = 0;
  state.heartsUsed = 0;
  state.collisionImmunityMs = 0;
  bat.reset();
}

function startGameFromTitle() {
  if (state.mode !== "title" || isInstructionsOpen()) {
    return;
  }

  closeInstructions();
  resetRunState();
  audio.unlock();
  startPlaying();
  bat.flap(TUNING.flapImpulse);
  audio.playFlap();
}

function resetRound() {
  state.mode = "ready";
  resetRunState();
  closeInstructions();
  updateUi();
}

function startPlaying() {
  state.mode = "playing";
  state.spawnTimerMs = TUNING.spawnIntervalMs * 0.35;
  state.obstaclesSpawned = 0;
  updateUi();
}

function setGameOver() {
  if (state.mode !== "playing") {
    return;
  }

  state.mode = "gameover";
  audio.playHit();

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }

  updateUi();
}

function flapAction() {
  if (state.mode === "title" || isInstructionsOpen()) {
    return;
  }

  audio.unlock();

  if (state.mode === "ready") {
    startPlaying();
  }

  if (state.mode === "playing") {
    bat.flap(TUNING.flapImpulse);
    audio.playFlap();
  }
}

function restartAction() {
  resetRound();
}

function getCurrentGapSize() {
  const transition = Math.max(1, TUNING.gapTransitionPairs);
  const progress = clamp((state.obstaclesSpawned - TUNING.easyPairs) / transition, 0, 1);
  return TUNING.initialGapSize + (TUNING.lateGapSize - TUNING.initialGapSize) * progress;
}

function spawnObstaclePair() {
  const gapSize = getCurrentGapSize();
  const minTopHeight = TUNING.minTopHeight;
  const maxAllowedTop = LOGICAL_HEIGHT - GROUND_MARGIN - gapSize - 92;
  const maxTopHeight = Math.max(minTopHeight + 1, Math.min(TUNING.maxTopHeight, maxAllowedTop));
  const topHeight = randomRange(minTopHeight, maxTopHeight);

  state.obstacles.push(
    new ObstaclePair({
      x: LOGICAL_WIDTH + 18,
      width: TUNING.obstacleWidth,
      gapSize,
      topHeight,
      speed: TUNING.obstacleSpeed,
      canvasHeight: LOGICAL_HEIGHT,
      groundMargin: GROUND_MARGIN,
    }),
  );
  state.obstaclesSpawned += 1;
}

function awardScorePoint() {
  const previousScore = state.score;
  state.score += 1;
  audio.playScore();

  const previousHeartCount = Math.floor(Math.max(0, previousScore) / HEART_REWARD_SCORE);
  const currentHeartCount = Math.floor(Math.max(0, state.score) / HEART_REWARD_SCORE);
  if (currentHeartCount > previousHeartCount) {
    audio.playPowerup();
  }
}

function updateObstacles(dt) {
  state.spawnTimerMs += dt * 1000;
  while (state.spawnTimerMs >= TUNING.spawnIntervalMs) {
    state.spawnTimerMs -= TUNING.spawnIntervalMs;
    spawnObstaclePair();
  }

  for (const obstacle of state.obstacles) {
    obstacle.update(dt);

    if (obstacle.markScoredIfPassed(bat.x)) {
      awardScorePoint();
    }
  }

  state.obstacles = state.obstacles.filter((obstacle) => !obstacle.isOffScreen());
}

function batGroundedY() {
  const hitbox = bat.getHitbox();
  const groundY = LOGICAL_HEIGHT - GROUND_MARGIN;
  const delta = (bat.height - hitbox.h) * 0.5;
  return groundY - hitbox.h * 0.5 - delta;
}

function checkCollision() {
  const batBox = bat.getHitbox();
  const groundY = LOGICAL_HEIGHT - GROUND_MARGIN;

  if (batBox.y + batBox.h >= groundY) {
    return true;
  }

  for (const obstacle of state.obstacles) {
    const topHitbox = obstacle.getTopHitbox();
    const bottomBodyHitbox = obstacle.getBottomHitbox();
    const bottomCapTriangle = obstacle.getBottomCapTriangle();

    if (
      intersectsAABB(batBox, topHitbox) ||
      intersectsAABB(batBox, bottomBodyHitbox) ||
      intersectsAABBTriangle(batBox, bottomCapTriangle)
    ) {
      return true;
    }
  }

  return false;
}

function getActiveHeartCount() {
  const heartsEarned = Math.floor(Math.max(0, state.score) / HEART_REWARD_SCORE);
  return Math.max(0, heartsEarned - state.heartsUsed);
}

function isPowerModeActive() {
  return state.mode !== "title" && getActiveHeartCount() > 0;
}

function absorbCollisionWithHeart() {
  if (getActiveHeartCount() <= 0) {
    return;
  }

  state.heartsUsed += 1;
  state.collisionImmunityMs = HEART_COLLISION_IMMUNITY_MS;

  const floorY = batGroundedY();
  const minSafeY = floorY - bat.height * 0.18;
  if (bat.y > minSafeY) {
    bat.y = minSafeY;
  }

  bat.flap(TUNING.flapImpulse * HEART_COLLISION_FLAP_SCALE);
  audio.playHit();
}

function update(dt) {
  updateTitleEffects(dt);
  background.update(dt);

  if (state.mode === "title") {
    bat.update(dt, {
      gravity: TUNING.gravity * 0.3,
      maxFallSpeed: TUNING.maxFallSpeed,
      isPlaying: false,
    });
    return;
  }

  if (state.mode === "ready") {
    bat.update(dt, {
      gravity: TUNING.gravity * 0.3,
      maxFallSpeed: TUNING.maxFallSpeed,
      isPlaying: false,
    });
    return;
  }

  if (state.mode === "playing") {
    state.collisionImmunityMs = Math.max(0, state.collisionImmunityMs - dt * 1000);

    bat.update(dt, {
      gravity: TUNING.gravity,
      maxFallSpeed: TUNING.maxFallSpeed,
      isPlaying: true,
    });

    bat.y = clamp(bat.y, bat.height * 0.38, LOGICAL_HEIGHT + bat.height);

    updateObstacles(dt);

    if (state.collisionImmunityMs <= 0 && checkCollision()) {
      if (getActiveHeartCount() > 0) {
        absorbCollisionWithHeart();
      } else {
        setGameOver();
      }
    }

    return;
  }

  if (state.mode === "gameover") {
    bat.update(dt, {
      gravity: TUNING.gravity,
      maxFallSpeed: TUNING.maxFallSpeed,
      isPlaying: true,
    });

    const floorY = batGroundedY();
    if (bat.y >= floorY) {
      bat.y = floorY;
      bat.setGroundedPose();
    }
  }
}

function drawGround() {
  const y = LOGICAL_HEIGHT - GROUND_MARGIN;

  const groundGradient = ctx.createLinearGradient(0, y, 0, LOGICAL_HEIGHT);
  groundGradient.addColorStop(0, "#6b4b2f");
  groundGradient.addColorStop(1, "#4a301f");
  ctx.fillStyle = groundGradient;
  ctx.fillRect(0, y, LOGICAL_WIDTH, GROUND_MARGIN);

  ctx.strokeStyle = "rgba(255, 228, 171, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y + 1);
  ctx.lineTo(LOGICAL_WIDTH, y + 1);
  ctx.stroke();
}

function getRewardHudState() {
  if (state.mode === "title") {
    return {
      coinsVisible: false,
      coinCount: 0,
      heartVisible: false,
      heartCount: 0,
    };
  }

  const heartCount = getActiveHeartCount();
  const coinCount = state.score % HEART_REWARD_SCORE;
  const heartVisible = heartCount > 0;
  const coinsVisible = coinCount > 0;
  return {
    coinsVisible,
    coinCount,
    heartVisible,
    heartCount,
  };
}

function drawCoinToken(x, y, size) {
  const radiusX = size * 0.5;
  const radiusY = size * 0.29;
  const thickness = size * 0.22;

  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(41, 25, 7, 0.28)";
  ctx.beginPath();
  ctx.ellipse(2, thickness + radiusY + 2, radiusX * 0.82, radiusY * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  const sideGradient = ctx.createLinearGradient(0, -radiusY, 0, thickness + radiusY);
  sideGradient.addColorStop(0, "#f2be5d");
  sideGradient.addColorStop(1, "#b86f1f");
  ctx.fillStyle = sideGradient;
  ctx.fillRect(-radiusX, -radiusY * 0.05, radiusX * 2, thickness);
  ctx.beginPath();
  ctx.ellipse(0, thickness, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  const faceGradient = ctx.createLinearGradient(-radiusX, -radiusY, radiusX, radiusY);
  faceGradient.addColorStop(0, "#fff6c5");
  faceGradient.addColorStop(0.52, "#ffd36b");
  faceGradient.addColorStop(1, "#efa629");
  ctx.fillStyle = faceGradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(157, 94, 23, 0.9)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 242, 194, 0.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-radiusX * 0.14, -radiusY * 0.08, radiusX * 0.58, radiusY * 0.56, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function traceHeartPath(size) {
  const unit = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, unit * 0.96);
  ctx.bezierCurveTo(-unit * 1.04, unit * 0.15, -unit * 1.04, -unit * 0.7, -unit * 0.34, -unit * 0.72);
  ctx.bezierCurveTo(-unit * 0.06, -unit * 0.72, 0, -unit * 0.5, 0, -unit * 0.3);
  ctx.bezierCurveTo(0, -unit * 0.5, unit * 0.06, -unit * 0.72, unit * 0.34, -unit * 0.72);
  ctx.bezierCurveTo(unit * 1.04, -unit * 0.7, unit * 1.04, unit * 0.15, 0, unit * 0.96);
  ctx.closePath();
}

function drawHeartToken(x, y, size) {
  const unit = size * 0.5;

  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = "rgba(63, 13, 43, 0.3)";
  ctx.beginPath();
  ctx.ellipse(2, unit * 1.05, unit * 0.92, unit * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  const heartGradient = ctx.createLinearGradient(-unit, -unit, unit, unit);
  heartGradient.addColorStop(0, "#ffe0f5");
  heartGradient.addColorStop(0.5, "#ff8ad0");
  heartGradient.addColorStop(1, "#d33797");
  ctx.fillStyle = heartGradient;
  traceHeartPath(size);
  ctx.fill();

  const highlight = ctx.createLinearGradient(-unit * 0.76, -unit * 0.76, 0, 0);
  highlight.addColorStop(0, "rgba(255, 255, 255, 0.78)");
  highlight.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.ellipse(-unit * 0.34, -unit * 0.3, unit * 0.38, unit * 0.2, -0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(154, 32, 97, 0.88)";
  ctx.lineWidth = 1.12;
  traceHeartPath(size);
  ctx.stroke();

  ctx.restore();
}

function drawRewardHud() {
  const rewardHud = getRewardHudState();
  if (!rewardHud.coinsVisible && !rewardHud.heartVisible) {
    return;
  }

  if (rewardHud.coinsVisible) {
    const coinSize = 20;
    const coinGap = 8;
    const x = 30;
    const topY = 84;
    for (let i = 0; i < rewardHud.coinCount; i += 1) {
      drawCoinToken(x, topY + i * (coinSize + coinGap), coinSize);
    }
  }

  if (rewardHud.heartVisible) {
    const heartSize = 22;
    const heartGap = 8;
    const heartX = LOGICAL_WIDTH - 36;
    const heartTopY = 98;
    const heartsToDraw = Math.min(rewardHud.heartCount, 12);
    for (let i = 0; i < heartsToDraw; i += 1) {
      drawHeartToken(heartX, heartTopY + i * (heartSize + heartGap), heartSize);
    }
  }
}

function drawDebug() {
  if (!DEBUG) {
    return;
  }

  const batBox = bat.getHitbox();
  ctx.strokeStyle = "rgba(0, 255, 255, 0.92)";
  ctx.lineWidth = 1;
  ctx.strokeRect(batBox.x, batBox.y, batBox.w, batBox.h);
}

function drawObstacleHitboxes() {
  if (!SHOW_OBSTACLE_HITBOXES) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = "rgba(255, 118, 118, 0.62)";
  ctx.lineWidth = 1.5;

  for (const obstacle of state.obstacles) {
    const top = obstacle.getTopHitbox();
    const bottom = obstacle.getBottomHitbox();
    const bottomCap = obstacle.getBottomCapTriangle();

    ctx.strokeRect(top.x, top.y, top.w, top.h);
    ctx.strokeRect(bottom.x, bottom.y, bottom.w, bottom.h);

    if (bottomCap) {
      ctx.beginPath();
      ctx.moveTo(bottomCap.a.x, bottomCap.a.y);
      ctx.lineTo(bottomCap.b.x, bottomCap.b.y);
      ctx.lineTo(bottomCap.c.x, bottomCap.c.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  background.draw(ctx, assets);

  for (const obstacle of state.obstacles) {
    obstacle.draw(ctx, assets);
  }

  drawObstacleHitboxes();
  drawGround();
  bat.draw(ctx, assets, { powerMode: isPowerModeActive() });
  drawRewardHud();
  drawDebug();
}

function applyStageLayout(fullscreenStage) {
  if (fullscreenStageActive === fullscreenStage) {
    return;
  }

  fullscreenStageActive = fullscreenStage;
  document.body.classList.toggle("fullscreen-stage", fullscreenStage);
  resize();
}

function updateUi() {
  const shouldUseFullscreenStage = isMobileFullscreenPreferred();
  applyStageLayout(shouldUseFullscreenStage);

  scoreValue.textContent = formatScore(state.score);
  bestScore.textContent = `Best: ${formatScore(state.bestScore)}`;

  if (state.mode === "title") {
    audio.playLoop("title");
    audio.stopLoop("gameplay");
    audio.stopLoop("power_mode");
    topBar.classList.add("hidden");
    titleScreen.classList.remove("hidden");
    centerPanel.classList.add("hidden");
    return;
  }

  audio.stopLoop("title");
  if (isPowerModeActive()) {
    audio.stopLoop("gameplay");
    audio.playLoop("power_mode", POWER_MODE_MUSIC_VOLUME);
  } else {
    audio.stopLoop("power_mode");
    audio.playLoop("gameplay");
  }
  topBar.classList.remove("hidden");
  titleScreen.classList.add("hidden");
  centerPanel.classList.remove("hidden");

  if (state.mode === "ready") {
    topBar.classList.add("hidden");
    stateTitle.textContent = "Flappy Bat";
    stateMessage.textContent = "Tap, click, or press Space to start";
    resultScore.textContent = "";
    restartButton.classList.add("hidden");
    centerPanel.classList.remove("playing");
    return;
  }

  if (state.mode === "playing") {
    centerPanel.classList.add("playing");
    return;
  }

  stateTitle.textContent = "Tea Break!";
  stateMessage.textContent = "Press R or tap Restart to fly again";
  resultScore.textContent = `Score: ${formatScore(state.score)}`;
  restartButton.classList.remove("hidden");
  centerPanel.classList.remove("playing");
}

function registerInputHandlers() {
  const triggerStartFromMenu = (event) => {
    event.preventDefault();
    event.stopPropagation();
    startGameFromTitle();
  };

  const triggerInstructionsFromMenu = (event) => {
    event.preventDefault();
    event.stopPropagation();
    openInstructions();
  };

  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape" && isInstructionsOpen()) {
      event.preventDefault();
      closeInstructions();
      return;
    }

    if (state.mode === "title") {
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      flapAction();
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "r" || event.code === "Enter") {
      event.preventDefault();
      if (state.mode === "gameover" || state.mode === "ready") {
        restartAction();
      }
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (state.mode === "title" || isInstructionsOpen()) {
      return;
    }

    if (!event.isPrimary) {
      return;
    }

    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    event.preventDefault();
    flapAction();
  }, { passive: false });

  if (!window.PointerEvent) {
    canvas.addEventListener("touchstart", (event) => {
      if (state.mode === "title" || isInstructionsOpen()) {
        return;
      }

      event.preventDefault();
      flapAction();
    }, { passive: false });
  }

  startGameLink.addEventListener("pointerdown", triggerStartFromMenu, { passive: false });
  startGameLink.addEventListener("click", triggerStartFromMenu);

  instructionsLink.addEventListener("pointerdown", triggerInstructionsFromMenu, { passive: false });
  instructionsLink.addEventListener("click", triggerInstructionsFromMenu);

  instructionsClose.addEventListener("click", (event) => {
    event.stopPropagation();
    closeInstructions();
  });

  restartButton.addEventListener("click", (event) => {
    event.stopPropagation();
    restartAction();
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      // PWA support is optional, so registration failures are non-fatal.
    });
  });
}

function resize() {
  resizeCanvasToFit(canvas, ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  resizeTitleFxCanvas();
  render();
  drawTitleEffects();
}

function frame(timestamp) {
  if (!frame.lastTime) {
    frame.lastTime = timestamp;
  }

  const dt = Math.min((timestamp - frame.lastTime) / 1000, 0.034);
  frame.lastTime = timestamp;

  update(dt);
  render();
  updateUi();
  drawTitleEffects();

  requestAnimationFrame(frame);
}

window.render_game_to_text = () => {
  const rewardHud = getRewardHudState();
  const payload = {
    coordinateSystem: "origin top-left, +x right, +y down",
    mode: state.mode,
    score: state.score,
    bestScore: state.bestScore,
    bat: {
      x: Number(bat.x.toFixed(2)),
      y: Number(bat.y.toFixed(2)),
      vy: Number(bat.velocityY.toFixed(2)),
      rotation: Number(bat.rotation.toFixed(3)),
      hitbox: bat.getHitbox(),
    },
    obstacles: state.obstacles.map((obstacle) => ({
      x: Number(obstacle.x.toFixed(2)),
      width: obstacle.width,
      topHeight: Number(obstacle.topHeight.toFixed(2)),
      bottomY: Number(obstacle.bottomY.toFixed(2)),
      scored: obstacle.scored,
    })),
    wind: {
      leafCount: background.getLeafCount(),
      gustActive: background.isGustActive(),
    },
    difficulty: {
      obstaclesSpawned: state.obstaclesSpawned,
      currentGapSize: Number(getCurrentGapSize().toFixed(2)),
    },
    titleFx: {
      leafCount: titleFx.leaves.length,
      fireflyCount: titleFx.fireflies.length,
      blinkActive: titleFx.blinkProgress > 0,
    },
    ui: {
      titleVisible: state.mode === "title",
      instructionsOpen: isInstructionsOpen(),
      coinsVisible: rewardHud.coinsVisible,
      coinCount: rewardHud.coinCount,
      heartVisible: rewardHud.heartVisible,
      heartCount: rewardHud.heartCount,
      heartsUsed: state.heartsUsed,
      collisionImmunityMs: Number(state.collisionImmunityMs.toFixed(1)),
      powerModeActive: isPowerModeActive(),
    },
  };

  return JSON.stringify(payload);
};

window.advanceTime = (ms = 16.67) => {
  const safeMs = Math.max(1, ms);
  const steps = Math.max(1, Math.round(safeMs / (1000 / 60)));
  const dt = safeMs / 1000 / steps;

  for (let i = 0; i < steps; i += 1) {
    update(dt);
  }

  render();
  updateUi();
  drawTitleEffects();
};

if (DEBUG) {
  window.setDebugScore = (nextScore = 0) => {
    const safeScore = Math.max(0, Math.floor(Number(nextScore) || 0));
    const previousHeartCount = Math.floor(state.score / HEART_REWARD_SCORE);
    const nextHeartCount = Math.floor(safeScore / HEART_REWARD_SCORE);
    state.score = safeScore;
    state.heartsUsed = Math.min(state.heartsUsed, nextHeartCount);
    state.collisionImmunityMs = 0;

    if (nextHeartCount > previousHeartCount) {
      audio.playPowerup();
    }

    render();
    updateUi();
    drawTitleEffects();
    return window.render_game_to_text();
  };
}

async function boot() {
  resize();
  registerInputHandlers();
  registerServiceWorker();
  updateUi();
  render();
  drawTitleEffects();

  const unlockOnFirstInteraction = () => {
    audio.unlock();
    window.removeEventListener("pointerdown", unlockOnFirstInteraction);
    window.removeEventListener("keydown", unlockOnFirstInteraction);
  };
  window.addEventListener("pointerdown", unlockOnFirstInteraction, { once: true, passive: true });
  window.addEventListener("keydown", unlockOnFirstInteraction, { once: true });

  await assets.loadAll();
  render();
  drawTitleEffects();

  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);
}

boot();
