import type { DifficultyState, DifficultyPhaseName } from "./DifficultyTypes";
import {
  DIFFICULTY_PHASE_1_START_MS,
  DIFFICULTY_PHASE_2_START_MS,
  DIFFICULTY_PHASE_3_START_MS,
  DIFFICULTY_FULL_INTENSITY_MS,
  DIFFICULTY_WATER_PRESSURE_MAX,
  DIFFICULTY_SHIP_SPAWN_MIN_MS,
  DIFFICULTY_SHIP_SPAWN_MAX_MS,
  DIFFICULTY_SHIP_MAX_ACTIVE,
  DIFFICULTY_SHIP_HP,
  DIFFICULTY_SHIP_SPEED_MUL,
  DIFFICULTY_TORPEDO_DROP_MIN_MS,
  DIFFICULTY_TORPEDO_DROP_MAX_MS,
  DIFFICULTY_TORPEDO_MAX_ACTIVE,
  DIFFICULTY_TORPEDO_SPEED_MUL,
  DIFFICULTY_MINE_SPAWN_MIN_MS,
  DIFFICULTY_MINE_SPAWN_MAX_MS,
  DIFFICULTY_MINE_MAX_ACTIVE,
  DIFFICULTY_MINE_SPEED_MUL,
} from "../constants/gameConstants";

const PHASE_NAMES: readonly DifficultyPhaseName[] = [
  "calm",
  "normal",
  "high",
  "survival",
];

/**
 * DifficultyDirector
 *
 * Time-only pressure progression. Tracks survival time, derives a discrete
 * phase (calm → normal → high → survival) and a smooth intensity01 meter, and
 * emits the per-phase tuning the spawners read each frame.
 *
 * Pure TypeScript: no Phaser, no display objects, no knowledge of the spawners.
 * Owns a single DifficultyState that is mutated in place every update so the
 * hot path allocates nothing; getState() returns that same reference, which
 * consumers must treat as read-only. No score, no kills, no health — pressure
 * is a function of elapsed time alone.
 */
export class DifficultyDirector {
  private readonly state: DifficultyState = {
    elapsedMs: 0,
    elapsedSeconds: 0,
    intensity01: 0,
    phaseIndex: 0,
    phaseName: "calm",
    shipSpawnIntervalMinMs: DIFFICULTY_SHIP_SPAWN_MIN_MS[0],
    shipSpawnIntervalMaxMs: DIFFICULTY_SHIP_SPAWN_MAX_MS[0],
    shipMaxActive: DIFFICULTY_SHIP_MAX_ACTIVE[0],
    shipHp: DIFFICULTY_SHIP_HP[0],
    shipSpeedMultiplier: DIFFICULTY_SHIP_SPEED_MUL[0],
    torpedoDropIntervalMinMs: DIFFICULTY_TORPEDO_DROP_MIN_MS[0],
    torpedoDropIntervalMaxMs: DIFFICULTY_TORPEDO_DROP_MAX_MS[0],
    torpedoMaxActive: DIFFICULTY_TORPEDO_MAX_ACTIVE[0],
    torpedoSpeedMultiplier: DIFFICULTY_TORPEDO_SPEED_MUL[0],
    mineSpawnIntervalMinMs: DIFFICULTY_MINE_SPAWN_MIN_MS[0],
    mineSpawnIntervalMaxMs: DIFFICULTY_MINE_SPAWN_MAX_MS[0],
    mineMaxActive: DIFFICULTY_MINE_MAX_ACTIVE[0],
    mineSpeedMultiplier: DIFFICULTY_MINE_SPEED_MUL[0],
    waterCurrentPressureMultiplier: 1,
  };

  constructor() {
    this.recompute();
  }

  /** Advances survival time and refreshes the emitted tuning. */
  update(deltaMs: number): void {
    this.state.elapsedMs += deltaMs;
    this.recompute();
  }

  /** Returns to the calm start. */
  reset(): void {
    this.state.elapsedMs = 0;
    this.recompute();
  }

  /**
   * Live read-only view of the current tuning. Returns the same instance every
   * call (mutated in place), so iterating/passing it allocates nothing.
   */
  getState(): Readonly<DifficultyState> {
    return this.state;
  }

  /** Rederives every output field from elapsedMs. Pure, no allocation. */
  private recompute(): void {
    const s = this.state;
    const elapsed = s.elapsedMs;

    s.elapsedSeconds = elapsed / 1000;
    s.intensity01 = Math.min(Math.max(elapsed / DIFFICULTY_FULL_INTENSITY_MS, 0), 1);

    const phase = this.phaseFor(elapsed);
    s.phaseIndex = phase;
    s.phaseName = PHASE_NAMES[phase];

    s.shipSpawnIntervalMinMs = DIFFICULTY_SHIP_SPAWN_MIN_MS[phase];
    s.shipSpawnIntervalMaxMs = DIFFICULTY_SHIP_SPAWN_MAX_MS[phase];
    s.shipMaxActive = DIFFICULTY_SHIP_MAX_ACTIVE[phase];
    s.shipHp = DIFFICULTY_SHIP_HP[phase];
    s.shipSpeedMultiplier = DIFFICULTY_SHIP_SPEED_MUL[phase];

    s.torpedoDropIntervalMinMs = DIFFICULTY_TORPEDO_DROP_MIN_MS[phase];
    s.torpedoDropIntervalMaxMs = DIFFICULTY_TORPEDO_DROP_MAX_MS[phase];
    s.torpedoMaxActive = DIFFICULTY_TORPEDO_MAX_ACTIVE[phase];
    s.torpedoSpeedMultiplier = DIFFICULTY_TORPEDO_SPEED_MUL[phase];

    s.mineSpawnIntervalMinMs = DIFFICULTY_MINE_SPAWN_MIN_MS[phase];
    s.mineSpawnIntervalMaxMs = DIFFICULTY_MINE_SPAWN_MAX_MS[phase];
    s.mineMaxActive = DIFFICULTY_MINE_MAX_ACTIVE[phase];
    s.mineSpeedMultiplier = DIFFICULTY_MINE_SPEED_MUL[phase];

    // Smoothly interpolated, exposed for debug; not applied to the water engine.
    s.waterCurrentPressureMultiplier =
      1 + (DIFFICULTY_WATER_PRESSURE_MAX - 1) * s.intensity01;
  }

  private phaseFor(elapsedMs: number): number {
    if (elapsedMs >= DIFFICULTY_PHASE_3_START_MS) return 3;
    if (elapsedMs >= DIFFICULTY_PHASE_2_START_MS) return 2;
    if (elapsedMs >= DIFFICULTY_PHASE_1_START_MS) return 1;
    return 0;
  }
}
