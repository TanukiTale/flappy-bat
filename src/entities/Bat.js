import { clamp } from "../utils/helpers.js";

export class Bat {
  constructor({ x, y, width = 64, height = 46, frameDurationMs = 90 }) {
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.frameDurationMs = frameDurationMs;
    this.baseFrameKeys = ["bat_up", "bat_mid", "bat_down"];
    this.powerFrameKeys = ["bat_armor_up", "bat_armor_mid", "bat_armor_down"];
    this.frameKeys = this.baseFrameKeys;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.hoverTime = 0;
    this.velocityY = 0;
    this.rotation = 0;
    this.grounded = false;
    this.crashFrameKey = "bat_crash";
    this.powerMode = false;
    this.powerModeDrawScale = 1.2;
  }

  reset() {
    this.x = this.startX;
    this.y = this.startY;
    this.velocityY = 0;
    this.rotation = 0;
    this.frameIndex = 0;
    this.frameTimer = 0;
    this.hoverTime = 0;
    this.grounded = false;
  }

  flap(impulse) {
    this.grounded = false;
    this.velocityY = impulse;
    this.rotation = -0.4;
  }

  setPowerMode(active) {
    const nextPowerMode = Boolean(active);
    if (this.powerMode === nextPowerMode) {
      return;
    }

    this.powerMode = nextPowerMode;
    this.frameKeys = this.powerMode ? this.powerFrameKeys : this.baseFrameKeys;
    this.frameIndex = clamp(this.frameIndex, 0, this.frameKeys.length - 1);
  }

  setGroundedPose() {
    this.grounded = true;
    this.frameIndex = this.frameKeys.length - 1;
    this.frameTimer = 0;
    this.velocityY = 0;
    this.rotation = 0;
  }

  update(dt, { gravity, maxFallSpeed, isPlaying }) {
    if (!this.grounded) {
      this.frameTimer += dt * 1000;
      if (this.frameTimer >= this.frameDurationMs) {
        this.frameTimer = 0;
        this.frameIndex = (this.frameIndex + 1) % this.frameKeys.length;
      }
    }

    if (this.grounded) {
      this.velocityY = 0;
      this.rotation = 0;
      return;
    }

    if (isPlaying) {
      this.velocityY = clamp(this.velocityY + gravity * dt, -900, maxFallSpeed);
      this.y += this.velocityY * dt;
      this.rotation = clamp(this.velocityY / 620, -0.55, 1.15);
      return;
    }

    this.hoverTime += dt;
    this.y = this.startY + Math.sin(this.hoverTime * 4) * 7;
    this.rotation = Math.sin(this.hoverTime * 3) * 0.08;
    this.velocityY = 0;
  }

  draw(ctx, assets, { powerMode = false } = {}) {
    this.setPowerMode(powerMode);

    const spriteKey = this.frameKeys[this.frameIndex];
    let sprite = assets.getImage(spriteKey);
    if (!sprite) {
      sprite = assets.getImage(this.baseFrameKeys[this.frameIndex]) || null;
    }
    const crashSprite = this.grounded ? assets.getImage(this.crashFrameKey) : null;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    if (crashSprite) {
      this.drawCrashSprite(ctx, crashSprite);
    } else if (sprite) {
      const drawScale = this.powerMode ? this.powerModeDrawScale : 1;
      const drawWidth = this.width * drawScale;
      const drawHeight = this.height * drawScale;
      ctx.drawImage(sprite, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    } else {
      this.drawPlaceholder(ctx);
    }

    ctx.restore();
  }

  drawPlaceholder(ctx) {
    ctx.fillStyle = "#4e342f";
    ctx.beginPath();
    ctx.ellipse(0, 0, this.width * 0.38, this.height * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6f4d46";
    ctx.beginPath();
    ctx.moveTo(-this.width * 0.1, -this.height * 0.08);
    ctx.quadraticCurveTo(-this.width * 0.62, -this.height * 0.6, -this.width * 0.34, this.height * 0.02);
    ctx.quadraticCurveTo(-this.width * 0.18, this.height * 0.18, -this.width * 0.02, this.height * 0.04);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(this.width * 0.1, -this.height * 0.08);
    ctx.quadraticCurveTo(this.width * 0.62, -this.height * 0.6, this.width * 0.34, this.height * 0.02);
    ctx.quadraticCurveTo(this.width * 0.18, this.height * 0.18, this.width * 0.02, this.height * 0.04);
    ctx.fill();

    ctx.fillStyle = "#f5e6cf";
    ctx.beginPath();
    ctx.arc(this.width * 0.16, -this.height * 0.06, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCrashSprite(ctx, sprite) {
    const crashHeight = this.height * 2.1;
    const aspect = sprite.width > 0 && sprite.height > 0 ? sprite.width / sprite.height : 1;
    const crashWidth = crashHeight * aspect;
    const drawY = -crashHeight + this.height / 2;

    ctx.drawImage(sprite, -crashWidth / 2, drawY, crashWidth, crashHeight);
  }

  getHitbox() {
    const shrinkX = this.width * 0.23;
    const shrinkY = this.height * 0.24;

    return {
      x: this.x - this.width / 2 + shrinkX / 2,
      y: this.y - this.height / 2 + shrinkY / 2,
      w: this.width - shrinkX,
      h: this.height - shrinkY,
    };
  }
}
