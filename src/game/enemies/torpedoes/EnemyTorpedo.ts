import Phaser from "phaser";
import type { EnemyTorpedoSpawnConfig } from "./TorpedoTypes";
import {
  ENEMY_TORPEDO_WIDTH,
  ENEMY_TORPEDO_HEIGHT,
  ENEMY_TORPEDO_SPEED,
  ENEMY_TORPEDO_MAX_LIFETIME_MS,
  ENEMY_TORPEDO_WATER_CURRENT_INFLUENCE,
  ENEMY_TORPEDO_MAX_DRIFT_X,
  ENEMY_TORPEDO_VELOCITY_Y_MIN_FACTOR,
  ENEMY_TORPEDO_VELOCITY_Y_MAX_FACTOR,
  ENEMY_TORPEDO_BOUNDS_MARGIN,
} from "../../constants/gameConstants";

/** Largest physics step (s); guards against tab-stall teleporting. */
const MAX_DELTA_SECONDS = 0.05;

/** Vertical velocity is held inside this band so torpedoes always sink. */
const VELOCITY_Y_MIN = ENEMY_TORPEDO_SPEED * ENEMY_TORPEDO_VELOCITY_Y_MIN_FACTOR;
const VELOCITY_Y_MAX = ENEMY_TORPEDO_SPEED * ENEMY_TORPEDO_VELOCITY_Y_MAX_FACTOR;

/**
 * EnemyTorpedo
 *
 * A single pooled enemy torpedo dropped by a surface ship. Pure kinematics: it
 * owns one placeholder container (body + downward nose) and integrates its own
 * motion, but knows nothing about the WaterEngine — the pool samples the
 * current and feeds plain numbers in, mirroring PlayerProjectile.
 *
 * Travels downward into the water. Water current accumulates into velocity, but
 * both axes are clamped (horizontal drift bounded; vertical kept positive) so
 * the torpedo stays mostly vertical, readable, and dodgeable. No homing, no
 * acceleration toward the player, no explosion. Reused via spawn()/deactivate().
 */
export class EnemyTorpedo {
  private readonly container: Phaser.GameObjects.Container;
  private readonly halfWidth = ENEMY_TORPEDO_WIDTH / 2;
  private readonly halfHeight = ENEMY_TORPEDO_HEIGHT / 2;

  private velocityX = 0;
  private velocityY = 0;
  private lifetimeMs = 0;
  private isActive = false;

  constructor(scene: Phaser.Scene, depth = 7) {
    // Placeholder body. Menacing red, visually distinct from the player's small
    // yellow projectile. No art, no texture.
    const body = scene.add
      .rectangle(0, 0, ENEMY_TORPEDO_WIDTH, ENEMY_TORPEDO_HEIGHT, 0xff5a3c)
      .setStrokeStyle(1, 0xffd0c2);

    // Small nose pointing down so the travel direction reads at a glance.
    const nose = scene.add.triangle(
      0,
      ENEMY_TORPEDO_HEIGHT / 2,
      -ENEMY_TORPEDO_WIDTH / 2,
      0,
      ENEMY_TORPEDO_WIDTH / 2,
      0,
      0,
      ENEMY_TORPEDO_WIDTH,
      0xffd0c2
    );

    this.container = scene.add
      .container(0, 0, [body, nose])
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

  /** Activates this torpedo at the given spawn config. */
  spawn(config: EnemyTorpedoSpawnConfig): void {
    this.container.setPosition(config.x, config.y).setActive(true).setVisible(true);
    this.velocityX = config.velocityX;
    this.velocityY = config.velocityY;
    this.lifetimeMs = 0;
    this.isActive = true;
  }

  /**
   * Advances one frame. The pool supplies the water current at the torpedo.
   * Current accumulates into velocity (per the spec) but is clamped so the
   * torpedo keeps sinking and never drifts across the whole screen. Despawns
   * on leaving the visible bounds or exceeding lifetime; submarine collision is
   * resolved by the pool, which calls deactivate() on a hit.
   */
  update(
    deltaMs: number,
    currentX: number,
    currentY: number,
    width: number,
    height: number
  ): void {
    if (!this.isActive) return;

    this.lifetimeMs += deltaMs;
    if (this.lifetimeMs >= ENEMY_TORPEDO_MAX_LIFETIME_MS) {
      this.deactivate();
      return;
    }

    const dt = Math.min(deltaMs / 1000, MAX_DELTA_SECONDS);

    // Accumulate current, then clamp: horizontal sway stays subtle, vertical
    // stays in a positive band so the torpedo always travels downward.
    this.velocityX += currentX * dt * ENEMY_TORPEDO_WATER_CURRENT_INFLUENCE;
    this.velocityY += currentY * dt * ENEMY_TORPEDO_WATER_CURRENT_INFLUENCE;
    this.velocityX = Phaser.Math.Clamp(
      this.velocityX,
      -ENEMY_TORPEDO_MAX_DRIFT_X,
      ENEMY_TORPEDO_MAX_DRIFT_X
    );
    this.velocityY = Phaser.Math.Clamp(this.velocityY, VELOCITY_Y_MIN, VELOCITY_Y_MAX);

    const nx = this.container.x + this.velocityX * dt;
    const ny = this.container.y + this.velocityY * dt;
    this.container.setPosition(nx, ny);

    // Despawn when off the active area (most often once it sinks past bottom).
    const m = ENEMY_TORPEDO_BOUNDS_MARGIN;
    if (nx < -m || nx > width + m || ny < -m || ny > height + m) {
      this.deactivate();
    }
  }

  /**
   * Axis-aligned bounds for collision tests. Writes into `out` when provided so
   * the per-frame collision loop allocates nothing.
   */
  getBounds(out?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle {
    const rect = out ?? new Phaser.Geom.Rectangle();
    rect.setTo(
      this.container.x - this.halfWidth,
      this.container.y - this.halfHeight,
      ENEMY_TORPEDO_WIDTH,
      ENEMY_TORPEDO_HEIGHT
    );
    return rect;
  }

  /** Returns the torpedo to the pool (inactive, hidden). */
  deactivate(): void {
    this.isActive = false;
    this.container.setActive(false).setVisible(false);
  }

  destroy(): void {
    this.container.destroy();
  }
}
