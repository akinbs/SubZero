import Phaser from "phaser";
import type { ShipDirection, ShipSpawnConfig } from "./ShipTypes";
import {
  SURFACE_SHIP_WIDTH,
  SURFACE_SHIP_HEIGHT,
  SURFACE_SHIP_Y_OFFSET,
  SURFACE_SHIP_SURFACE_FOLLOW_STRENGTH,
  SURFACE_SHIP_COLLISION_DEPTH,
  SURFACE_SHIP_DESPAWN_MARGIN,
  SHIP_TORPEDO_DROP_Y_OFFSET,
} from "../constants/gameConstants";

/** Largest step (s); guards against tab-stall teleporting. Matches Submarine. */
const MAX_DELTA_SECONDS = 0.05;

/**
 * SurfaceShip
 *
 * A single pooled enemy ship that rides the animated water surface and drifts
 * horizontally across the screen. Pure kinematics + HP: it owns one placeholder
 * container (hull + cabin) and integrates its own motion, but knows nothing
 * about the WaterEngine — the pool samples the surface and feeds a plain Y in,
 * mirroring how PlayerProjectile is fed the current. Reused via
 * spawn()/deactivate(); never recreated per spawn.
 *
 * No AI, no attacks, no torpedoes yet — Step 5 is targets only.
 */
export class SurfaceShip {
  private readonly container: Phaser.GameObjects.Container;
  private readonly hull: Phaser.GameObjects.Rectangle;
  private readonly halfWidth = SURFACE_SHIP_WIDTH / 2;
  private readonly halfHeight = SURFACE_SHIP_HEIGHT / 2;

  private direction: ShipDirection = "right";
  private velocityX = 0;
  private hp = 0;
  private maxHp = 0;
  private isActive = false;

  constructor(scene: Phaser.Scene, depth = 9) {
    // Placeholder hull. Solid rectangle, no art, no texture.
    this.hull = scene.add
      .rectangle(0, 0, SURFACE_SHIP_WIDTH, SURFACE_SHIP_HEIGHT, 0xb5503a)
      .setStrokeStyle(2, 0xe27a5f);

    // Tiny cabin so the ship silhouette (and rough facing) is readable.
    const cabin = scene.add.rectangle(
      SURFACE_SHIP_WIDTH * 0.18,
      -SURFACE_SHIP_HEIGHT * 0.7,
      SURFACE_SHIP_WIDTH * 0.34,
      SURFACE_SHIP_HEIGHT * 0.7,
      0xe27a5f
    );

    this.container = scene.add
      .container(0, 0, [this.hull, cabin])
      .setDepth(depth)
      .setActive(false)
      .setVisible(false);
  }

  get active(): boolean {
    return this.isActive;
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  /** Activates this ship from a spawn config. Snaps straight to its surface Y. */
  spawn(config: ShipSpawnConfig): void {
    this.direction = config.direction;
    this.velocityX = config.direction === "right" ? config.speed : -config.speed;
    this.maxHp = config.maxHp;
    this.hp = config.maxHp;
    this.isActive = true;

    this.container
      .setPosition(config.x, config.y)
      .setActive(true)
      .setVisible(true)
      // Cabin faces the travel direction; -1 mirrors the container.
      .setScale(config.direction === "right" ? 1 : -1, 1);

    this.applyHpTint();
  }

  /**
   * Advances one frame. The pool supplies the animated surface Y at the ship's
   * current x so the ship stays water-engine-independent. Eases toward the
   * surface (frame-rate independent) to avoid wave jitter, moves horizontally,
   * then despawns once fully past the opposite edge.
   *
   * @returns true if the ship despawned (left the screen) this frame.
   */
  update(deltaMs: number, surfaceY: number, width: number): boolean {
    if (!this.isActive) return false;

    const dt = Math.min(deltaMs / 1000, MAX_DELTA_SECONDS);

    // Horizontal drift.
    const x = this.container.x + this.velocityX * dt;

    // Ease toward the target surface height. pow() keeps the smoothing identical
    // at any frame rate; raw lerp would feel different at 30 vs 120 Hz.
    const targetY = surfaceY + SURFACE_SHIP_Y_OFFSET;
    const ease = 1 - Math.pow(1 - SURFACE_SHIP_SURFACE_FOLLOW_STRENGTH, dt * 60);
    const y = this.container.y + (targetY - this.container.y) * ease;

    this.container.setPosition(x, y);

    // Despawn once fully beyond the opposite edge.
    if (this.direction === "right") {
      if (x - this.halfWidth > width + SURFACE_SHIP_DESPAWN_MARGIN) {
        this.deactivate();
        return true;
      }
    } else if (x + this.halfWidth < -SURFACE_SHIP_DESPAWN_MARGIN) {
      this.deactivate();
      return true;
    }

    return false;
  }

  /**
   * Applies damage. Deactivates when HP hits zero.
   * @returns true if this hit destroyed the ship (HP reached zero this call).
   */
  takeDamage(amount: number): boolean {
    if (!this.isActive) return false;

    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.deactivate();
      return true;
    }

    // Debug-only readability: darken as HP drops. Not UI, no health bar.
    this.applyHpTint();
    return false;
  }

  /**
   * Collision bounds. Extends below the hull by COLLISION_DEPTH so a fast
   * upward projectile reliably overlaps before it despawns at the surface.
   * Writes into `out` when provided to avoid per-frame allocation.
   */
  getBounds(out?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle {
    const rect = out ?? new Phaser.Geom.Rectangle();
    rect.setTo(
      this.container.x - this.halfWidth,
      this.container.y - this.halfHeight,
      SURFACE_SHIP_WIDTH,
      SURFACE_SHIP_HEIGHT + SURFACE_SHIP_COLLISION_DEPTH
    );
    return rect;
  }

  /**
   * Point a dropped torpedo enters the water from: the ship's horizontal centre,
   * just below the hull near the surface. Writes into `out` when provided so the
   * drop controller allocates nothing. (Step 6)
   */
  getTorpedoDropPoint(out?: { x: number; y: number }): { x: number; y: number } {
    const target = out ?? { x: 0, y: 0 };
    target.x = this.container.x;
    target.y = this.container.y + SHIP_TORPEDO_DROP_Y_OFFSET;
    return target;
  }

  /** Returns the ship to the pool (inactive, hidden). */
  deactivate(): void {
    this.isActive = false;
    this.container.setActive(false).setVisible(false);
  }

  destroy(): void {
    this.container.destroy();
  }

  /** Tints the hull from full HP (bright) toward damaged (dark). Debug-only. */
  private applyHpTint(): void {
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    // Lerp 0x602218 (hurt) -> 0xb5503a (healthy) on each channel.
    const r = Math.round(0x60 + (0xb5 - 0x60) * ratio);
    const g = Math.round(0x22 + (0x50 - 0x22) * ratio);
    const b = Math.round(0x18 + (0x3a - 0x18) * ratio);
    this.hull.setFillStyle((r << 16) | (g << 8) | b);
  }
}
