import Phaser from "phaser";
import type { MineSpawnConfig } from "./MineTypes";
import {
  MINE_RADIUS,
  MINE_SPIKE_LENGTH,
  MINE_WATER_CURRENT_INFLUENCE,
  MINE_VERTICAL_DRIFT_SPEED,
  MINE_BOB_FREQUENCY,
  MINE_DESPAWN_MARGIN_X,
} from "../../constants/gameConstants";

/** Largest physics step (s); guards against tab-stall teleporting. */
const MAX_DELTA_SECONDS = 0.05;

/** Number of evenly spaced spikes drawn around the mine body. */
const SPIKE_COUNT = 8;

/**
 * UnderwaterMine
 *
 * A single pooled drifting hazard. Pure kinematics: it owns one placeholder
 * Graphics (dark spiked circle, drawn once and only repositioned) and
 * integrates its own motion, but knows nothing about the WaterEngine — the pool
 * samples the current and feeds plain numbers in, mirroring PlayerProjectile.
 *
 * Drifts mostly leftward at a fixed slow base speed. Water current adds a
 * subtle, NON-accumulating nudge (so the mine never builds speed), and a
 * deterministic per-mine bob (sin of elapsed time + driftSeed) adds gentle
 * vertical sway. No chasing, no homing, no acceleration. Reused via
 * spawn()/deactivate(); never recreated per spawn.
 */
export class UnderwaterMine {
  private readonly gfx: Phaser.GameObjects.Graphics;

  private velocityX = 0;
  private velocityY = 0;
  private driftSeed = 0;
  private elapsedMs = 0;
  private isActive = false;

  constructor(scene: Phaser.Scene, depth = 6) {
    // Placeholder mine: dark body + light radiating spikes. Drawn once; only
    // the object's position changes per frame. Visually distinct from the
    // yellow shot, red torpedo and orange ship. No art, no texture, no anim.
    this.gfx = scene.add.graphics().setDepth(depth);
    this.gfx.fillStyle(0x16242b, 1);
    this.gfx.fillCircle(0, 0, MINE_RADIUS);
    this.gfx.lineStyle(2, 0x4a6b78, 1);
    this.gfx.strokeCircle(0, 0, MINE_RADIUS);

    this.gfx.lineStyle(2, 0x7fa9b8, 1);
    for (let i = 0; i < SPIKE_COUNT; i++) {
      const a = (i / SPIKE_COUNT) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      this.gfx.lineBetween(
        cos * MINE_RADIUS,
        sin * MINE_RADIUS,
        cos * (MINE_RADIUS + MINE_SPIKE_LENGTH),
        sin * (MINE_RADIUS + MINE_SPIKE_LENGTH)
      );
    }

    this.gfx.setActive(false).setVisible(false);
  }

  get active(): boolean {
    return this.isActive;
  }

  get x(): number {
    return this.gfx.x;
  }

  get y(): number {
    return this.gfx.y;
  }

  /** Activates this mine at the given spawn config. */
  spawn(config: MineSpawnConfig): void {
    this.gfx.setPosition(config.x, config.y).setActive(true).setVisible(true);
    this.velocityX = config.velocityX;
    this.velocityY = config.velocityY;
    this.driftSeed = config.driftSeed;
    this.elapsedMs = 0;
    this.isActive = true;
  }

  /**
   * Advances one frame. The pool supplies the water current at the mine.
   * Current is applied as a subtle non-accumulating drift; a deterministic bob
   * adds vertical sway. Has NO lifetime despawn (Step 9) — a mine must never
   * vanish while on screen — so it despawns only on leaving the visible bounds;
   * submarine collision is resolved by the pool, which calls deactivate().
   */
  update(
    deltaMs: number,
    currentX: number,
    currentY: number,
    width: number,
    height: number
  ): void {
    if (!this.isActive) return;

    this.elapsedMs += deltaMs;
    const dt = Math.min(deltaMs / 1000, MAX_DELTA_SECONDS);

    // Subtle, non-accumulating current nudge (mine never builds speed).
    const driftX = currentX * MINE_WATER_CURRENT_INFLUENCE;
    const driftY = currentY * MINE_WATER_CURRENT_INFLUENCE;
    // Deterministic vertical bob, distinct per mine via driftSeed.
    const bobY =
      Math.sin(this.elapsedMs * MINE_BOB_FREQUENCY + this.driftSeed) *
      MINE_VERTICAL_DRIFT_SPEED;

    const nx = this.gfx.x + (this.velocityX + driftX) * dt;
    const ny = this.gfx.y + (this.velocityY + driftY + bobY) * dt;
    this.gfx.setPosition(nx, ny);

    // Despawn once off the active area (most often past the left edge).
    const m = MINE_DESPAWN_MARGIN_X;
    if (nx < -m || nx > width + m || ny < -m || ny > height + m) {
      this.deactivate();
    }
  }

  /**
   * Axis-aligned collision bounds: a square approximation of the mine body
   * (spikes excluded so collision stays fair and dodgeable). Writes into `out`
   * when provided so the per-frame collision loop allocates nothing.
   */
  getBounds(out?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle {
    const rect = out ?? new Phaser.Geom.Rectangle();
    rect.setTo(
      this.gfx.x - MINE_RADIUS,
      this.gfx.y - MINE_RADIUS,
      MINE_RADIUS * 2,
      MINE_RADIUS * 2
    );
    return rect;
  }

  /** Returns the mine to the pool (inactive, hidden). */
  deactivate(): void {
    this.isActive = false;
    this.gfx.setActive(false).setVisible(false);
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
