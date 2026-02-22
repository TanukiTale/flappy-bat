function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function randomInt(min, max) {
  return Math.floor(randomRange(min, max + 1));
}

export class Background {
  constructor({ width, height, scrollSpeed = 34 }) {
    this.width = width;
    this.height = height;
    this.scrollSpeed = scrollSpeed;
    this.offset = 0;
    this.clouds = [
      { x: 60, y: 130, r: 34, drift: 0.18 },
      { x: 220, y: 88, r: 28, drift: 0.14 },
      { x: 360, y: 160, r: 40, drift: 0.2 },
    ];

    this.leafPalette = ["#d88b38", "#c9582b", "#c9a14f", "#9a5f2f", "#b55032"];
    this.leaves = [];
    this.maxLeaves = 30;
    this.gust = {
      active: false,
      spawnTimerMs: 0,
      leavesRemaining: 0,
      spawnGapMs: 52,
      nextGustMs: randomRange(140, 700),
    };
  }

  update(dt) {
    this.offset = (this.offset + this.scrollSpeed * dt) % this.width;
    this.updateLeaves(dt);
  }

  draw(ctx, assets) {
    const skyLoop = assets.getImage("sky_loop");

    if (skyLoop) {
      this.drawSkyLoop(ctx, skyLoop);
    } else {
      this.drawFallback(ctx);
    }

    this.drawLeaves(ctx);
  }

  drawSkyLoop(ctx, image) {
    let drawX = -this.offset;
    const tileWidth = this.width;

    while (drawX < this.width) {
      ctx.drawImage(image, drawX, 0, tileWidth, this.height);
      drawX += tileWidth;
    }
  }

  drawFallback(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, "#edc58f");
    gradient.addColorStop(0.42, "#5f7998");
    gradient.addColorStop(1, "#24364b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = "rgba(255, 242, 193, 0.85)";
    ctx.beginPath();
    ctx.arc(this.width * 0.76, this.height * 0.18, 34, 0, Math.PI * 2);
    ctx.fill();

    for (const cloud of this.clouds) {
      const wrapWidth = this.width + 180;
      const driftX = (cloud.x - this.offset * cloud.drift) % wrapWidth;
      const x = driftX < -90 ? driftX + wrapWidth : driftX;
      this.drawCloud(ctx, x, cloud.y, cloud.r);
    }

    ctx.fillStyle = "rgba(36, 62, 47, 0.44)";
    ctx.beginPath();
    ctx.moveTo(0, this.height * 0.74);
    ctx.quadraticCurveTo(this.width * 0.18, this.height * 0.68, this.width * 0.34, this.height * 0.74);
    ctx.quadraticCurveTo(this.width * 0.52, this.height * 0.66, this.width * 0.74, this.height * 0.73);
    ctx.quadraticCurveTo(this.width * 0.88, this.height * 0.67, this.width, this.height * 0.7);
    ctx.lineTo(this.width, this.height);
    ctx.lineTo(0, this.height);
    ctx.closePath();
    ctx.fill();
  }

  drawCloud(ctx, x, y, radius) {
    ctx.fillStyle = "rgba(255, 241, 221, 0.32)";
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.56, 0, Math.PI * 2);
    ctx.arc(x + radius * 0.58, y - radius * 0.13, radius * 0.48, 0, Math.PI * 2);
    ctx.arc(x + radius * 1.08, y, radius * 0.42, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  updateLeaves(dt) {
    const elapsedMs = dt * 1000;
    this.gust.nextGustMs -= elapsedMs;

    if (!this.gust.active && this.gust.nextGustMs <= 0) {
      this.gust.active = true;
      this.gust.leavesRemaining = randomInt(7, 14);
      this.gust.spawnTimerMs = 0;
      this.gust.spawnGapMs = randomRange(30, 78);
    }

    if (this.gust.active) {
      this.gust.spawnTimerMs += elapsedMs;

      while (this.gust.spawnTimerMs >= this.gust.spawnGapMs && this.gust.leavesRemaining > 0) {
        this.gust.spawnTimerMs -= this.gust.spawnGapMs;
        this.gust.spawnGapMs = randomRange(28, 74);
        this.spawnLeaf();
        this.gust.leavesRemaining -= 1;
      }

      if (this.gust.leavesRemaining <= 0) {
        this.gust.active = false;
        this.gust.nextGustMs = randomRange(900, 2400);
      }
    }

    for (const leaf of this.leaves) {
      leaf.age += dt;
      leaf.x -= leaf.speed * dt;
      leaf.y += leaf.driftY * dt + Math.sin(leaf.age * leaf.wobbleRate + leaf.wobbleOffset) * leaf.wobbleAmp * dt;
      leaf.rotation += leaf.spin * dt;
    }

    this.leaves = this.leaves.filter((leaf) => {
      return leaf.x > -50 && leaf.y > -65 && leaf.y < this.height + 65;
    });
  }

  spawnLeaf() {
    if (this.leaves.length >= this.maxLeaves) {
      return;
    }

    const size = randomRange(7, 15);
    this.leaves.push({
      x: this.width + randomRange(16, 170),
      y: randomRange(48, this.height - 88),
      speed: randomRange(220, 410),
      driftY: randomRange(-36, 34),
      wobbleAmp: randomRange(24, 54),
      wobbleRate: randomRange(4.8, 9.4),
      wobbleOffset: randomRange(0, Math.PI * 2),
      rotation: randomRange(-0.8, 0.8),
      spin: randomRange(-5.8, 5.8),
      alpha: randomRange(0.66, 0.9),
      size,
      color: this.leafPalette[randomInt(0, this.leafPalette.length - 1)],
      age: 0,
    });
  }

  drawLeaves(ctx) {
    for (const leaf of this.leaves) {
      this.drawLeaf(ctx, leaf);
    }
  }

  drawLeaf(ctx, leaf) {
    const sway = Math.sin(leaf.age * leaf.wobbleRate + leaf.wobbleOffset) * 0.32;

    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.rotation + sway);
    ctx.globalAlpha = leaf.alpha;

    ctx.fillStyle = leaf.color;
    ctx.beginPath();
    ctx.moveTo(0, -leaf.size * 0.72);
    ctx.quadraticCurveTo(leaf.size * 0.72, -leaf.size * 0.2, leaf.size * 0.56, leaf.size * 0.62);
    ctx.quadraticCurveTo(0, leaf.size * 0.95, -leaf.size * 0.56, leaf.size * 0.62);
    ctx.quadraticCurveTo(-leaf.size * 0.72, -leaf.size * 0.2, 0, -leaf.size * 0.72);
    ctx.fill();

    ctx.strokeStyle = "rgba(67, 38, 21, 0.35)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -leaf.size * 0.56);
    ctx.lineTo(0, leaf.size * 0.62);
    ctx.stroke();

    ctx.restore();
  }

  getLeafCount() {
    return this.leaves.length;
  }

  isGustActive() {
    return this.gust.active;
  }
}
