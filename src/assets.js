export const IMAGE_ASSETS = {
  bat_up: "assets/sprites/bat_up.png",
  bat_mid: "assets/sprites/bat_mid.png",
  bat_down: "assets/sprites/bat_down.png",
  bat_armor_up: "assets/sprites/bat_armor_up.png",
  bat_armor_mid: "assets/sprites/bat_armor_mid.png",
  bat_armor_down: "assets/sprites/bat_armor_down.png",
  bat_crash: "assets/sprites/bat_crash.png",
  obstacle_spider: "assets/obstacles/spider.png",
  obstacle_barn: "assets/obstacles/barn_roof.png",
  sky_loop: "assets/backgrounds/sky_loop.png",
};

export const AUDIO_ASSETS = {
  title: "assets/sfx/title_loop.mp3",
  gameplay: "assets/sfx/gameplay_loop.mp3",
  power_mode: "assets/sfx/power_mode_loop.mp3",
  flap: "assets/sfx/flap.wav",
  score: "assets/sfx/score.wav",
  hit: "assets/sfx/hit.wav",
  powerup: "assets/sfx/powerup.wav",
};

function loadImage(path) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = path;
  });
}

export class AssetManager {
  constructor(imageManifest = IMAGE_ASSETS) {
    this.imageManifest = imageManifest;
    this.images = {};
  }

  async loadImages() {
    const entries = Object.entries(this.imageManifest);
    const results = await Promise.all(
      entries.map(async ([key, path]) => {
        const image = await loadImage(path);
        return [key, image];
      }),
    );

    for (const [key, image] of results) {
      this.images[key] = image;
    }

    return {
      loaded: results.filter(([, image]) => image).length,
      total: results.length,
    };
  }

  async loadAll() {
    return this.loadImages();
  }

  getImage(key) {
    return this.images[key] || null;
  }

  hasImage(key) {
    return Boolean(this.images[key]);
  }
}
