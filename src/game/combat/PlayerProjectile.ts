import Phaser from "phaser";
import type { ProjectileSpawnConfig } from "./WeaponTypes";
import {
  PLAYER_PROJECTILE_WIDTH,
  PLAYER_PROJECTILE_HEIGHT,
  PLAYER_PROJECTILE_MAX_LIFETIME_MS,
  PLAYER_PROJECTILE_WATER_CURRENT_INFLUENCE,
  PLAYER_PROJECTILE_BOUNDS_MARGIN,
} from "../constants/gameConstants";

/** Largest physics step (s); guards against tab-stall teleporting. */
const MAX_DELTA_SECONDS = 0.05;

/**
 * PlayerProjectile
 *
 * A single pooled projectile. Pure kinematics: it owns one placeholder
 * rectangle and integrates its own motion, but knows nothing about the water
 * engine — the pool samples the current/surface and feeds plain numbers in.
 * Reused via spawn()/deactivate(); never recreated per shot.
 */
export class PlayerProjectile {
  private readonly rect: Phaser.GameObjects.Rectangle;
  private readonly halfWidth = PLAYER_PROJECTILE_WIDTH / 2;
  private readonly halfHeight = PLAYER_PROJECTILE_HEIGHT / 2;

  private velocityX = 0;
  private velocityY = 0;
  private lifetimeMs = 0;
  private isActive = false;

  constructor(scene: Phaser.Scene, depth = 8) {
    this.rect = scene.add
      .rectangle(
        0,
        0,
        PLAYER_PROJECTILE_WIDTH,
        PLAYER_PROJECTILE_HEIGHT,
        0xfff2a8
      )
      .setDepth(depth)
      .setActive(false)
      .setVisible(false);
  }

  get active(): boolean {
    return this.isActive;
  }

  get x(): number {
    return this.rect.x;
  }

  get y(): number {
    return this.rect.y;
  }

  /** Activates this projectile at the given spawn config. */
  spawn(config: ProjectileSpawnConfig): void {
    this.rect.setPosition(config.x, config.y).setActive(true).setVisible(true);
    this.velocityX = config.velocityX;
    this.velocityY = config.velocityY;
    this.lifetimeMs = 0;
    this.isActive = true;
  }

  /**
   * Advances one frame. The pool supplies the water current at the projectile
   * and the animated surface Y at the projectile's x. Despawns on surface
   * contact, leaving bounds, or exceeding lifetime.
   */
  update(
    deltaMs: number,
    currentX: number,
    currentY: number,
    surfaceY: number,
    width: number,
    height: number
  ): void {
    if (!this.isActive) return;

    this.lifetimeMs += deltaMs;
    if (this.lifetimeMs >= PLAYER_PROJECTILE_MAX_LIFETIME_MS) {
      this.deactivate();
      return;
    }

    const dt = Math.min(deltaMs / 1000, MAX_DELTA_SECONDS);

    // Weapon velocity + a subtle current nudge (not accumulated, so aim holds).
    const driftX = currentX * PLAYER_PROJECTILE_WATER_CURRENT_INFLUENCE;
    const driftY = currentY * PLAYER_PROJECTILE_WATER_CURRENT_INFLUENCE;
    const nx = this.rect.x + (this.velocityX + driftX) * dt;
    const ny = this.rect.y + (this.velocityY + driftY) * dt;
    this.rect.setPosition(nx, ny);

    // Despawn once the leading (top) edge reaches the animated water surface.
    if (ny - this.halfHeight <= surfaceY) {
      this.deactivate();
      return;
    }

    // Despawn when off the active area.
    const m = PLAYER_PROJECTILE_BOUNDS_MARGIN;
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
      this.rect.x - this.halfWidth,
      this.rect.y - this.halfHeight,
      PLAYER_PROJECTILE_WIDTH,
      PLAYER_PROJECTILE_HEIGHT
    );
    return rect;
  }

  /** Returns the projectile to the pool (inactive, hidden). */
  deactivate(): void {
    this.isActive = false;
    this.rect.setActive(false).setVisible(false);
  }

  destroy(): void {
    this.rect.destroy();
  }
}
