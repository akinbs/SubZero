/**
 * Plain data types for the run scoring system (Step 10). No Phaser dependency
 * — the scene reads a ScoreDebugData snapshot for the debug overlay.
 */

/** Snapshot of the current run's score and metrics for the debug overlay. */
export interface ScoreDebugData {
  score: number;
  survivalScore: number;
  shipKillScore: number;
  elapsedMs: number;
  elapsedSeconds: number;
  shipsDestroyedByPlayer: number;
  shotsFired: number;
  torpedoHitsTaken: number;
  mineHitsTaken: number;
  healsCollected: number;
  /** True once the score has been frozen at Game Over. */
  isFinalized: boolean;
}

/** Result of a single score-affecting event (reserved for future use). */
export interface ScoreEventResult {
  scoreAdded: number;
  reason: string;
}
