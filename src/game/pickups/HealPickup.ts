import Phaser from "phaser";
import type { HealPickupSpawnConfig } from "./PickupTypes";
import {
  HEAL_PICKUP_RADIUS,
  HEAL_PICKUP_WATER_CURRENT_INFLUENCE,
  HEAL_PICKUP_VERTICAL_DRIFT_SPEED,
  HEAL_PICKUP_BOB_FREQUENCY,
  HEAL_PICKUP_DESPAWN_MARGIN_X,
} from "../constants/gameConstants";

/** Largest physics step (s); guards against tab-stall teleporting. */
const MAX_DELTA_SECONDS = 0.05;

/** Half-thickness of the plus arms, as a fraction of the radius. */
const ARM_HALF = HEAL_PICKUP_RADIUS * 0.32;

/**
 * HealPickup
 *
 * A single pooled, beneficial drifting collectible (Step 9). Pure kinematics:
 * it owns one placeholder Graphics (a cyan plus inside a soft ring, drawn once
 * and only repositioned) and integrates its own motion, fed plain current
 * numbers by its pool — mirroring UnderwaterMine.
 *
 * Drifts leftward with a subtle non-accumulating current nudge and a
 * deterministic per-pickup bob. NO lifetime despawn: it must stay reachable
 * while on screen, so it despawns only off-screen, on collection, or on scene
 * shutdown. Visually distinct from the mine (dark/spiked), torpedo (red),
 * ship (orange) and shot (yellow).
 */
export class HealPickup {
  private readonly gfx: Phaser.GameObjects.Graphics;

  private velocityX = 0;
  private velocityY = 0;
  private driftSeed = 0;
  private elapsedMs = 0;
  private isActive = false;

  constructor(scene: Phaser.Scene, depth = 6) {
    // Placeholder heal token: soft cyan ring + bright plus. Drawn once.
    this.gfx = scene.add.graphics().setDepth(depth);
    this.gfx.fillStyle(0x0c3a3a, 1);
    this.gfx.fillCircle(0, 0, HEAL_PICKUP_RADIUS);
    this.gfx.lineStyle(2, 0x5bffd2, 1);
    this.gfx.strokeCircle(0, 0, HEAL_PICKUP_RADIUS);

    const arm = HEAL_PICKUP_RADIUS * 0.66;
    this.gfx.fillStyle(0x9bffe6, 1);
    this.gfx.fillRect(-ARM_HALF, -arm, ARM_HALF * 2, arm * 2); // vertical bar
    this.gfx.fillRect(-arm, -ARM_HALF, arm * 2, ARM_HALF * 2); // horizontal bar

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

  /** Activates this pickup at the given spawn config. */
  spawn(config: HealPickupSpawnConfig): void {
    this.gfx.setPosition(config.x, config.y).setActive(true).setVisible(true);
    this.velocityX = config.velocityX;
    this.velocityY = config.velocityY;
    this.driftSeed = config.driftSeed;
    this.elapsedMs = 0;
    this.isActive = true;
  }

  /**
   * Advances one frame. The pool supplies the water current at the pickup.
   * Current is a subtle non-accumulating nudge; a deterministic bob adds gentle
   * vertical sway. Despawns only on leaving the visible bounds (no lifetime);
   * collection is resolved by the pool, which calls deactivate() on contact.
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

    const driftX = currentX * HEAL_PICKUP_WATER_CURRENT_INFLUENCE;
    const driftY = currentY * HEAL_PICKUP_WATER_CURRENT_INFLUENCE;
    const bobY =
      Math.sin(this.elapsedMs * HEAL_PICKUP_BOB_FREQUENCY + this.driftSeed) *
      HEAL_PICKUP_VERTICAL_DRIFT_SPEED;

    const nx = this.gfx.x + (this.velocityX + driftX) * dt;
    const ny = this.gfx.y + (this.velocityY + driftY + bobY) * dt;
    this.gfx.setPosition(nx, ny);

    // Despawn once off the active area (most often past the left edge).
    const m = HEAL_PICKUP_DESPAWN_MARGIN_X;
    if (nx < -m || nx > width + m || ny < -m || ny > height + m) {
      this.deactivate();
    }
  }

  /**
   * Axis-aligned collision bounds (a square around the body). Writes into `out`
   * when provided so the per-frame collision loop allocates nothing.
   */
  getBounds(out?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle {
    const rect = out ?? new Phaser.Geom.Rectangle();
    rect.setTo(
      this.gfx.x - HEAL_PICKUP_RADIUS,
      this.gfx.y - HEAL_PICKUP_RADIUS,
      HEAL_PICKUP_RADIUS * 2,
      HEAL_PICKUP_RADIUS * 2
    );
    return rect;
  }

  /** Returns the pickup to the pool (inactive, hidden). */
  deactivate(): void {
    this.isActive = false;
    this.gfx.setActive(false).setVisible(false);
  }

  destroy(): void {
    this.gfx.destroy();
  }
}
