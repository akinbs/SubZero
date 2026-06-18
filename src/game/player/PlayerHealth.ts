import type {
  PlayerHealthDebugData,
  PlayerDamageSink,
  PlayerHealSink,
} from "./PlayerTypes";
import { PLAYER_MAX_HEALTH } from "../constants/gameConstants";

/**
 * PlayerHealth
 *
 * Pure gameplay state for the submarine's hit points (Step 9). No Phaser, no
 * display objects. Hazards damage it through PlayerDamageSink; pickups heal it
 * through PlayerHealSink. Health is clamped to [0, max]; reaching 0 latches
 * game over. Once game over, both damage() and heal() are no-ops, so a lethal
 * frame with several overlapping hazards can never push health negative or
 * register extra events.
 */
export class PlayerHealth implements PlayerDamageSink, PlayerHealSink {
  private readonly maxHealth: number;
  private currentHealth: number;
  private damageTaken = 0;
  private healsCollected = 0;
  private gameOver = false;

  constructor(maxHealth: number = PLAYER_MAX_HEALTH) {
    this.maxHealth = maxHealth;
    this.currentHealth = maxHealth;
  }

  /**
   * Applies `amount` of damage when alive. Latches game over if health hits 0.
   * @returns true if health actually dropped this call.
   */
  damage(amount: number): boolean {
    if (this.gameOver || amount <= 0) return false;

    const next = Math.max(0, this.currentHealth - amount);
    if (next === this.currentHealth) return false;

    this.damageTaken += this.currentHealth - next;
    this.currentHealth = next;
    if (this.currentHealth === 0) this.gameOver = true;
    return true;
  }

  /**
   * Restores `amount` of health when alive and below max (never exceeds max).
   * @returns true if health actually increased this call.
   */
  heal(amount: number): boolean {
    if (this.gameOver || amount <= 0 || this.currentHealth >= this.maxHealth) {
      return false;
    }

    const next = Math.min(this.maxHealth, this.currentHealth + amount);
    if (next === this.currentHealth) return false;

    this.healsCollected += 1;
    this.currentHealth = next;
    return true;
  }

  /** Returns to full health, clears game over and counters. */
  reset(): void {
    this.currentHealth = this.maxHealth;
    this.damageTaken = 0;
    this.healsCollected = 0;
    this.gameOver = false;
  }

  isGameOver(): boolean {
    return this.gameOver;
  }

  isFull(): boolean {
    return this.currentHealth >= this.maxHealth;
  }

  getDebugData(out?: PlayerHealthDebugData): PlayerHealthDebugData {
    const data = out ?? {
      currentHealth: 0,
      maxHealth: 0,
      damageTaken: 0,
      healsCollected: 0,
      isGameOver: false,
    };
    data.currentHealth = this.currentHealth;
    data.maxHealth = this.maxHealth;
    data.damageTaken = this.damageTaken;
    data.healsCollected = this.healsCollected;
    data.isGameOver = this.gameOver;
    return data;
  }
}
