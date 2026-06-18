import Phaser from "phaser";
import { HealPickup } from "./HealPickup";
import type { HealPickupSpawnConfig, HealPickupDebugData } from "./PickupTypes";
import type { PlayerHealSink } from "../player/PlayerTypes";
import type { WaterEngine } from "../water/WaterEngine";
import type { WaterCurrentVector } from "../water/WaterTypes";
import { HEAL_PICKUP_POOL_SIZE } from "../constants/gameConstants";

/**
 * HealPickupPool
 *
 * Fixed-size pool of reusable heal pickups. Never allocates at spawn time — it
 * hands back an inactive one or fails gracefully when full. Owns the per-frame
 * water sampling so pickups stay decoupled from the water engine, and reuses
 * one scratch vector to avoid allocations.
 *
 * Collection is resolved here via checkSubmarineCollision(): on contact the
 * pickup is always consumed (deactivated), and a heal is attempted through the
 * PlayerHealSink. collectedCount ticks only when health actually increased
 * (a contact at full health consumes the pickup but is not counted). A pickup
 * never damages the player.
 */
export class HealPickupPool {
  private readonly pickups: HealPickup[] = [];
  private readonly scratch: WaterCurrentVector = { x: 0, y: 0 };

  /** Reused bounds rect for one pickup during a hit test; never allocates. */
  private readonly boundsScratch = new Phaser.Geom.Rectangle();

  private spawnedCount = 0;
  private collectedCount = 0;

  constructor(scene: Phaser.Scene, size: number = HEAL_PICKUP_POOL_SIZE) {
    for (let i = 0; i < size; i++) {
      this.pickups.push(new HealPickup(scene));
    }
  }

  /**
   * Activates an inactive pickup with the given config.
   * @returns true if one was available, false if the pool is exhausted.
   */
  spawn(config: HealPickupSpawnConfig): boolean {
    for (let i = 0; i < this.pickups.length; i++) {
      const pickup = this.pickups[i];
      if (!pickup.active) {
        pickup.spawn(config);
        this.spawnedCount++;
        return true;
      }
    }
    return false; // exhausted — fail gracefully, drop the spawn
  }

  /** Updates every active pickup, sampling water current at each position. */
  update(deltaMs: number, water: WaterEngine, width: number, height: number): void {
    for (let i = 0; i < this.pickups.length; i++) {
      const pickup = this.pickups[i];
      if (!pickup.active) continue;
      const current = water.getCurrentAt(pickup.x, pickup.y, this.scratch);
      pickup.update(deltaMs, current.x, current.y, width, height);
    }
  }

  /**
   * Tests every active pickup against the submarine bounds. On overlap the
   * pickup is consumed and a heal is attempted; collectedCount ticks only if
   * the heal actually restored health. Never damages the player.
   */
  checkSubmarineCollision(
    submarineBounds: Phaser.Geom.Rectangle,
    health: PlayerHealSink,
    healAmount: number
  ): void {
    for (let i = 0; i < this.pickups.length; i++) {
      const pickup = this.pickups[i];
      if (!pickup.active) continue;

      const bounds = pickup.getBounds(this.boundsScratch);
      if (Phaser.Geom.Rectangle.Overlaps(bounds, submarineBounds)) {
        pickup.deactivate();
        if (health.heal(healAmount)) this.collectedCount++;
      }
    }
  }

  getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      if (this.pickups[i].active) count++;
    }
    return count;
  }

  getCapacity(): number {
    return this.pickups.length;
  }

  getDebugData(out?: HealPickupDebugData): HealPickupDebugData {
    const active = this.getActiveCount();
    const data = out ?? {
      activeCount: 0,
      pooledCount: 0,
      spawnedCount: 0,
      collectedCount: 0,
    };
    data.activeCount = active;
    data.pooledCount = this.pickups.length - active;
    data.spawnedCount = this.spawnedCount;
    data.collectedCount = this.collectedCount;
    return data;
  }

  destroy(): void {
    for (let i = 0; i < this.pickups.length; i++) this.pickups[i].destroy();
    this.pickups.length = 0;
  }
}
