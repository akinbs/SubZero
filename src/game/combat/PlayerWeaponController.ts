import type { InputState } from "../input/InputState";
import type { ProjectilePool } from "./ProjectilePool";
import type { ProjectileDebugData } from "./WeaponTypes";
import {
  PLAYER_FIRE_COOLDOWN_MS,
  PLAYER_PROJECTILE_SPEED,
} from "../constants/gameConstants";

/** A spawn position. Plain shape so the controller stays decoupled. */
export interface MuzzlePoint {
  x: number;
  y: number;
}

/**
 * PlayerWeaponController
 *
 * Owns the fire cooldown and shot accounting. Each frame it reads the input
 * state and submarine muzzle point and, on a fresh fire request with the
 * cooldown ready, launches one upward projectile through the pool. No
 * auto-fire, no weapon variants — one tap / press = one shot.
 */
export class PlayerWeaponController {
  private readonly pool: ProjectilePool;
  private cooldownRemainingMs = 0;
  private shotsFired = 0;

  constructor(pool: ProjectilePool) {
    this.pool = pool;
  }

  update(deltaMs: number, input: InputState, muzzle: MuzzlePoint): void {
    if (this.cooldownRemainingMs > 0) {
      this.cooldownRemainingMs = Math.max(0, this.cooldownRemainingMs - deltaMs);
    }

    if (input.firePressed && this.cooldownRemainingMs <= 0) {
      const launched = this.pool.fire({
        x: muzzle.x,
        y: muzzle.y,
        velocityX: 0,
        velocityY: -PLAYER_PROJECTILE_SPEED,
      });
      if (launched) {
        this.shotsFired++;
        this.cooldownRemainingMs = PLAYER_FIRE_COOLDOWN_MS;
      }
    }
  }

  /** Total shots launched this run. No-alloc accessor for the score sync. */
  getShotsFired(): number {
    return this.shotsFired;
  }

  getDebugData(): ProjectileDebugData {
    return {
      activeCount: this.pool.getActiveCount(),
      pooledCount: this.pool.getPooledCount(),
      capacity: this.pool.getCapacity(),
      shotsFired: this.shotsFired,
      cooldownRemainingMs: this.cooldownRemainingMs,
    };
  }
}
