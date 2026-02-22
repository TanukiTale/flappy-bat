export class ObstaclePair {
  constructor({ x, width, gapSize, topHeight, speed, canvasHeight, groundMargin }) {
    this.x = x;
    this.width = width;
    this.gapSize = gapSize;
    this.topHeight = topHeight;
    this.speed = speed;
    this.canvasHeight = canvasHeight;
    this.groundMargin = groundMargin;
    this.bottomY = this.topHeight + this.gapSize;
    this.bottomHeight = Math.max(0, this.canvasHeight - this.bottomY - this.groundMargin);
    this.scored = false;
  }

  getBottomCapHeight() {
    if (this.bottomHeight <= 0) {
      return 0;
    }

    return Math.max(0, Math.min(56, this.bottomHeight * 0.28));
  }

  getCollisionInsetX() {
    return Math.max(6, this.width * 0.17);
  }

  getCollisionX() {
    return this.x + this.getCollisionInsetX();
  }

  getCollisionWidth() {
    return Math.max(12, this.width - this.getCollisionInsetX() * 2);
  }

  update(dt) {
    this.x -= this.speed * dt;
  }

  isOffScreen() {
    return this.x + this.width < 0;
  }

  markScoredIfPassed(playerX) {
    if (!this.scored && playerX > this.x + this.width) {
      this.scored = true;
      return true;
    }
    return false;
  }

  getTopHitbox() {
    return {
      x: this.getCollisionX(),
      y: 0,
      w: this.getCollisionWidth(),
      h: this.topHeight,
    };
  }

  getBottomHitbox() {
    const capHeight = this.getBottomCapHeight();
    return {
      x: this.getCollisionX(),
      y: this.bottomY + capHeight,
      w: this.getCollisionWidth(),
      h: Math.max(0, this.bottomHeight - capHeight),
    };
  }

  getBottomCapTriangle() {
    const capHeight = this.getBottomCapHeight();
    if (capHeight <= 0) {
      return null;
    }

    const collisionX = this.getCollisionX();
    const collisionWidth = this.getCollisionWidth();

    return {
      a: { x: collisionX + collisionWidth * 0.5, y: this.bottomY },
      b: { x: collisionX, y: this.bottomY + capHeight },
      c: { x: collisionX + collisionWidth, y: this.bottomY + capHeight },
    };
  }

  draw(ctx, assets) {
    const topSprite = assets.getImage("obstacle_spider");
    const bottomSprite = assets.getImage("obstacle_barn");

    if (topSprite) {
      ctx.drawImage(topSprite, this.x, 0, this.width, this.topHeight);
    } else {
      this.drawTopPlaceholder(ctx);
    }

    if (bottomSprite) {
      ctx.drawImage(bottomSprite, this.x, this.bottomY, this.width, this.bottomHeight);
    } else {
      this.drawBottomPlaceholder(ctx);
    }
  }

  drawTopPlaceholder(ctx) {
    const centerX = this.x + this.width * 0.5;
    const spiderY = Math.max(22, this.topHeight - 24);

    ctx.strokeStyle = "#e7dfd0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, spiderY - 10);
    ctx.stroke();

    ctx.fillStyle = "#43292a";
    ctx.beginPath();
    ctx.arc(centerX, spiderY, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#2f1d1d";
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(centerX + i * 4, spiderY + 2);
      ctx.lineTo(centerX + i * 11 + (i === 0 ? 6 : 0), spiderY + 10);
      ctx.stroke();
    }
  }

  drawBottomPlaceholder(ctx) {
    ctx.fillStyle = "#8f4d2f";
    ctx.fillRect(this.x, this.bottomY, this.width, this.bottomHeight);

    ctx.fillStyle = "#6e341f";
    ctx.beginPath();
    ctx.moveTo(this.x - 2, this.bottomY + 18);
    ctx.lineTo(this.x + this.width * 0.5, this.bottomY - 8);
    ctx.lineTo(this.x + this.width + 2, this.bottomY + 18);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 222, 167, 0.25)";
    ctx.lineWidth = 1;
    for (let y = this.bottomY + 24; y < this.bottomY + this.bottomHeight; y += 16) {
      ctx.beginPath();
      ctx.moveTo(this.x + 4, y);
      ctx.lineTo(this.x + this.width - 4, y);
      ctx.stroke();
    }
  }
}
