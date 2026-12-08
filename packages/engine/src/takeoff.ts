import { safe } from './units.js';

/** A point in drawing pixels. */
export interface Pt {
  x: number;
  y: number;
}

/** Shoelace formula: area of a simple polygon, in the points' units squared. */
export function polygonArea(points: Pt[]): number {
  const k = points.length;
  if (k < 3) return 0;
  let a = 0;
  for (let i = 0; i < k; i++) {
    const p = points[i]!;
    const q = points[(i + 1) % k]!;
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

/** Length of an open polyline. Pass closed = true for a perimeter. */
export function polylineLength(points: Pt[], closed = false): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += dist(points[i - 1]!, points[i]!);
  if (closed && points.length > 2) len += dist(points[points.length - 1]!, points[0]!);
  return len;
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Scale from two clicked points and the real distance between them.
 * Returns metres per pixel. 0 if the input cannot set a scale.
 */
export function calibrate(a: Pt, b: Pt, realDistanceM: number): number {
  const px = dist(a, b);
  const real = safe(realDistanceM);
  if (px === 0 || real === 0) return 0;
  return real / px;
}

export interface Measured {
  areaM2: number;
  perimeterM: number;
}

/** Real-world area and perimeter of a traced shape. */
export function measurePolygon(points: Pt[], metresPerPixel: number): Measured {
  const mpp = safe(metresPerPixel);
  return {
    areaM2: polygonArea(points) * mpp * mpp,
    perimeterM: polylineLength(points, true) * mpp,
  };
}
