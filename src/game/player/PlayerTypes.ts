/**
 * Plain data types for the player health system (Step 9). No Phaser dependency
 * — the scene and the hazard/pickup pools interact through the small structural
 * sinks below, so they never import the concrete PlayerHealth class (no
 * circular deps, trivially testable).
 */

/** Snapshot of player health for the debug overlay. */
export interface PlayerHealthDebugData {
  currentHealth: number;
  maxHealth: number;
  damageTaken: number;
  healsCollected: number;
  isGameOver: boolean;
}

/** Minimal contract a hazard needs to damage the player. */
export interface PlayerDamageSink {
  /** Applies damage; returns true if health actually dropped. */
  damage(amount: number): boolean;
}

/** Minimal contract a pickup needs to heal the player. */
export interface PlayerHealSink {
  /** Applies healing; returns true if health actually increased. */
  heal(amount: number): boolean;
}
