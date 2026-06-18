/**
 * Normalized input for the submarine and weapon, produced by the input
 * controller and consumed by the entity / weapon controller. Decouples them
 * from raw keyboard/pointer events.
 */
export type InputSource = "keyboard" | "touch" | "none";

export interface InputState {
  /** Horizontal axis, -1 (left) .. 1 (right). */
  x: number;
  /** Vertical axis, -1 (up) .. 1 (down). */
  y: number;
  /** True while a movement touch drag is active. */
  isTouchActive: boolean;
  /** Which source currently drives the movement vector. */
  source: InputSource;
  /** One-frame fire request (edge): true only on the frame fire was triggered. */
  firePressed: boolean;
  /** True while a fire input is held (reserved for later auto/charged fire). */
  fireHeld: boolean;
  /** Which source produced the current fire signal. */
  fireSource: InputSource;
}

/** A neutral, no-movement, no-fire input state. */
export function createIdleInputState(): InputState {
  return {
    x: 0,
    y: 0,
    isTouchActive: false,
    source: "none",
    firePressed: false,
    fireHeld: false,
    fireSource: "none",
  };
}
