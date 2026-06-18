import Phaser from "phaser";
import { SurfaceShip } from "./SurfaceShip";
import type { ShipSpawnConfig, ShipDebugData, ShipHitResult } from "./ShipTypes";
import type { WaterEngine } from "../water/WaterEngine";
import { SURFACE_SHIP_POOL_SIZE } from "../constants/gameConstants";

/**
 * SurfaceShipPool
 *
 * Fixed-size pool of reusable ships. Never allocates a ship at spawn time — it
 * hands back an inactive one or fails gracefully when full. Owns the per-frame
 * surface sampling (so ships stay decoupled from the water engine) and is the
 * single source of truth for spawned / destroyed counts.
 *
 * Collision resolution runs through this pool via tryHit(): keeping it here
 * means destroyedCount is incremented in exactly one place, and GameScene stays
 * a thin orchestrator.
 */
export class SurfaceShipPool {
  private readonly ships: SurfaceShip[] = [];

  private spawnedCount = 0;
  private destroyedCount = 0;

  /** Reused bounds rect for one ship during a hit test; never allocates. */
  private readonly shipBoundsScratch = new Phaser.Geom.Rectangle();

  constructor(scene: Phaser.Scene, size: number = SURFACE_SHIP_POOL_SIZE) {
    for (let i = 0; i < size; i++) {
      this.ships.push(new SurfaceShip(scene));
    }
  }

  /**
   * Activates an inactive ship with the given config.
   * @returns true if one was available, false if the pool is exhausted.
   */
  spawn(config: ShipSpawnConfig): boolean {
    for (let i = 0; i < this.ships.length; i++) {
      const ship = this.ships[i];
      if (!ship.active) {
        ship.spawn(config);
        this.spawnedCount++;
        return true;
      }
    }
    return false; // exhausted — fail gracefully, drop the spawn
  }

  /** Updates every active ship, sampling the surface at each one's position. */
  update(deltaMs: number, water: WaterEngine, width: number): void {
    for (let i = 0; i < this.ships.length; i++) {
      const ship = this.ships[i];
      if (!ship.active) continue;
      const surfaceY = water.getSurfaceY(ship.x);
      ship.update(deltaMs, surfaceY, width);
    }
  }

  /**
   * Tests one projectile's bounds against active ships. On the first overlap it
   * applies `damage`, increments destroyedCount if that hit was fatal, and
   * reports the outcome so the caller can consume the projectile and award
   * kill score. Each call resolves at most one ship, so a projectile can never
   * damage two ships (and thus can never award a kill twice).
   *
   * @returns "miss" (no overlap), "hit" (damaged, alive), or "killed".
   */
  tryHit(projectileBounds: Phaser.Geom.Rectangle, damage: number): ShipHitResult {
    for (let i = 0; i < this.ships.length; i++) {
      const ship = this.ships[i];
      if (!ship.active) continue;

      const shipBounds = ship.getBounds(this.shipBoundsScratch);
      if (Phaser.Geom.Rectangle.Overlaps(projectileBounds, shipBounds)) {
        const destroyed = ship.takeDamage(damage);
        if (destroyed) {
          this.destroyedCount++;
          return "killed";
        }
        return "hit";
      }
    }
    return "miss";
  }

  /**
   * Read-only view of the backing array, for the torpedo drop controller.
   * Returns the live array (no copy) so iterating it allocates nothing; callers
   * must not mutate it and must skip inactive entries themselves.
   */
  getAll(): readonly SurfaceShip[] {
    return this.ships;
  }

  getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.ships.length; i++) {
      if (this.ships[i].active) count++;
    }
    return count;
  }

  getCapacity(): number {
    return this.ships.length;
  }

  getDebugData(out?: ShipDebugData): ShipDebugData {
    const active = this.getActiveCount();
    const data = out ?? {
      activeCount: 0,
      pooledCount: 0,
      spawnedCount: 0,
      destroyedCount: 0,
    };
    data.activeCount = active;
    data.pooledCount = this.ships.length - active;
    data.spawnedCount = this.spawnedCount;
    data.destroyedCount = this.destroyedCount;
    return data;
  }

  destroy(): void {
    for (let i = 0; i < this.ships.length; i++) this.ships[i].destroy();
    this.ships.length = 0;
  }
}
