/**
 * Plain data types for the underwater mine hazard system (Step 7). No Phaser
 * dependency in the data layer — shared between the mine entity, its pool, and
 * the spawner. Mirrors the ship / torpedo type shapes for consistency.
 */

/** Everything needed to (re)launch a pooled mine from the spawner. */
export interface MineSpawnConfig {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  /** Phase offset for the deterministic vertical bob; distinct per mine. */
  driftSeed: number;
}

/** Snapshot of mine pool state for the debug overlay. */
export interface MineDebugData {
  activeCount: number;
  pooledCount: number;
  spawnedCount: number;
  /**
   * Debug-only count of mines that struck the submarine. Step 7 registers a hit
   * as a debug event only — no player health, no game over yet.
   */
  submarineHitCount: number;
}

/** Snapshot of spawner state for the debug overlay. */
export interface MineSpawnerDebugData {
  /** Milliseconds until the next spawn attempt. */
  nextSpawnInMs: number;
  maxActive: number;
}
