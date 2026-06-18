import Phaser from "phaser";
import { createGameConfig } from "./config/gameConfig";

/**
 * Thin wrapper around the Phaser.Game lifecycle.
 *
 * Keeping construction/teardown behind this class means the React layer never
 * touches Phaser internals directly — it just calls `create()` / `destroy()`.
 */
export class SubzeroGame {
  private game: Phaser.Game | null = null;

  /** Boots a Phaser game inside the given parent element. */
  create(parent: HTMLElement): Phaser.Game {
    if (this.game) {
      // Guard against accidental double-boot (e.g. StrictMode re-entry).
      return this.game;
    }
    this.game = new Phaser.Game(createGameConfig(parent));
    return this.game;
  }

  /** Fully tears down the Phaser game and frees its canvas/WebGL context. */
  destroy(): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
  }

  get instance(): Phaser.Game | null {
    return this.game;
  }
}
