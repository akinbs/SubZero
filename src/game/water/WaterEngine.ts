import {
  WATER_SURFACE_RATIO,
  WATER_WAVE_AMPLITUDE,
  WATER_WAVE_FREQUENCY,
  WATER_WAVE_SPEED,
  WATER_SECONDARY_WAVE_AMPLITUDE,
  WATER_SECONDARY_WAVE_FREQUENCY,
  WATER_SECONDARY_WAVE_SPEED,
  WATER_CURRENT_BASE_STRENGTH,
  WATER_CURRENT_SECONDARY_STRENGTH,
  WATER_CURRENT_VERTICAL_STRENGTH,
  WATER_CURRENT_DEPTH_MULTIPLIER,
  WATER_CURRENT_SLOW_SPEED,
  WATER_CURRENT_FAST_SPEED,
  WATER_CURRENT_DEPTH_FREQUENCY,
  WATER_CURRENT_HORIZONTAL_FREQUENCY,
  WATER_CURRENT_VERTICAL_SPEED,
  WATER_CURRENT_VERTICAL_FREQUENCY,
} from "../constants/gameConstants";
import type {
  WaterBounds,
  WaterCurrentVector,
  WaterSample,
} from "./WaterTypes";

/**
 * WaterEngine
 *
 * Lightweight, deterministic water field. Produces an animated surface height
 * and a depth-aware current vector at any point — pure math, no Phaser display
 * objects, no external noise libraries. Stateful only in elapsed time and the
 * working area size.
 *
 * Designed to be sampled by the submarine, the debug renderer, and (later)
 * torpedoes / mines / particles / ships. Sampling methods accept optional
 * out-params so hot paths allocate nothing.
 */
export class WaterEngine {
  private elapsedMs = 0;
  private width = 0;
  private height = 0;
  private surfaceBaseY = 0;

  constructor(width: number, height: number) {
    this.resize(width, height);
  }

  /** Advances the simulation clock. */
  update(deltaMs: number): void {
    this.elapsedMs += deltaMs;
  }

  /** Updates the working area; recomputes the flat base surface line. */
  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.surfaceBaseY = height * WATER_SURFACE_RATIO;
  }

  /** Animated surface height (world Y) at horizontal position x. */
  getSurfaceY(x = 0): number {
    const t = this.elapsedMs;
    return (
      this.surfaceBaseY +
      Math.sin(x * WATER_WAVE_FREQUENCY + t * WATER_WAVE_SPEED) *
        WATER_WAVE_AMPLITUDE +
      Math.sin(
        x * WATER_SECONDARY_WAVE_FREQUENCY + t * WATER_SECONDARY_WAVE_SPEED
      ) *
        WATER_SECONDARY_WAVE_AMPLITUDE
    );
  }

  /** 0 at the animated surface, 1 at the sea floor, for the given point. */
  getDepthRatio(x: number, y: number): number {
    const surfaceY = this.getSurfaceY(x);
    const denom = Math.max(this.height - surfaceY, 1);
    const ratio = (y - surfaceY) / denom;
    return ratio < 0 ? 0 : ratio > 1 ? 1 : ratio;
  }

  /**
   * Current velocity (px/s) at a point. Weaker near the surface, stronger with
   * depth. Writes into `out` when provided to avoid per-frame allocation.
   */
  getCurrentAt(x: number, y: number, out?: WaterCurrentVector): WaterCurrentVector {
    const t = this.elapsedMs;
    const depthRatio = this.getDepthRatio(x, y);
    // Surface ~ (1 - mult), floor ~ 1.0.
    const depthScale =
      1 - WATER_CURRENT_DEPTH_MULTIPLIER + WATER_CURRENT_DEPTH_MULTIPLIER * depthRatio;

    const currentX =
      (Math.sin(t * WATER_CURRENT_SLOW_SPEED + y * WATER_CURRENT_DEPTH_FREQUENCY) *
        WATER_CURRENT_BASE_STRENGTH +
        Math.sin(
          t * WATER_CURRENT_FAST_SPEED + x * WATER_CURRENT_HORIZONTAL_FREQUENCY
        ) *
          WATER_CURRENT_SECONDARY_STRENGTH) *
      depthScale;

    const currentY =
      Math.sin(
        t * WATER_CURRENT_VERTICAL_SPEED +
          x * WATER_CURRENT_VERTICAL_FREQUENCY +
          y * 0.01
      ) *
      WATER_CURRENT_VERTICAL_STRENGTH *
      depthScale;

    const target = out ?? { x: 0, y: 0 };
    target.x = currentX;
    target.y = currentY;
    return target;
  }

  /**
   * Full water description at a point. Writes into `out` when provided.
   */
  sampleAt(x: number, y: number, out?: WaterSample): WaterSample {
    const surfaceY = this.getSurfaceY(x);
    const depthRatio = this.getDepthRatio(x, y);
    const current = this.getCurrentAt(x, y, WaterEngine.scratchVector);

    const sample = out ?? {
      surfaceY: 0,
      currentX: 0,
      currentY: 0,
      currentStrength: 0,
      depthRatio: 0,
    };
    sample.surfaceY = surfaceY;
    sample.currentX = current.x;
    sample.currentY = current.y;
    sample.currentStrength = Math.hypot(current.x, current.y);
    sample.depthRatio = depthRatio;
    return sample;
  }

  /** Current working area, for debug / consumers that need extents. */
  getBounds(): WaterBounds {
    return {
      width: this.width,
      height: this.height,
      surfaceBaseY: this.surfaceBaseY,
    };
  }

  /** Internal scratch so sampleAt's current lookup never allocates. */
  private static readonly scratchVector: WaterCurrentVector = { x: 0, y: 0 };
}
