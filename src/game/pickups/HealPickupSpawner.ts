import type { HealPickupPool } from "./HealPickupPool";
import type { WaterEngine } from "../water/WaterEngine";
import type {
  HealPickupSpawnConfig,
  HealPickupSpawnerDebugData,
} from "./PickupTypes";
import {
  HEAL_PICKUP_SPAWN_INTERVAL_MIN_MS,
  HEAL_PICKUP_SPAWN_INTERVAL_MAX_MS,
  HEAL_PICKUP_MAX_ACTIVE,
  HEAL_PICKUP_SPAWN_MARGIN_X,
  HEAL_PICKUP_SURFACE_PADDING,
  HEAL_PICKUP_BOTTOM_PADDING,
  HEAL_PICKUP_MIN_SPAWN_DISTANCE_FROM_SUB,
  HEAL_PICKUP_BASE_SPEED_X_MIN,
  HEAL_PICKUP_BASE_SPEED_X_MAX,
} from "../constants/gameConstants";

/** Attempts to find a spawn y that clears the submarine before giving up. */
const SPAWN_Y_ATTEMPTS = 4;

/**
 * HealPickupSpawner
 *
 * Spawns rare heal pickups. A long randomized countdown drives entries from
 * beyond the right edge, below the animated surface, in the underwater band.
 * Capped at one active pickup. When the player is already at full health a due
 * spawn is skipped (timer rerolled) so heals stay rare and never pop the
 * instant after taking damage.
 *
 * No other pickup kinds, no powerups, no score ties — intentionally minimal.
 */
export class HealPickupSpawner {
  private readonly pool: HealPickupPool;

  /** Reused spawn config so a spawn attempt allocates nothing. */
  private readonly config: HealPickupSpawnConfig = {
    x: 0,
    y: 0,
    velocityX: 0,
    velocityY: 0,
    driftSeed: 0,
  };

  private timerMs = 0;

  constructor(pool: HealPickupPool) {
    this.pool = pool;
    this.timerMs = this.randomInterval();
  }

  /**
   * Advances the spawn timer. Spawns only when due, below the active cap, and
   * the player needs health. Submarine position is supplied so the spawn y can
   * avoid the sub if possible.
   */
  update(
    deltaMs: number,
    water: WaterEngine,
    width: number,
    height: number,
    subX: number,
    subY: number,
    healthBelowMax: boolean
  ): void {
    this.timerMs -= deltaMs;
    if (this.timerMs > 0) return;

    // Reroll (skip) when at capacity or the player is at full health: keeps
    // heals rare and avoids an instant heal right after the player is hit.
    if (!healthBelowMax || this.pool.getActiveCount() >= HEAL_PICKUP_MAX_ACTIVE) {
      this.timerMs = this.randomInterval();
      return;
    }

    this.buildConfig(water, width, height, subX, subY);
    this.pool.spawn(this.config); // false (exhausted) is harmless; retry next tick
    this.timerMs = this.randomInterval();
  }

  /**
   * Fills the reused config with a fresh pickup entering from off the right
   * edge, inside the underwater band [surface + padding, bottom - padding].
   * Clamps safely on tiny screens, and tries a few y values to clear the sub.
   */
  private buildConfig(
    water: WaterEngine,
    width: number,
    height: number,
    subX: number,
    subY: number
  ): void {
    const x = width + HEAL_PICKUP_SPAWN_MARGIN_X;

    const surfaceY = water.getSurfaceY(x);
    let yMin = surfaceY + HEAL_PICKUP_SURFACE_PADDING;
    let yMax = height - HEAL_PICKUP_BOTTOM_PADDING;
    if (yMin > yMax) {
      const mid = (surfaceY + height) / 2;
      yMin = mid;
      yMax = mid;
    }

    let y = yMin;
    for (let i = 0; i < SPAWN_Y_ATTEMPTS; i++) {
      y = yMin + Math.random() * (yMax - yMin);
      if (
        Math.hypot(x - subX, y - subY) >= HEAL_PICKUP_MIN_SPAWN_DISTANCE_FROM_SUB
      ) {
        break;
      }
    }

    this.config.x = x;
    this.config.y = y;
    this.config.velocityX =
      HEAL_PICKUP_BASE_SPEED_X_MIN +
      Math.random() * (HEAL_PICKUP_BASE_SPEED_X_MAX - HEAL_PICKUP_BASE_SPEED_X_MIN);
    this.config.velocityY = 0;
    this.config.driftSeed = Math.random() * Math.PI * 2;
  }

  private randomInterval(): number {
    return (
      HEAL_PICKUP_SPAWN_INTERVAL_MIN_MS +
      Math.random() *
        (HEAL_PICKUP_SPAWN_INTERVAL_MAX_MS - HEAL_PICKUP_SPAWN_INTERVAL_MIN_MS)
    );
  }

  getDebugData(out?: HealPickupSpawnerDebugData): HealPickupSpawnerDebugData {
    const data = out ?? { nextSpawnInMs: 0, maxActive: HEAL_PICKUP_MAX_ACTIVE };
    data.nextSpawnInMs = Math.max(0, this.timerMs);
    data.maxActive = HEAL_PICKUP_MAX_ACTIVE;
    return data;
  }
}
