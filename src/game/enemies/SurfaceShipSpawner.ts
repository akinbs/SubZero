import type { SurfaceShipPool } from "./SurfaceShipPool";
import type { WaterEngine } from "../water/WaterEngine";
import type {
  ShipDirection,
  ShipSpawnConfig,
  ShipSpawnerDebugData,
} from "./ShipTypes";
import type { DifficultyState } from "../difficulty/DifficultyTypes";
import {
  SURFACE_SHIP_SPEED_MIN,
  SURFACE_SHIP_SPEED_MAX,
  SURFACE_SHIP_SPAWN_MARGIN,
  SURFACE_SHIP_Y_OFFSET,
  DIFFICULTY_SHIP_SPAWN_MIN_MS,
  DIFFICULTY_SHIP_SPAWN_MAX_MS,
  DIFFICULTY_SHIP_MAX_ACTIVE,
  DIFFICULTY_SHIP_HP,
} from "../constants/gameConstants";

/**
 * SurfaceShipSpawner
 *
 * Decides when a new ship appears. A countdown timer drives randomized spawn
 * intervals; each spawn picks a random direction and speed and enters off one
 * edge. The active-ship cap is respected so the screen never floods — when the
 * pool is at capacity the timer simply holds at zero and fires the instant a
 * slot frees up.
 *
 * Step 8: spawn interval, max-active cap, HP and speed all come from the live
 * DifficultyState passed in each update. The spawner depends only on that plain
 * type, not on the director. New ships reflect current difficulty; already
 * active ships keep their spawn-time tuning.
 */
export class SurfaceShipSpawner {
  private readonly pool: SurfaceShipPool;

  /** Reused spawn config so a spawn attempt allocates nothing. */
  private readonly config: ShipSpawnConfig = {
    x: 0,
    y: 0,
    direction: "right",
    speed: 0,
    maxHp: DIFFICULTY_SHIP_HP[0],
  };

  private timerMs = 0;
  /** Last cap seen during update, surfaced through getDebugData. */
  private currentMaxActive: number = DIFFICULTY_SHIP_MAX_ACTIVE[0];

  constructor(pool: SurfaceShipPool) {
    this.pool = pool;
    // First delay seeded from the calm (phase 0) range; difficulty drives the rest.
    this.timerMs = this.randomInterval(
      DIFFICULTY_SHIP_SPAWN_MIN_MS[0],
      DIFFICULTY_SHIP_SPAWN_MAX_MS[0]
    );
  }

  /** Advances the spawn timer and spawns when ready and below the active cap. */
  update(deltaMs: number, water: WaterEngine, width: number, difficulty: DifficultyState): void {
    this.currentMaxActive = difficulty.shipMaxActive;

    this.timerMs -= deltaMs;
    if (this.timerMs > 0) return;

    // Hold at zero (don't go negative-deep) while at capacity, so we fire
    // promptly once a slot frees rather than after a fresh full interval.
    if (this.pool.getActiveCount() >= difficulty.shipMaxActive) {
      this.timerMs = 0;
      return;
    }

    this.buildConfig(water, width, difficulty);
    this.pool.spawn(this.config); // false (exhausted) is harmless; retry next tick
    this.timerMs = this.randomInterval(
      difficulty.shipSpawnIntervalMinMs,
      difficulty.shipSpawnIntervalMaxMs
    );
  }

  /** Fills the reused config with a fresh random spawn at one screen edge. */
  private buildConfig(water: WaterEngine, width: number, difficulty: DifficultyState): void {
    const direction: ShipDirection = Math.random() < 0.5 ? "left" : "right";
    const x =
      direction === "right"
        ? -SURFACE_SHIP_SPAWN_MARGIN
        : width + SURFACE_SHIP_SPAWN_MARGIN;

    this.config.direction = direction;
    this.config.x = x;
    this.config.y = water.getSurfaceY(x) + SURFACE_SHIP_Y_OFFSET;
    // Base speed range scaled by the current difficulty speed multiplier.
    const baseSpeed =
      SURFACE_SHIP_SPEED_MIN +
      Math.random() * (SURFACE_SHIP_SPEED_MAX - SURFACE_SHIP_SPEED_MIN);
    this.config.speed = baseSpeed * difficulty.shipSpeedMultiplier;
    this.config.maxHp = difficulty.shipHp;
  }

  private randomInterval(minMs: number, maxMs: number): number {
    return minMs + Math.random() * (maxMs - minMs);
  }

  getDebugData(out?: ShipSpawnerDebugData): ShipSpawnerDebugData {
    const data = out ?? { nextSpawnMs: 0, maxActive: this.currentMaxActive };
    data.nextSpawnMs = Math.max(0, this.timerMs);
    data.maxActive = this.currentMaxActive;
    return data;
  }
}
