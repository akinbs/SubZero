import Phaser from "phaser";
import { EnemyTorpedo } from "./EnemyTorpedo";
import type { EnemyTorpedoSpawnConfig, EnemyTorpedoDebugData } from "./TorpedoTypes";
import type { WaterEngine } from "../../water/WaterEngine";
import type { WaterCurrentVector } from "../../water/WaterTypes";
import type { PlayerDamageSink } from "../../player/PlayerTypes";
import { ENEMY_TORPEDO_POOL_SIZE } from "../../constants/gameConstants";

/**
 * EnemyTorpedoPool
 *
 * Fixed-size pool of reusable enemy torpedoes. Never allocates a torpedo at
 * drop time — it hands back an inactive one or fails gracefully when full.
 * Owns the per-frame water sampling so torpedoes stay decoupled from the water
 * engine, and reuses one scratch vector to avoid allocations.
 *
 * Submarine collision is resolved here via checkSubmarineCollision(): keeping
 * it in the pool means the debug-only submarineHitCount increments in exactly
 * one place and GameScene stays a thin orchestrator. A hit only deactivates the
 * torpedo and bumps the counter — no player health, no game over yet (Step 6).
 */
export class EnemyTorpedoPool {
  private readonly torpedoes: EnemyTorpedo[] = [];
  private readonly scratch: WaterCurrentVector = { x: 0, y: 0 };

  /** Reused bounds rect for one torpedo during a hit test; never allocates. */
  private readonly torpedoBoundsScratch = new Phaser.Geom.Rectangle();

  private droppedCount = 0;
  private submarineHitCount = 0;

  constructor(scene: Phaser.Scene, size: number = ENEMY_TORPEDO_POOL_SIZE) {
    for (let i = 0; i < size; i++) {
      this.torpedoes.push(new EnemyTorpedo(scene));
    }
  }

  /**
   * Activates an inactive torpedo with the given config.
   * @returns true if one was available, false if the pool is exhausted.
   */
  drop(config: EnemyTorpedoSpawnConfig): boolean {
    for (let i = 0; i < this.torpedoes.length; i++) {
      const torpedo = this.torpedoes[i];
      if (!torpedo.active) {
        torpedo.spawn(config);
        this.droppedCount++;
        return true;
      }
    }
    return false; // exhausted — fail gracefully, drop the drop
  }

  /** Updates every active torpedo, sampling water current at each position. */
  update(deltaMs: number, water: WaterEngine, width: number, height: number): void {
    for (let i = 0; i < this.torpedoes.length; i++) {
      const torpedo = this.torpedoes[i];
      if (!torpedo.active) continue;
      const current = water.getCurrentAt(torpedo.x, torpedo.y, this.scratch);
      torpedo.update(deltaMs, current.x, current.y, width, height);
    }
  }

  /**
   * Tests every active torpedo against the submarine bounds. On overlap the
   * torpedo is deactivated, the debug hit counter ticks, and `damageAmount` is
   * applied to the player. Because the torpedo deactivates immediately, the
   * same torpedo can never deal two hits. Health latches game over internally,
   * so once dead further overlaps in the same frame are harmless no-ops.
   */
  checkSubmarineCollision(
    submarineBounds: Phaser.Geom.Rectangle,
    health: PlayerDamageSink,
    damageAmount: number
  ): void {
    for (let i = 0; i < this.torpedoes.length; i++) {
      const torpedo = this.torpedoes[i];
      if (!torpedo.active) continue;

      const bounds = torpedo.getBounds(this.torpedoBoundsScratch);
      if (Phaser.Geom.Rectangle.Overlaps(bounds, submarineBounds)) {
        torpedo.deactivate();
        this.submarineHitCount++;
        health.damage(damageAmount);
      }
    }
  }

  getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.torpedoes.length; i++) {
      if (this.torpedoes[i].active) count++;
    }
    return count;
  }

  getCapacity(): number {
    return this.torpedoes.length;
  }

  getDebugData(out?: EnemyTorpedoDebugData): EnemyTorpedoDebugData {
    const active = this.getActiveCount();
    const data = out ?? {
      activeCount: 0,
      pooledCount: 0,
      droppedCount: 0,
      submarineHitCount: 0,
    };
    data.activeCount = active;
    data.pooledCount = this.torpedoes.length - active;
    data.droppedCount = this.droppedCount;
    data.submarineHitCount = this.submarineHitCount;
    return data;
  }

  destroy(): void {
    for (let i = 0; i < this.torpedoes.length; i++) this.torpedoes[i].destroy();
    this.torpedoes.length = 0;
  }
}
