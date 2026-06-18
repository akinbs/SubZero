/**
 * Plain data types for the surface-ship enemy system (Step 5). No Phaser
 * dependency in the data layer — shared between the ship entity, its pool, and
 * the spawner. Built to extend cleanly toward torpedo behaviour next step.
 */

/** Which way a ship travels across the surface. */
export type ShipDirection = "left" | "right";

/**
 * Outcome of a projectile-vs-ship hit test (Step 10). A string-literal union so
 * the per-frame collision loop allocates nothing while still reporting kills.
 * "miss" = no overlap; "hit" = damaged but alive; "killed" = HP reached zero.
 */
export type ShipHitResult = "miss" | "hit" | "killed";

/** Everything needed to (re)launch a pooled ship from the spawner. */
export interface ShipSpawnConfig {
  x: number;
  y: number;
  direction: ShipDirection;
  /** Horizontal speed magnitude (px/s); always positive. */
  speed: number;
  maxHp: number;
}

/** Snapshot of pool state for the debug overlay. */
export interface ShipDebugData {
  activeCount: number;
  pooledCount: number;
  spawnedCount: number;
  destroyedCount: number;
}

/** Snapshot of spawner state for the debug overlay. */
export interface ShipSpawnerDebugData {
  /** Milliseconds until the next spawn attempt. */
  nextSpawnMs: number;
  maxActive: number;
}
