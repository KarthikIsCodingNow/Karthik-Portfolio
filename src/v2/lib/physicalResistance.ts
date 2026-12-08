export interface Point {
  x: number;
  y: number;
}

/**
 * Apple UIScrollView asymptotic hyperbolic boundary damping curve:
 *   offset = (1.0 - (1.0 / ((x * c / d) + 1.0))) * d
 * Maintains 1:1 tracking inside valid bounds and applies strictly non-linear
 * asymptotic resistance once overscrolled past a min/max boundary.
 */
export function applyRubberBand(
  overscrollDistance: number,
  containerDimension: number,
  constant: number = 0.55
): number {
  if (overscrollDistance === 0) return 0;
  const sign = Math.sign(overscrollDistance);
  const x = Math.abs(overscrollDistance);
  const d = Math.max(containerDimension, 1);
  const damped = (1.0 - 1.0 / ((x * constant) / d + 1.0)) * d;
  return sign * damped;
}

/**
 * Keeps 1:1 response inside [min, max] and applies applyRubberBand exclusively
 * to delta exceeding min/max bounds.
 */
export function clampWithRubberBand(
  value: number,
  min: number,
  max: number,
  containerDimension: number,
  constant: number = 0.55
): number {
  if (value < min) {
    return min + applyRubberBand(value - min, containerDimension, constant);
  }
  if (value > max) {
    return max + applyRubberBand(value - max, containerDimension, constant);
  }
  return value;
}

/**
 * 2D target magnetism with quadratic ease-out pull and velocity breakaway bypass.
 * Pulls slowly approaching pointers smoothly toward targetCenter; fast flicks
 * exceeding breakawayVelocity bypass magnetism completely.
 */
export function applyMagneticSnap(
  pointer: Point,
  targetCenter: Point,
  attractionRadius: number,
  pullStrength: number = 0.35,
  pointerVelocityMag: number = 0,
  breakawayVelocity: number = 22
): Point {
  if (pointerVelocityMag > breakawayVelocity) {
    return pointer;
  }

  const dx = targetCenter.x - pointer.x;
  const dy = targetCenter.y - pointer.y;
  const distance = Math.hypot(dx, dy);

  if (distance >= attractionRadius || attractionRadius <= 0) {
    return pointer;
  }

  const falloff = 1 - distance / attractionRadius;
  const factor = falloff * falloff * Math.max(0, Math.min(1, pullStrength));

  return {
    x: pointer.x + dx * factor,
    y: pointer.y + dy * factor,
  };
}

/**
 * 1D detent magnetism along sliders, scroll notches, or angular detents.
 */
export function applyMagneticDetent1D(
  value: number,
  target: number,
  attractionRadius: number,
  pullStrength: number = 0.32,
  velocityAbs: number = 0,
  breakawayThreshold: number = 16
): number {
  if (velocityAbs > breakawayThreshold || attractionRadius <= 0) {
    return value;
  }
  const delta = target - value;
  const dist = Math.abs(delta);
  if (dist >= attractionRadius) {
    return value;
  }
  const falloff = 1 - dist / attractionRadius;
  const factor = falloff * falloff * Math.max(0, Math.min(1, pullStrength));
  return value + delta * factor;
}
