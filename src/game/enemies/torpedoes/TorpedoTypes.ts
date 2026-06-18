/**
 * Plain data types for the enemy torpedo system (Step 6). No Phaser dependency
 * in the data layer — shared between the torpedo entity, its pool, and the drop
 * controller. Mirrors the player WeaponTypes shape for consistency.
 */

/** Everything needed to (re)launch a pooled torpedo from a ship. */
export interface EnemyTorpedoSpawnConfig {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
}

/** Snapshot of torpedo pool state for the debug overlay. */
export interface EnemyTorpedoDebugData {
  activeCount: number;
  pooledCount: number;
  droppedCount: number;
  /**
   * Debug-only count of torpedoes that struck the submarine. Step 6 registers
   * a hit as a debug event only — no player health, no game over yet.
   */
  submarineHitCount: number;
}

/** Snapshot of the drop controller state for the debug overlay. */
export interface ShipTorpedoDropDebugData {
  /** Milliseconds until the next drop attempt. */
  nextDropMs: number;
  maxActive: number;
}
