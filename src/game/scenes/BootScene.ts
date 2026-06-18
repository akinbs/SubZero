import Phaser from "phaser";
import { SCENE_KEYS } from "../constants/gameConstants";

/**
 * BootScene
 *
 * Minimal entry scene. In later steps this is where real asset loading and a
 * loading bar would live. For Step 1 it only sets a background colour and hands
 * straight off to GameScene — no real art assets are loaded.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  create(): void {
    // Solid placeholder fill so there is never a flash of un-styled canvas
    // before GameScene takes over.
    this.cameras.main.setBackgroundColor("#02131f");
    this.scene.start(SCENE_KEYS.GAME);
  }
}
