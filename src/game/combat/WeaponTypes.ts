/**
 * Plain data types for the player weapon system. No Phaser dependency in the
 * data layer; shared between the pool, the projectiles, and the weapon
 * controller. Built to extend cleanly toward ship collision next step.
 */

/** Everything needed to (re)launch a pooled projectile. */
export interface ProjectileSpawnConfig {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
}

/** Snapshot of weapon + pool state for the debug overlay. */
export interface ProjectileDebugData {
  activeCount: number;
  pooledCount: number;
  capacity: number;
  shotsFired: number;
  cooldownRemainingMs: number;
}
