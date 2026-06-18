import Phaser from "phaser";
import { UnderwaterMine } from "./UnderwaterMine";
import type { MineSpawnConfig, MineDebugData } from "./MineTypes";
import type { WaterEngine } from "../../water/WaterEngine";
import type { WaterCurrentVector } from "../../water/WaterTypes";
import type { PlayerDamageSink } from "../../player/PlayerTypes";
import { MINE_POOL_SIZE } from "../../constants/gameConstants";

/**
 * MinePool
 *
 * Fixed-size pool of reusable underwater mines. Never allocates a mine at spawn
 * time — it hands back an inactive one or fails gracefully when full. Owns the
 * per-frame water sampling so mines stay decoupled from the water engine, and
 * reuses one scratch vector to avoid allocations.
 *
 * Submarine collision is resolved here via checkSubmarineCollision(): keeping
 * it in the pool means the debug-only submarineHitCount increments in exactly
 * one place and GameScene stays a thin orchestrator. A hit only deactivates the
 * mine and bumps the counter — no player health, no game over yet (Step 7).
 */
export class MinePool {
  private readonly mines: UnderwaterMine[] = [];
  private readonly scratch: WaterCurrentVector = { x: 0, y: 0 };

  /** Reused bounds rect for one mine during a hit test; never allocates. */
  private readonly mineBoundsScratch = new Phaser.Geom.Rectangle();

  private spawnedCount = 0;
  private submarineHitCount = 0;

  constructor(scene: Phaser.Scene, size: number = MINE_POOL_SIZE) {
    for (let i = 0; i < size; i++) {
      this.mines.push(new UnderwaterMine(scene));
    }
  }

  /**
   * Activates an inactive mine with the given config.
   * @returns true if one was available, false if the pool is exhausted.
   */
  spawn(config: MineSpawnConfig): boolean {
    for (let i = 0; i < this.mines.length; i++) {
      const mine = this.mines[i];
      if (!mine.active) {
        mine.spawn(config);
        this.spawnedCount++;
        return true;
      }
    }
    return false; // exhausted — fail gracefully, drop the spawn
  }

  /** Updates every active mine, sampling water current at each position. */
  update(deltaMs: number, water: WaterEngine, width: number, height: number): void {
    for (let i = 0; i < this.mines.length; i++) {
      const mine = this.mines[i];
      if (!mine.active) continue;
      const current = water.getCurrentAt(mine.x, mine.y, this.scratch);
      mine.update(deltaMs, current.x, current.y, width, height);
    }
  }

  /**
   * Tests every active mine against the submarine bounds. On overlap the mine
   * is deactivated, the debug hit counter ticks, and `damageAmount` is applied
   * to the player. Because the mine deactivates immediately, the same mine can
   * never deal two hits. Health latches game over internally, so once dead
   * further overlaps in the same frame are harmless no-ops.
   */
  checkSubmarineCollision(
    submarineBounds: Phaser.Geom.Rectangle,
    health: PlayerDamageSink,
    damageAmount: number
  ): void {
    for (let i = 0; i < this.mines.length; i++) {
      const mine = this.mines[i];
      if (!mine.active) continue;

      const bounds = mine.getBounds(this.mineBoundsScratch);
      if (Phaser.Geom.Rectangle.Overlaps(bounds, submarineBounds)) {
        mine.deactivate();
        this.submarineHitCount++;
        health.damage(damageAmount);
      }
    }
  }

  getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.mines.length; i++) {
      if (this.mines[i].active) count++;
    }
    return count;
  }

  getCapacity(): number {
    return this.mines.length;
  }

  getDebugData(out?: MineDebugData): MineDebugData {
    const active = this.getActiveCount();
    const data = out ?? {
      activeCount: 0,
      pooledCount: 0,
      spawnedCount: 0,
      submarineHitCount: 0,
    };
    data.activeCount = active;
    data.pooledCount = this.mines.length - active;
    data.spawnedCount = this.spawnedCount;
    data.submarineHitCount = this.submarineHitCount;
    return data;
  }

  destroy(): void {
    for (let i = 0; i < this.mines.length; i++) this.mines[i].destroy();
    this.mines.length = 0;
  }
}
