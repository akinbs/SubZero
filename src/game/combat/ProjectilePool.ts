import Phaser from "phaser";
import { PlayerProjectile } from "./PlayerProjectile";
import type { ProjectileSpawnConfig } from "./WeaponTypes";
import type { WaterEngine } from "../water/WaterEngine";
import type { WaterCurrentVector } from "../water/WaterTypes";
import { PLAYER_PROJECTILE_POOL_SIZE } from "../constants/gameConstants";

/**
 * ProjectilePool
 *
 * Fixed-size pool of reusable projectiles. Never allocates a projectile at
 * fire time — it hands back an inactive one or fails gracefully when full.
 * Owns the per-frame water sampling so individual projectiles stay decoupled
 * from the water engine, and reuses one scratch vector to avoid allocations.
 */
export class ProjectilePool {
  private readonly projectiles: PlayerProjectile[] = [];
  private readonly scratch: WaterCurrentVector = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, size: number = PLAYER_PROJECTILE_POOL_SIZE) {
    for (let i = 0; i < size; i++) {
      this.projectiles.push(new PlayerProjectile(scene));
    }
  }

  /**
   * Activates an inactive projectile with the given config.
   * @returns true if one was available, false if the pool is exhausted.
   */
  fire(config: ProjectileSpawnConfig): boolean {
    for (const projectile of this.projectiles) {
      if (!projectile.active) {
        projectile.spawn(config);
        return true;
      }
    }
    return false; // exhausted — fail gracefully, drop the shot
  }

  /** Updates every active projectile, sampling water at each one's position. */
  update(deltaMs: number, water: WaterEngine, width: number, height: number): void {
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      const current = water.getCurrentAt(projectile.x, projectile.y, this.scratch);
      const surfaceY = water.getSurfaceY(projectile.x);
      projectile.update(
        deltaMs,
        current.x,
        current.y,
        surfaceY,
        width,
        height
      );
    }
  }

  /**
   * Read-only view of the backing array for the collision coordinator. Returns
   * the live array (no copy) so iterating it allocates nothing; callers must
   * not mutate it and must skip inactive entries themselves.
   */
  getAll(): readonly PlayerProjectile[] {
    return this.projectiles;
  }

  getActiveCount(): number {
    let count = 0;
    for (const projectile of this.projectiles) {
      if (projectile.active) count++;
    }
    return count;
  }

  getCapacity(): number {
    return this.projectiles.length;
  }

  getPooledCount(): number {
    return this.projectiles.length - this.getActiveCount();
  }

  destroy(): void {
    for (const projectile of this.projectiles) projectile.destroy();
    this.projectiles.length = 0;
  }
}
