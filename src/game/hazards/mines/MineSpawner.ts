import type { MinePool } from "./MinePool";
import type { WaterEngine } from "../../water/WaterEngine";
import type { MineSpawnConfig, MineSpawnerDebugData } from "./MineTypes";
import type { DifficultyState } from "../../difficulty/DifficultyTypes";
import {
  MINE_SPAWN_MARGIN_X,
  MINE_SURFACE_PADDING,
  MINE_BOTTOM_PADDING,
  MINE_MIN_SPAWN_DISTANCE_FROM_SUB,
  MINE_BASE_SPEED_X_MIN,
  MINE_BASE_SPEED_X_MAX,
  DIFFICULTY_MINE_SPAWN_MIN_MS,
  DIFFICULTY_MINE_SPAWN_MAX_MS,
  DIFFICULTY_MINE_MAX_ACTIVE,
} from "../../constants/gameConstants";

/** Attempts to find a spawn y that clears the submarine before giving up. */
const SPAWN_Y_ATTEMPTS = 4;

/**
 * MineSpawner
 *
 * Decides when a new mine appears. A countdown timer drives randomized spawn
 * intervals; each mine enters from beyond the right edge, below the animated
 * surface, somewhere in the underwater band, and drifts leftward. The
 * active-mine cap is respected so the field never floods — when the pool is at
 * capacity the timer holds at zero and fires the instant a slot frees up.
 *
 * Step 8: spawn interval, max-active cap and mine speed all come from the live
 * DifficultyState passed in each update. New mines reflect current difficulty;
 * already active mines keep their spawn-time speed. No mine variants, no
 * chain/magnetic mines, no AI — intentionally simple.
 */
export class MineSpawner {
  private readonly pool: MinePool;

  /** Reused spawn config so a spawn attempt allocates nothing. */
  private readonly config: MineSpawnConfig = {
    x: 0,
    y: 0,
    velocityX: 0,
    velocityY: 0,
    driftSeed: 0,
  };

  private timerMs = 0;
  /** Last cap seen during update, surfaced through getDebugData. */
  private currentMaxActive: number = DIFFICULTY_MINE_MAX_ACTIVE[0];

  constructor(pool: MinePool) {
    this.pool = pool;
    // First delay seeded from the calm (phase 0) range; difficulty drives the rest.
    this.timerMs = this.randomInterval(
      DIFFICULTY_MINE_SPAWN_MIN_MS[0],
      DIFFICULTY_MINE_SPAWN_MAX_MS[0]
    );
  }

  /**
   * Advances the spawn timer and spawns when ready and below the active cap.
   * Submarine position is supplied so the spawn y can avoid the sub if possible.
   */
  update(
    deltaMs: number,
    water: WaterEngine,
    width: number,
    height: number,
    subX: number,
    subY: number,
    difficulty: DifficultyState
  ): void {
    this.currentMaxActive = difficulty.mineMaxActive;

    this.timerMs -= deltaMs;
    if (this.timerMs > 0) return;

    // Hold at zero (don't go negative-deep) while at capacity, so we fire
    // promptly once a slot frees rather than after a fresh full interval.
    if (this.pool.getActiveCount() >= difficulty.mineMaxActive) {
      this.timerMs = 0;
      return;
    }

    this.buildConfig(water, width, height, subX, subY, difficulty);
    this.pool.spawn(this.config); // false (exhausted) is harmless; retry next tick
    this.timerMs = this.randomInterval(
      difficulty.mineSpawnIntervalMinMs,
      difficulty.mineSpawnIntervalMaxMs
    );
  }

  /**
   * Fills the reused config with a fresh mine entering from off the right edge,
   * inside the underwater band [surface + padding, bottom - padding]. Clamps
   * safely on tiny screens, and tries a few y values to clear the submarine.
   */
  private buildConfig(
    water: WaterEngine,
    width: number,
    height: number,
    subX: number,
    subY: number,
    difficulty: DifficultyState
  ): void {
    const x = width + MINE_SPAWN_MARGIN_X;

    // Underwater band at the spawn x. Never above the animated surface.
    const surfaceY = water.getSurfaceY(x);
    let yMin = surfaceY + MINE_SURFACE_PADDING;
    let yMax = height - MINE_BOTTOM_PADDING;
    if (yMin > yMax) {
      // Screen too short for the full band — collapse to a safe midpoint.
      const mid = (surfaceY + height) / 2;
      yMin = mid;
      yMax = mid;
    }

    // Try a few y values; keep the first that clears the sub, else last drawn.
    let y = yMin;
    for (let i = 0; i < SPAWN_Y_ATTEMPTS; i++) {
      y = yMin + Math.random() * (yMax - yMin);
      if (Math.hypot(x - subX, y - subY) >= MINE_MIN_SPAWN_DISTANCE_FROM_SUB) {
        break;
      }
    }

    this.config.x = x;
    this.config.y = y;
    // Leftward base speed (negative) scaled by the difficulty speed multiplier.
    const baseSpeed =
      MINE_BASE_SPEED_X_MIN +
      Math.random() * (MINE_BASE_SPEED_X_MAX - MINE_BASE_SPEED_X_MIN);
    this.config.velocityX = baseSpeed * difficulty.mineSpeedMultiplier;
    this.config.velocityY = 0;
    this.config.driftSeed = Math.random() * Math.PI * 2;
  }

  private randomInterval(minMs: number, maxMs: number): number {
    return minMs + Math.random() * (maxMs - minMs);
  }

  getDebugData(out?: MineSpawnerDebugData): MineSpawnerDebugData {
    const data = out ?? { nextSpawnInMs: 0, maxActive: this.currentMaxActive };
    data.nextSpawnInMs = Math.max(0, this.timerMs);
    data.maxActive = this.currentMaxActive;
    return data;
  }
}
