import Phaser from "phaser";
import { WaterEngine } from "./WaterEngine";
import type { WaterCurrentVector } from "./WaterTypes";
import {
  DEBUG_SHOW_WATER_SURFACE,
  DEBUG_SHOW_CURRENT_GRID,
  WATER_DEBUG_GRID_SPACING,
  WATER_DEBUG_SURFACE_STEP,
  WATER_CURRENT_BASE_STRENGTH,
  WATER_CURRENT_SECONDARY_STRENGTH,
} from "../constants/gameConstants";

/** Longest a current arrow can draw (px), mapped from current magnitude. */
const ARROW_MAX_LENGTH = 34;
/** Reference current magnitude that maps to ARROW_MAX_LENGTH. */
const ARROW_REFERENCE_STRENGTH =
  WATER_CURRENT_BASE_STRENGTH + WATER_CURRENT_SECONDARY_STRENGTH;

/**
 * WaterDebugRenderer
 *
 * Owns a single Graphics object and visualises the WaterEngine: the animated
 * surface as a polyline, and the current field as a sparse arrow grid. Pure
 * presentation — it reads the engine but never mutates simulation state, and
 * keeps all debug drawing out of the scene and the engine.
 */
export class WaterDebugRenderer {
  private readonly graphics: Phaser.GameObjects.Graphics;
  /** Reused so the per-frame current lookups allocate nothing. */
  private readonly scratch: WaterCurrentVector = { x: 0, y: 0 };

  /** Runtime-toggleable layers, seeded from constants (DEV F2/F3 flip them). */
  private showSurface = DEBUG_SHOW_WATER_SURFACE;
  private showCurrents = DEBUG_SHOW_CURRENT_GRID;

  constructor(scene: Phaser.Scene, depth = 5) {
    this.graphics = scene.add.graphics().setDepth(depth);
  }

  /** Toggles the surface polyline; returns the new state. */
  toggleSurface(): boolean {
    this.showSurface = !this.showSurface;
    if (!this.showSurface) this.graphics.clear();
    return this.showSurface;
  }

  /** Toggles the current arrow grid; returns the new state. */
  toggleCurrents(): boolean {
    this.showCurrents = !this.showCurrents;
    if (!this.showCurrents) this.graphics.clear();
    return this.showCurrents;
  }

  isSurfaceShown(): boolean {
    return this.showSurface;
  }

  areCurrentsShown(): boolean {
    return this.showCurrents;
  }

  /**
   * Redraws all enabled debug layers for the current frame. When the current
   * grid is disabled it is skipped entirely (no grid sampling / iteration).
   */
  draw(engine: WaterEngine, width: number, height: number): void {
    const g = this.graphics;
    g.clear();
    if (this.showSurface) this.drawSurface(engine, width);
    if (this.showCurrents) this.drawCurrents(engine, width, height);
  }

  private drawSurface(engine: WaterEngine, width: number): void {
    const g = this.graphics;
    g.lineStyle(2, 0x57c4ff, 0.9);
    g.beginPath();
    g.moveTo(0, engine.getSurfaceY(0));
    for (let x = WATER_DEBUG_SURFACE_STEP; x <= width; x += WATER_DEBUG_SURFACE_STEP) {
      g.lineTo(x, engine.getSurfaceY(x));
    }
    // Ensure the line reaches the right edge exactly.
    g.lineTo(width, engine.getSurfaceY(width));
    g.strokePath();
  }

  private drawCurrents(engine: WaterEngine, width: number, height: number): void {
    const g = this.graphics;
    const spacing = WATER_DEBUG_GRID_SPACING;
    g.lineStyle(1, 0x3aa0d0, 0.45);

    for (let gx = spacing / 2; gx < width; gx += spacing) {
      const surfaceY = engine.getSurfaceY(gx);
      for (let gy = spacing / 2; gy < height; gy += spacing) {
        if (gy < surfaceY) continue; // only sample below the water surface

        const c = engine.getCurrentAt(gx, gy, this.scratch);
        const mag = Math.hypot(c.x, c.y);
        if (mag < 0.001) continue;

        const len =
          (Math.min(mag, ARROW_REFERENCE_STRENGTH) / ARROW_REFERENCE_STRENGTH) *
          ARROW_MAX_LENGTH;
        const ux = c.x / mag;
        const uy = c.y / mag;
        const ex = gx + ux * len;
        const ey = gy + uy * len;

        // Shaft.
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(ex, ey);
        g.strokePath();

        // Small arrowhead (two short barbs at the tip).
        const barb = 5;
        const ax = -ux * barb;
        const ay = -uy * barb;
        const px = -uy;
        const py = ux;
        g.beginPath();
        g.moveTo(ex, ey);
        g.lineTo(ex + ax + px * barb * 0.6, ey + ay + py * barb * 0.6);
        g.moveTo(ex, ey);
        g.lineTo(ex + ax - px * barb * 0.6, ey + ay - py * barb * 0.6);
        g.strokePath();
      }
    }
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
