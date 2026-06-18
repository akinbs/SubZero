import type { SurfaceShipPool } from "../SurfaceShipPool";
import type { EnemyTorpedoPool } from "./EnemyTorpedoPool";
import type { EnemyTorpedoSpawnConfig, ShipTorpedoDropDebugData } from "./TorpedoTypes";
import type { DifficultyState } from "../../difficulty/DifficultyTypes";
import {
  DIFFICULTY_TORPEDO_DROP_MIN_MS,
  DIFFICULTY_TORPEDO_DROP_MAX_MS,
  DIFFICULTY_TORPEDO_MAX_ACTIVE,
  ENEMY_TORPEDO_SPEED,
} from "../../constants/gameConstants";

/**
 * ShipTorpedoDropController
 *
 * Decides when surface ships drop torpedoes. A single global countdown timer
 * drives randomized drop intervals; on each fire it picks one random *active*
 * ship and drops a torpedo straight down from it.
 *
 * One global timer (rather than per-ship timers) is deliberate: ships are
 * pooled and reused, so per-ship timers keyed by identity would be fragile.
 * Reading the pool's live active list at fire time sidesteps that entirely.
 *
 * The active-torpedo cap keeps early gameplay calm — while at capacity the
 * timer holds at zero and fires the instant a slot frees. No targeting, no
 * prediction, no burst fire (intentionally simple).
 *
 * Step 8: drop interval, max-active cap and torpedo speed all come from the
 * live DifficultyState passed in each update. New torpedoes reflect current
 * difficulty; already active torpedoes keep their drop-time speed.
 */
export class ShipTorpedoDropController {
  private readonly shipPool: SurfaceShipPool;
  private readonly torpedoPool: EnemyTorpedoPool;

  /** Reused drop point + spawn config so a drop allocates nothing. */
  private readonly dropPoint = { x: 0, y: 0 };
  private readonly config: EnemyTorpedoSpawnConfig = {
    x: 0,
    y: 0,
    velocityX: 0,
    velocityY: ENEMY_TORPEDO_SPEED,
  };

  private timerMs = 0;
  /** Last cap seen during update, surfaced through getDebugData. */
  private currentMaxActive: number = DIFFICULTY_TORPEDO_MAX_ACTIVE[0];

  constructor(shipPool: SurfaceShipPool, torpedoPool: EnemyTorpedoPool) {
    this.shipPool = shipPool;
    this.torpedoPool = torpedoPool;
    // First delay seeded from the calm (phase 0) range; difficulty drives the rest.
    this.timerMs = this.randomInterval(
      DIFFICULTY_TORPEDO_DROP_MIN_MS[0],
      DIFFICULTY_TORPEDO_DROP_MAX_MS[0]
    );
  }

  /** Advances the drop timer and drops from a random active ship when ready. */
  update(deltaMs: number, difficulty: DifficultyState): void {
    this.currentMaxActive = difficulty.torpedoMaxActive;

    this.timerMs -= deltaMs;
    if (this.timerMs > 0) return;

    // Hold at zero while at the torpedo cap, so we fire promptly once a slot
    // frees rather than after a fresh full interval.
    if (this.torpedoPool.getActiveCount() >= difficulty.torpedoMaxActive) {
      this.timerMs = 0;
      return;
    }

    const ship = this.pickRandomActiveShip();
    if (ship === null) {
      // No ships on screen — recheck soon rather than burning a long interval.
      this.timerMs = 0;
      return;
    }

    ship.getTorpedoDropPoint(this.dropPoint);
    this.config.x = this.dropPoint.x;
    this.config.y = this.dropPoint.y;
    this.config.velocityX = 0;
    this.config.velocityY = ENEMY_TORPEDO_SPEED * difficulty.torpedoSpeedMultiplier;
    this.torpedoPool.drop(this.config); // false (exhausted) is harmless; retry next tick

    this.timerMs = this.randomInterval(
      difficulty.torpedoDropIntervalMinMs,
      difficulty.torpedoDropIntervalMaxMs
    );
  }

  /**
   * Picks one active ship uniformly at random without allocating: counts the
   * actives, chooses an index, then walks to it. Returns null if none active.
   */
  private pickRandomActiveShip() {
    const ships = this.shipPool.getAll();

    let activeCount = 0;
    for (let i = 0; i < ships.length; i++) {
      if (ships[i].active) activeCount++;
    }
    if (activeCount === 0) return null;

    let target = Math.floor(Math.random() * activeCount);
    for (let i = 0; i < ships.length; i++) {
      if (!ships[i].active) continue;
      if (target === 0) return ships[i];
      target--;
    }
    return null; // unreachable, but keeps the return type honest
  }

  private randomInterval(minMs: number, maxMs: number): number {
    return minMs + Math.random() * (maxMs - minMs);
  }

  getDebugData(out?: ShipTorpedoDropDebugData): ShipTorpedoDropDebugData {
    const data = out ?? { nextDropMs: 0, maxActive: this.currentMaxActive };
    data.nextDropMs = Math.max(0, this.timerMs);
    data.maxActive = this.currentMaxActive;
    return data;
  }
}
