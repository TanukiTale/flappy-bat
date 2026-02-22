export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export function formatScore(value) {
  return String(Math.max(0, Math.floor(value)));
}

export function resizeCanvasToFit(canvas, ctx, logicalWidth, logicalHeight) {
  const horizontalPadding = 28;
  const isFinePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
  const verticalPadding = isFinePointer ? 28 : 180;
  const availableWidth = Math.max(240, window.innerWidth - horizontalPadding * 2);
  const availableHeight = Math.max(320, window.innerHeight - verticalPadding);
  const scale = Math.min(availableWidth / logicalWidth, availableHeight / logicalHeight);

  const cssWidth = Math.max(220, Math.floor(logicalWidth * scale));
  const cssHeight = Math.max(290, Math.floor(logicalHeight * scale));

  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const rawDpr = window.devicePixelRatio || 1;
  const isCoarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const dpr = Math.min(rawDpr, isCoarsePointer ? 2 : 2.5);
  canvas.width = Math.floor(logicalWidth * dpr);
  canvas.height = Math.floor(logicalHeight * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;

  return { cssWidth, cssHeight, dpr };
}
