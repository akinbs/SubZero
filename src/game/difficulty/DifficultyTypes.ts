/**
 * Plain data types for the difficulty director (Step 8). No Phaser dependency
 * — the spawners and the scene read a DifficultyState by reference. Spawners
 * depend only on this type, never on the director class (no circular deps).
 */

export type DifficultyPhaseName = "calm" | "normal" | "high" | "survival";

/**
 * The full set of tuning values the director emits each frame, plus the meters
 * (elapsed time / intensity / phase) used for debug. One instance is owned and
 * mutated in place by the director; consumers must treat it as read-only.
 */
export interface DifficultyState {
  elapsedMs: number;
  elapsedSeconds: number;
  /** Smooth 0→1 survival-pressure meter. */
  intensity01: number;
  /** Discrete phase index: 0 calm, 1 normal, 2 high, 3 survival. */
  phaseIndex: number;
  phaseName: DifficultyPhaseName;

  shipSpawnIntervalMinMs: number;
  shipSpawnIntervalMaxMs: number;
  shipMaxActive: number;
  shipHp: number;
  shipSpeedMultiplier: number;

  torpedoDropIntervalMinMs: number;
  torpedoDropIntervalMaxMs: number;
  torpedoMaxActive: number;
  torpedoSpeedMultiplier: number;

  mineSpawnIntervalMinMs: number;
  mineSpawnIntervalMaxMs: number;
  mineMaxActive: number;
  mineSpeedMultiplier: number;

  /**
   * Planned multiplier on water-current pressure. Exposed for debug only in
   * Step 8 — NOT applied to the WaterEngine, to keep movement feel stable.
   */
  waterCurrentPressureMultiplier: number;
}
