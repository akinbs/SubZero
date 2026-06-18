import Phaser from "phaser";
import type { InputState } from "../input/InputState";
import {
  SUBMARINE_WIDTH,
  SUBMARINE_HEIGHT,
  SUBMARINE_ACCELERATION,
  SUBMARINE_MAX_SPEED,
  SUBMARINE_WATER_DRAG,
  SUBMARINE_IDLE_DRAG,
  WATER_CURRENT_PLAYER_INFLUENCE,
  PLAYER_PROJECTILE_SPAWN_OFFSET_Y,
} from "../constants/gameConstants";

/** Axis-aligned playable area the submarine is confined to (centre coords). */
export interface UnderwaterBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Read-only snapshot of the submarine state, for the debug overlay. */
export interface SubmarineDebugData {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  speed: number;
}

/** Below this speed (px/s) the velocity is snapped to zero for a clean stop. */
const STOP_EPSILON = 0.5;
/** Horizontal speed (px/s) needed before the nose flips facing. */
const FACING_THRESHOLD = 8;
/** Largest physics step (s); guards against tab-stall teleporting. */
const MAX_DELTA_SECONDS = 0.05;

/**
 * Submarine
 *
 * Placeholder underwater vehicle with a custom, heavy, acceleration-based
 * movement model. Owns its Phaser game object and integrates its own motion;
 * the scene only feeds it delta, input, and bounds each frame.
 *
 * Pipeline: input -> player acceleration -> water current drift -> velocity ->
 * drag -> clamp speed -> position -> bounds correction.
 */
export class Submarine {
  private readonly container: Phaser.GameObjects.Container;
  private readonly halfWidth = SUBMARINE_WIDTH / 2;
  private readonly halfHeight = SUBMARINE_HEIGHT / 2;

  private velocityX = 0;
  private velocityY = 0;
  private facingRight = true;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const body = scene.add
      .rectangle(0, 0, SUBMARINE_WIDTH, SUBMARINE_HEIGHT, 0x4fd1c5)
      .setStrokeStyle(2, 0x9af5ea);

    // Tiny nose indicator (points right by default) so facing is visible.
    const nose = scene.add.triangle(
      this.halfWidth,
      0,
      0,
      -8,
      0,
      8,
      12,
      0,
      0x9af5ea
    );

