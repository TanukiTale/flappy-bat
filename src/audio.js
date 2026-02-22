import { AUDIO_ASSETS } from "./assets.js";

export class AudioManager {
  constructor(manifest = AUDIO_ASSETS) {
    this.manifest = manifest;
    this.enabled = true;
    this.unlocked = false;
    this.volume = 0.45;
    this.musicVolume = 0.26;
    this.hitVolumeScale = 2.25;
    this.cache = {};
    this.looping = {};
  }

  unlock() {
    this.unlocked = true;
    this.prime();
  }

  prime() {
    for (const [key, path] of Object.entries(this.manifest)) {
      if (!this.cache[key]) {
        const audio = new Audio(path);
        audio.preload = "auto";
        this.cache[key] = audio;
      }
    }
  }

  play(key, volumeScale = 1) {
    if (!this.enabled || !this.unlocked) {
      return;
    }

    const path = this.manifest[key];
    if (!path) {
      return;
    }

    try {
      const template = this.cache[key] || new Audio(path);
      if (!this.cache[key]) {
        this.cache[key] = template;
      }

      const clip = template.cloneNode(true);
      clip.volume = Math.min(1, this.volume * volumeScale);
      const maybePromise = clip.play();
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
          // Browser autoplay policy or missing file: fail silently.
        });
      }
    } catch {
      // Audio is optional, so failures should never crash gameplay.
    }
  }

  playLoop(key, volume = this.musicVolume) {
    if (!this.enabled || !this.unlocked) {
      return;
    }

    const path = this.manifest[key];
    if (!path) {
      return;
    }

    try {
      let clip = this.looping[key];
      if (!clip) {
        clip = new Audio(path);
        clip.preload = "auto";
        clip.loop = true;
        this.looping[key] = clip;
      }

      clip.volume = volume;
      if (!clip.paused) {
        return;
      }

      const maybePromise = clip.play();
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
          // Browser autoplay policy or missing file: fail silently.
        });
      }
    } catch {
      // Audio is optional, so failures should never crash gameplay.
    }
  }

  stopLoop(key) {
    const clip = this.looping[key];
    if (!clip) {
      return;
    }

    try {
      clip.pause();
      clip.currentTime = 0;
    } catch {
      // Ignore playback control errors.
    }
  }

  playFlap() {
    this.play("flap");
  }

  playScore() {
    this.play("score");
  }

  playHit() {
    this.play("hit", this.hitVolumeScale);
  }

  playPowerup() {
    this.play("powerup");
  }
}
