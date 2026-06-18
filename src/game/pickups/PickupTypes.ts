/**
 * Plain data types for the pickup system (Step 9). No Phaser dependency in the
 * data layer — shared between the pickup entity, its pool, and the spawner.
 * Mirrors the mine/hazard type shapes for consistency.
 */

/** Only one pickup kind for now. Extends cleanly if more are added later. */
export type PickupKind = "heal";

/** Everything needed to (re)launch a pooled heal pickup from the spawner. */
export interface HealPickupSpawnConfig {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  /** Phase offset for the deterministic vertical bob; distinct per pickup. */
  driftSeed: number;
}

/** Snapshot of heal pickup pool state for the debug overlay. */
export interface HealPickupDebugData {
  activeCount: number;
  pooledCount: number;
  spawnedCount: number;
  collectedCount: number;
}

/** Snapshot of heal spawner state for the debug overlay. */
export interface HealPickupSpawnerDebugData {
  /** Milliseconds until the next spawn attempt. */
  nextSpawnInMs: number;
  maxActive: number;
}
