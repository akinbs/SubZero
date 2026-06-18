import type { ScoreDebugData } from "./ScoreTypes";
import {
  SURVIVAL_SCORE_PER_SECOND,
  SHIP_KILL_SCORE,
} from "../constants/gameConstants";

/**
 * ScoreManager
 *
 * Pure gameplay state for one run's score (Step 10). No Phaser, no display
 * objects. Score = survival (time-based) + ship kills. Survival score is
 * derived from accumulated milliseconds as a floored integer, so the debug
 * display never shows floating-point noise and the value is frame-rate
 * independent.
 *
 * finalize() latches the run at Game Over: update(), addShipKill() and the
 * stat setters all become no-ops afterwards, so the final score and metrics
 * can never change once the player dies. The scene recreates this on restart,
 * but reset() is provided for completeness.
 *
 * Shots/hits/heals are mirrored from the systems that already own those counts
 * (single source of truth) — the manager stores them only for the snapshot.
 */
export class ScoreManager {
  private elapsedMs = 0;
  private shipKillScore = 0;
  private shipsDestroyedByPlayer = 0;
  private shotsFired = 0;
  private torpedoHitsTaken = 0;
  private mineHitsTaken = 0;
  private healsCollected = 0;
  private finalized = false;

  /** Accumulates survival time while alive. No-op once finalized / game over. */
  update(deltaMs: number, isGameOver: boolean): void {
    if (this.finalized || isGameOver) return;
    this.elapsedMs += deltaMs;
  }

  /** Awards score + count for a ship destroyed by the player. */
  addShipKill(points: number = SHIP_KILL_SCORE): void {
    if (this.finalized) return;
    this.shipKillScore += points;
    this.shipsDestroyedByPlayer += 1;
  }

  setShotsFired(count: number): void {
    if (this.finalized) return;
    this.shotsFired = count;
  }

  setTorpedoHitsTaken(count: number): void {
    if (this.finalized) return;
    this.torpedoHitsTaken = count;
  }

  setMineHitsTaken(count: number): void {
    if (this.finalized) return;
    this.mineHitsTaken = count;
  }

  setHealsCollected(count: number): void {
    if (this.finalized) return;
    this.healsCollected = count;
  }

  /** Freezes the run score exactly once (idempotent). */
  finalize(): void {
    this.finalized = true;
  }

  /** Clears all metrics for a fresh run. */
  reset(): void {
    this.elapsedMs = 0;
    this.shipKillScore = 0;
    this.shipsDestroyedByPlayer = 0;
    this.shotsFired = 0;
    this.torpedoHitsTaken = 0;
    this.mineHitsTaken = 0;
    this.healsCollected = 0;
    this.finalized = false;
  }

  isFinalized(): boolean {
    return this.finalized;
  }

  /** Floored integer survival score; frame-rate independent. */
  getSurvivalScore(): number {
    return Math.floor((this.elapsedMs * SURVIVAL_SCORE_PER_SECOND) / 1000);
  }

  getScore(): number {
    return this.getSurvivalScore() + this.shipKillScore;
  }

  getElapsedSeconds(): number {
    return this.elapsedMs / 1000;
  }

  getShipsDestroyedByPlayer(): number {
    return this.shipsDestroyedByPlayer;
  }

  getDebugData(out?: ScoreDebugData): ScoreDebugData {
    const survival = this.getSurvivalScore();
    const data = out ?? {
      score: 0,
      survivalScore: 0,
      shipKillScore: 0,
      elapsedMs: 0,
      elapsedSeconds: 0,
      shipsDestroyedByPlayer: 0,
      shotsFired: 0,
      torpedoHitsTaken: 0,
      mineHitsTaken: 0,
      healsCollected: 0,
      isFinalized: false,
    };
    data.survivalScore = survival;
    data.shipKillScore = this.shipKillScore;
    data.score = survival + this.shipKillScore;
    data.elapsedMs = this.elapsedMs;
    data.elapsedSeconds = this.elapsedMs / 1000;
    data.shipsDestroyedByPlayer = this.shipsDestroyedByPlayer;
    data.shotsFired = this.shotsFired;
    data.torpedoHitsTaken = this.torpedoHitsTaken;
    data.mineHitsTaken = this.mineHitsTaken;
    data.healsCollected = this.healsCollected;
    data.isFinalized = this.finalized;
    return data;
  }
}