    this.container = scene.add.container(x, y, [body, nose]).setDepth(10);
  }

  /**
   * Advances the submarine by one frame.
   * @param deltaMs frame delta in milliseconds (from Phaser's update loop)
   * @param currentX horizontal water current at the sub (px/s)
   * @param currentY vertical water current at the sub (px/s)
   */
  update(
    deltaMs: number,
    input: InputState,
    bounds: UnderwaterBounds,
    currentX = 0,
    currentY = 0
  ): void {
    const dt = Math.min(deltaMs / 1000, MAX_DELTA_SECONDS);

    // 1. input -> player acceleration -> velocity
    this.velocityX += SUBMARINE_ACCELERATION * input.x * dt;
    this.velocityY += SUBMARINE_ACCELERATION * input.y * dt;

    // 1b. water current as a gentle environmental acceleration (delta-time
    //     based). Stays well below player thrust, so the player can fight it.
    this.velocityX += currentX * dt * WATER_CURRENT_PLAYER_INFLUENCE;
    this.velocityY += currentY * dt * WATER_CURRENT_PLAYER_INFLUENCE;

    // 2. underwater drag (heavier while thrusting, floatier while coasting),
    //    applied frame-rate independently.
    const thrusting = input.x !== 0 || input.y !== 0;
    const drag = thrusting ? SUBMARINE_WATER_DRAG : SUBMARINE_IDLE_DRAG;
    const dragFactor = Math.pow(drag, dt * 60);
    this.velocityX *= dragFactor;
    this.velocityY *= dragFactor;

    // 3. clamp to max speed (scale the vector, preserving direction)
    const speed = Math.hypot(this.velocityX, this.velocityY);
    if (speed > SUBMARINE_MAX_SPEED) {
      const scale = SUBMARINE_MAX_SPEED / speed;
      this.velocityX *= scale;
      this.velocityY *= scale;
    }
    if (Math.abs(this.velocityX) < STOP_EPSILON) this.velocityX = 0;
    if (Math.abs(this.velocityY) < STOP_EPSILON) this.velocityY = 0;

    // 4. integrate position
    let x = this.container.x + this.velocityX * dt;
    let y = this.container.y + this.velocityY * dt;

    // 5. bounds correction: clamp position, zero the velocity component that
    //    pushes into the wall (no bounce yet).
    const minX = bounds.left + this.halfWidth;
    const maxX = bounds.right - this.halfWidth;
    const minY = bounds.top + this.halfHeight;
    const maxY = bounds.bottom - this.halfHeight;

    if (minX <= maxX) {
      if (x < minX) {
        x = minX;
        if (this.velocityX < 0) this.velocityX = 0;
      } else if (x > maxX) {
        x = maxX;
        if (this.velocityX > 0) this.velocityX = 0;
      }
    } else {
      x = (bounds.left + bounds.right) / 2; // area narrower than the sub
    }

    if (minY <= maxY) {
      if (y < minY) {
        y = minY;
        if (this.velocityY < 0) this.velocityY = 0;
      } else if (y > maxY) {
        y = maxY;
        if (this.velocityY > 0) this.velocityY = 0;
      }
    } else {
      y = (bounds.top + bounds.bottom) / 2;
    }

    this.container.setPosition(x, y);
    this.updateFacing();
  }

  /**
   * Re-clamps position into (possibly shrunken) bounds without running
   * physics. Used after a resize so the sub never lingers off-area.
   */
  clampPosition(bounds: UnderwaterBounds): void {
    const minX = bounds.left + this.halfWidth;
    const maxX = bounds.right - this.halfWidth;
    const minY = bounds.top + this.halfHeight;
    const maxY = bounds.bottom - this.halfHeight;

    const x =
      minX <= maxX
        ? Phaser.Math.Clamp(this.container.x, minX, maxX)
        : (bounds.left + bounds.right) / 2;
    const y =
      minY <= maxY
        ? Phaser.Math.Clamp(this.container.y, minY, maxY)
        : (bounds.top + bounds.bottom) / 2;

    this.container.setPosition(x, y);
  }

  private updateFacing(): void {
    if (this.velocityX > FACING_THRESHOLD) this.facingRight = true;
    else if (this.velocityX < -FACING_THRESHOLD) this.facingRight = false;
    this.container.scaleX = this.facingRight ? 1 : -1;
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  get speed(): number {
    return Math.hypot(this.velocityX, this.velocityY);
  }

  /**
   * Muzzle point for projectiles: the submarine's upper/nose area. Writes into
   * `out` when provided so callers can avoid per-frame allocation.
   */
  getProjectileSpawnPoint(out?: { x: number; y: number }): { x: number; y: number } {
    const target = out ?? { x: 0, y: 0 };
    target.x = this.container.x;
    target.y = this.container.y + PLAYER_PROJECTILE_SPAWN_OFFSET_Y;
    return target;
  }

  /**
   * Axis-aligned collision bounds (a simple rectangle approximation of the
   * hull). Writes into `out` when provided so the per-frame torpedo collision
   * loop allocates nothing. (Step 6)
   */
  getBounds(out?: Phaser.Geom.Rectangle): Phaser.Geom.Rectangle {
    const rect = out ?? new Phaser.Geom.Rectangle();
    rect.setTo(
      this.container.x - this.halfWidth,
      this.container.y - this.halfHeight,
      SUBMARINE_WIDTH,
      SUBMARINE_HEIGHT
    );
    return rect;
  }

  getDebugData(): SubmarineDebugData {
    return {
      x: this.container.x,
      y: this.container.y,
      velocityX: this.velocityX,
      velocityY: this.velocityY,
      speed: this.speed,
    };
  }
}
