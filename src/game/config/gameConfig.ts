import Phaser from "phaser";
import { BootScene } from "../scenes/BootScene";
import { GameScene } from "../scenes/GameScene";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  PHYSICS_DEBUG,
} from "../constants/gameConstants";

/** DOM id of the element Phaser injects its canvas into. */
export const GAME_PARENT_ID = "subzero-game-container";

/**
 * Builds the Phaser game configuration.
 *
 * Scale mode is RESIZE: the canvas tracks the parent element's size so it
 * always fills the viewport. Each scene is responsible for re-laying-out its
 * contents in response to the scale manager's `resize` event.
 */
export function createGameConfig(
  parent: HTMLElement | string = GAME_PARENT_ID
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#02131f",
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.Center.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    physics: {
      default: "arcade",
      arcade: {
        // No gravity / player bodies yet — physics is wired up but unused.
        gravity: { x: 0, y: 0 },
        debug: PHYSICS_DEBUG,
      },
    },
    scene: [BootScene, GameScene],
  };
}
