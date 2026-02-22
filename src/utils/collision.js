export function shrinkRect(rect, padX, padY = padX) {
  const next = {
    x: rect.x + padX,
    y: rect.y + padY,
    w: rect.w - padX * 2,
    h: rect.h - padY * 2,
  };

  return {
    x: next.x,
    y: next.y,
    w: Math.max(0, next.w),
    h: Math.max(0, next.h),
  };
}

export function intersectsAABB(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function pointInTriangle(point, tri) {
  const { a, b, c } = tri;
  const denominator = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);

  if (Math.abs(denominator) < 1e-8) {
    return false;
  }

  const alpha = ((b.y - c.y) * (point.x - c.x) + (c.x - b.x) * (point.y - c.y)) / denominator;
  const beta = ((c.y - a.y) * (point.x - c.x) + (a.x - c.x) * (point.y - c.y)) / denominator;
  const gamma = 1 - alpha - beta;

  return alpha >= 0 && beta >= 0 && gamma >= 0;
}

function orientation(p, q, r) {
  const value = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  if (Math.abs(value) < 1e-8) {
    return 0;
  }
  return value > 0 ? 1 : 2;
}

function onSegment(p, q, r) {
  return (
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y)
  );
}

function segmentsIntersect(p1, q1, p2, q2) {
  const o1 = orientation(p1, q1, p2);
  const o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1);
  const o4 = orientation(p2, q2, q1);

  if (o1 !== o2 && o3 !== o4) {
    return true;
  }

  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;

  return false;
}

export function intersectsAABBTriangle(rect, tri) {
  if (!tri) {
    return false;
  }

  const triMinX = Math.min(tri.a.x, tri.b.x, tri.c.x);
  const triMaxX = Math.max(tri.a.x, tri.b.x, tri.c.x);
  const triMinY = Math.min(tri.a.y, tri.b.y, tri.c.y);
  const triMaxY = Math.max(tri.a.y, tri.b.y, tri.c.y);

  if (
    rect.x > triMaxX ||
    rect.x + rect.w < triMinX ||
    rect.y > triMaxY ||
    rect.y + rect.h < triMinY
  ) {
    return false;
  }

  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ];

  if (corners.some((corner) => pointInTriangle(corner, tri))) {
    return true;
  }

  if (pointInRect(tri.a, rect) || pointInRect(tri.b, rect) || pointInRect(tri.c, rect)) {
    return true;
  }

  const rectEdges = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[2], corners[3]],
    [corners[3], corners[0]],
  ];
  const triEdges = [
    [tri.a, tri.b],
    [tri.b, tri.c],
    [tri.c, tri.a],
  ];

  for (const [p1, q1] of rectEdges) {
    for (const [p2, q2] of triEdges) {
      if (segmentsIntersect(p1, q1, p2, q2)) {
        return true;
      }
    }
  }

  return false;
}
