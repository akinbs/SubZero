/**
 * Plain data types for the water simulation. No Phaser dependency — these are
 * shared between WaterEngine (producer) and its consumers (submarine physics,
 * debug renderer, and later torpedoes / mines / particles / ships).
 */

/** A full description of the water at one point. */
export interface WaterSample {
  /** Animated surface height (world Y) at this point's x. */
  surfaceY: number;
  /** Horizontal current velocity (px/s). */
  currentX: number;
  /** Vertical current velocity (px/s). */
  currentY: number;
  /** Magnitude of the current vector (px/s). */
  currentStrength: number;
  /** 0 at the surface, 1 at the sea floor. */
  depthRatio: number;
}

/** A 2D current velocity (px/s). */
export interface WaterCurrentVector {
  x: number;
  y: number;
}

/** The water field's working area. */
export interface WaterBounds {
  width: number;
  height: number;
  /** Flat base surface line before waves are added. */
  surfaceBaseY: number;
}
