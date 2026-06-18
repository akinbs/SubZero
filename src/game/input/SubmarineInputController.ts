import Phaser from "phaser";
import {
  createIdleInputState,
  type InputSource,
  type InputState,
} from "./InputState";
import { SUBMARINE_TOUCH_MAX_RADIUS } from "../constants/gameConstants";

/**
 * SubmarineInputController
 *
 * Owns all raw input reading and merges keyboard + touch into one InputState
 * (movement vector + fire signal). The entity/weapon never touch keyboard or
 * pointer events directly.
 *
 * Touch model (split screen):
 *  - Left half  = movement joystick. Drag from the touch-down origin, clamped
 *    to SUBMARINE_TOUCH_MAX_RADIUS and normalized into [-1, 1].
 *  - Right half = fire zone. A tap fires once.
 * Movement and fire use independent pointer ids, so one finger can steer on
 * the left while another taps fire on the right.
 *
 * Limitation: only one concurrent fire pointer is tracked; additional
 * right-half taps while one is held are ignored until release (acceptable for
 * tap-fire — there is no auto-fire yet).
 */
export class SubmarineInputController {
  private readonly scene: Phaser.Scene;
  private readonly keys?: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    upArrow: Phaser.Input.Keyboard.Key;
    downArrow: Phaser.Input.Keyboard.Key;
    leftArrow: Phaser.Input.Keyboard.Key;
    rightArrow: Phaser.Input.Keyboard.Key;
    fire: Phaser.Input.Keyboard.Key;
    fireAlt: Phaser.Input.Keyboard.Key;
  };

  // Movement touch state (left half).
  private touchPointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private currentX = 0;
  private currentY = 0;

  // Fire touch state (right half).
  private firePointerId: number | null = null;
  private pendingTouchFire = false;

  private state: InputState = createIdleInputState();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      const Codes = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        up: keyboard.addKey(Codes.W),
        down: keyboard.addKey(Codes.S),
        left: keyboard.addKey(Codes.A),
        right: keyboard.addKey(Codes.D),
        upArrow: keyboard.addKey(Codes.UP),
        downArrow: keyboard.addKey(Codes.DOWN),
        leftArrow: keyboard.addKey(Codes.LEFT),
        rightArrow: keyboard.addKey(Codes.RIGHT),
        fire: keyboard.addKey(Codes.SPACE),
        fireAlt: keyboard.addKey(Codes.K),
      };
      // Stop the browser from scrolling on Space / arrows.
      keyboard.addCapture("SPACE,K,UP,DOWN,LEFT,RIGHT");
    }

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    scene.input.on(
      Phaser.Input.Events.POINTER_UP_OUTSIDE,
      this.onPointerUp,
      this
    );
  }

  /** Recomputes and returns the merged input state. Call once per frame. */
  update(): InputState {
    // --- Movement ---
    let kx = 0;
    let ky = 0;
    if (this.keys) {
      if (this.keys.left.isDown || this.keys.leftArrow.isDown) kx -= 1;
      if (this.keys.right.isDown || this.keys.rightArrow.isDown) kx += 1;
      if (this.keys.up.isDown || this.keys.upArrow.isDown) ky -= 1;
      if (this.keys.down.isDown || this.keys.downArrow.isDown) ky += 1;
    }
    const keyboardActive = kx !== 0 || ky !== 0;
    if (keyboardActive) {
      // Normalize so diagonals are not faster than cardinal directions.
      const len = Math.hypot(kx, ky);
      kx /= len;
      ky /= len;
    }

    let tx = 0;
    let ty = 0;
    const touchActive = this.touchPointerId !== null;
    if (touchActive) {
      let dx = this.currentX - this.originX;
      let dy = this.currentY - this.originY;
      const dist = Math.hypot(dx, dy);
      const max = SUBMARINE_TOUCH_MAX_RADIUS;
      if (dist > max && dist > 0) {
        dx = (dx / dist) * max;
        dy = (dy / dist) * max;
      }
      tx = dx / max;
      ty = dy / max;
    }

    let x = kx + tx;
    let y = ky + ty;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }

    const source: InputSource = touchActive
      ? "touch"
      : keyboardActive
        ? "keyboard"
        : "none";

    // --- Fire ---
    let fireJustKb = false;
    let fireHeldKb = false;
    if (this.keys) {
      // JustDown gives a clean one-frame edge per key press.
      fireJustKb =
        Phaser.Input.Keyboard.JustDown(this.keys.fire) ||
        Phaser.Input.Keyboard.JustDown(this.keys.fireAlt);
      fireHeldKb = this.keys.fire.isDown || this.keys.fireAlt.isDown;
    }

    const fireHeldTouch = this.firePointerId !== null;
    const firePressedTouch = this.pendingTouchFire;
    this.pendingTouchFire = false; // consume the one-frame tap pulse

    const firePressed = fireJustKb || firePressedTouch;
    const fireHeld = fireHeldKb || fireHeldTouch;
    const fireSource: InputSource = firePressedTouch
      ? "touch"
      : fireJustKb
        ? "keyboard"
        : fireHeldTouch
          ? "touch"
          : fireHeldKb
            ? "keyboard"
            : "none";

    this.state = {
      x,
      y,
      isTouchActive: touchActive,
      source,
      firePressed,
      fireHeld,
      fireSource,
    };
    return this.state;
  }

  getState(): InputState {
    return this.state;
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const isLeftHalf = pointer.x < this.scene.scale.width / 2;

    if (isLeftHalf) {
      // Movement joystick — one at a time.
      if (this.touchPointerId !== null) return;
      this.touchPointerId = pointer.id;
      this.originX = pointer.x;
      this.originY = pointer.y;
      this.currentX = pointer.x;
      this.currentY = pointer.y;
    } else {
      // Fire zone — one fire pointer at a time; a tap queues a single shot.
      if (this.firePointerId !== null) return;
      this.firePointerId = pointer.id;
      this.pendingTouchFire = true;
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.touchPointerId) return;
    this.currentX = pointer.x;
    this.currentY = pointer.y;
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id === this.touchPointerId) this.touchPointerId = null;
    if (pointer.id === this.firePointerId) this.firePointerId = null;
  }

  /** Detaches all listeners. Call from the scene's shutdown. */
  destroy(): void {
    this.scene.input.off(
      Phaser.Input.Events.POINTER_DOWN,
      this.onPointerDown,
      this
    );
    this.scene.input.off(
      Phaser.Input.Events.POINTER_MOVE,
      this.onPointerMove,
      this
    );
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.scene.input.off(
      Phaser.Input.Events.POINTER_UP_OUTSIDE,
      this.onPointerUp,
      this
    );
  }
}
