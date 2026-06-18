import Phaser from "phaser";
import {
  SCENE_KEYS,
  GAME_NAME,
  STEP_LABEL,
  SUBMARINE_SURFACE_PADDING,
  SUBMARINE_BOTTOM_PADDING,
  SUBMARINE_SIDE_PADDING,
} from "../constants/gameConstants";
import { Submarine, type UnderwaterBounds } from "../entities/Submarine";
import { SubmarineInputController } from "../input/SubmarineInputController";
import { WaterEngine } from "../water/WaterEngine";
import { WaterDebugRenderer } from "../water/WaterDebugRenderer";
import type { WaterSample } from "../water/WaterTypes";
import { ProjectilePool } from "../combat/ProjectilePool";
import { PlayerWeaponController } from "../combat/PlayerWeaponController";
import { SurfaceShipPool } from "../enemies/SurfaceShipPool";
import { SurfaceShipSpawner } from "../enemies/SurfaceShipSpawner";
import type { ShipDebugData, ShipSpawnerDebugData } from "../enemies/ShipTypes";
import { EnemyTorpedoPool } from "../enemies/torpedoes/EnemyTorpedoPool";
import { ShipTorpedoDropController } from "../enemies/torpedoes/ShipTorpedoDropController";
import type {
  EnemyTorpedoDebugData,
  ShipTorpedoDropDebugData,
} from "../enemies/torpedoes/TorpedoTypes";
import { MinePool } from "../hazards/mines/MinePool";
import { MineSpawner } from "../hazards/mines/MineSpawner";
import type { MineDebugData, MineSpawnerDebugData } from "../hazards/mines/MineTypes";
import { DifficultyDirector } from "../difficulty/DifficultyDirector";
import { PlayerHealth } from "../player/PlayerHealth";
import type { PlayerHealthDebugData } from "../player/PlayerTypes";
import { HealPickupPool } from "../pickups/HealPickupPool";
import { HealPickupSpawner } from "../pickups/HealPickupSpawner";
import type {
  HealPickupDebugData,
  HealPickupSpawnerDebugData,
} from "../pickups/PickupTypes";
import { ScoreManager } from "../scoring/ScoreManager";
import type { ScoreDebugData } from "../scoring/ScoreTypes";
import {
  PLAYER_PROJECTILE_DAMAGE,
  TORPEDO_DAMAGE,
  MINE_DAMAGE,
  HEAL_PICKUP_AMOUNT,
  DEBUG_SHOW_DEBUG_TEXT,
  DEBUG_COMPACT_TEXT,
} from "../constants/gameConstants";

/**
 * GameScene
 *
 * Step 3 orchestrator. Wires together the submarine, its input controller, the
 * WaterEngine (simulation) and the WaterDebugRenderer (visualisation). Each
 * frame it advances the water, derives the play bounds from the animated
 * surface, feeds current into the submarine, and refreshes debug output.
 * All water math lives in WaterEngine; all debug drawing in WaterDebugRenderer.
 */
export class GameScene extends Phaser.Scene {
  private debugText!: Phaser.GameObjects.Text;
  private submarine!: Submarine;
  private inputController!: SubmarineInputController;
  private waterEngine!: WaterEngine;
  private waterDebug!: WaterDebugRenderer;
  private projectilePool!: ProjectilePool;
  private weaponController!: PlayerWeaponController;
  private shipPool!: SurfaceShipPool;
  private shipSpawner!: SurfaceShipSpawner;
  private torpedoPool!: EnemyTorpedoPool;
  private torpedoDropController!: ShipTorpedoDropController;
  private minePool!: MinePool;
  private mineSpawner!: MineSpawner;
  private difficulty!: DifficultyDirector;
  private playerHealth!: PlayerHealth;
  private healPool!: HealPickupPool;
  private healSpawner!: HealPickupSpawner;
  private scoreManager!: ScoreManager;
  private restartKey?: Phaser.Input.Keyboard.Key;
  private gameOverText!: Phaser.GameObjects.Text;

  /** Runtime debug-overlay flags (DEV F1/F4 toggle them). */
  private showDebugText = DEBUG_SHOW_DEBUG_TEXT;
  private compactText = DEBUG_COMPACT_TEXT;
  /** Most recent frame delta (ms), surfaced in the debug overlay. */
  private lastDeltaMs = 0;
  /** Set by a pointer-down; consumed only while game over to restart. */
  private restartRequested = false;
  /** DEV-only debug/cheat keys; created only under import.meta.env.DEV. */
  private devKeys?: {
    f1: Phaser.Input.Keyboard.Key;
    f2: Phaser.Input.Keyboard.Key;
    f3: Phaser.Input.Keyboard.Key;
    f4: Phaser.Input.Keyboard.Key;
    f5: Phaser.Input.Keyboard.Key;
    f6: Phaser.Input.Keyboard.Key;
    f7: Phaser.Input.Keyboard.Key;
    f8: Phaser.Input.Keyboard.Key;
  };

  private bounds: UnderwaterBounds = { left: 0, right: 0, top: 0, bottom: 0 };
  private viewWidth = 0;
  private viewHeight = 0;

  /** Reused water sample at the submarine; refreshed each frame, no allocs. */
  private readonly sample: WaterSample = {
    surfaceY: 0,
    currentX: 0,
    currentY: 0,
    currentStrength: 0,
    depthRatio: 0,
  };

  /** Reused muzzle point; refreshed each frame, no allocs. */
  private readonly muzzle = { x: 0, y: 0 };

  /** Reused projectile bounds for the collision loop; no per-frame allocs. */
  private readonly projBounds = new Phaser.Geom.Rectangle();

  /** Reused submarine bounds for the torpedo collision loop; no allocs. */
  private readonly subBounds = new Phaser.Geom.Rectangle();

  /** Reused debug snapshots; refilled each frame, no allocs. */
  private readonly shipDebug: ShipDebugData = {
    activeCount: 0,
    pooledCount: 0,
    spawnedCount: 0,
    destroyedCount: 0,
  };
  private readonly spawnerDebug: ShipSpawnerDebugData = {
    nextSpawnMs: 0,
    maxActive: 0,
  };
  private readonly torpedoDebug: EnemyTorpedoDebugData = {
    activeCount: 0,
    pooledCount: 0,
    droppedCount: 0,
    submarineHitCount: 0,
  };
  private readonly torpedoDropDebug: ShipTorpedoDropDebugData = {
    nextDropMs: 0,
    maxActive: 0,
  };
  private readonly mineDebug: MineDebugData = {
    activeCount: 0,
    pooledCount: 0,
    spawnedCount: 0,
    submarineHitCount: 0,
  };
  private readonly mineSpawnerDebug: MineSpawnerDebugData = {
    nextSpawnInMs: 0,
    maxActive: 0,
  };
  private readonly healthDebug: PlayerHealthDebugData = {
    currentHealth: 0,
    maxHealth: 0,
    damageTaken: 0,
    healsCollected: 0,
    isGameOver: false,
  };
  private readonly healDebug: HealPickupDebugData = {
    activeCount: 0,
    pooledCount: 0,
    spawnedCount: 0,
    collectedCount: 0,
  };
  private readonly healSpawnerDebug: HealPickupSpawnerDebugData = {
    nextSpawnInMs: 0,
    maxActive: 0,
  };
  private readonly scoreDebug: ScoreDebugData = {
    score: 0,
    survivalScore: 0,
    shipKillScore: 0,
    elapsedMs: 0,
    elapsedSeconds: 0,
    shipsDestroyedByPlayer: 0,
    shotsFired: 0,
    torpedoHitsTaken: 0,
    mineHitsTaken: 0,
    healsCollected: 0,
    isFinalized: false,
  };

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#02131f");

    this.viewWidth = this.scale.width;
    this.viewHeight = this.scale.height;

    this.waterEngine = new WaterEngine(this.viewWidth, this.viewHeight);
    this.waterDebug = new WaterDebugRenderer(this);

    // Start the sub roughly centred; layout() clamps it below the surface.
    this.submarine = new Submarine(
      this,
      this.viewWidth / 2,
      this.viewHeight / 2
    );

    this.inputController = new SubmarineInputController(this);

    this.projectilePool = new ProjectilePool(this);
    this.weaponController = new PlayerWeaponController(this.projectilePool);

    this.shipPool = new SurfaceShipPool(this);
    this.shipSpawner = new SurfaceShipSpawner(this.shipPool);

    this.torpedoPool = new EnemyTorpedoPool(this);
    this.torpedoDropController = new ShipTorpedoDropController(
      this.shipPool,
      this.torpedoPool
    );

    this.minePool = new MinePool(this);
    this.mineSpawner = new MineSpawner(this.minePool);

    this.difficulty = new DifficultyDirector();

    this.playerHealth = new PlayerHealth();
    this.healPool = new HealPickupPool(this);
    this.healSpawner = new HealPickupSpawner(this.healPool);

    this.scoreManager = new ScoreManager();

    // Placeholder restart input. Guarded — keyboard is absent on touch-only.
    this.restartKey = this.input.keyboard?.addKey(
      Phaser.Input.Keyboard.KeyCodes.R
    );

    // Mobile/touch restart: any pointer-down flags a restart, but it is only
    // consumed in the game-over branch (and cleared every frame), so it can
    // never restart during normal play or on the death frame.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDownRestart, this);

    // DEV-only debug/cheat keys. Never created in production builds.
    if (import.meta.env.DEV && this.input.keyboard) {
      const Codes = Phaser.Input.Keyboard.KeyCodes;
      const kb = this.input.keyboard;
      this.devKeys = {
        f1: kb.addKey(Codes.F1),
        f2: kb.addKey(Codes.F2),
        f3: kb.addKey(Codes.F3),
        f4: kb.addKey(Codes.F4),
        f5: kb.addKey(Codes.F5),
        f6: kb.addKey(Codes.F6),
        f7: kb.addKey(Codes.F7),
        f8: kb.addKey(Codes.F8),
      };
      // Stop the browser opening help / etc. on the function keys.
      kb.addCapture("F1,F2,F3,F4,F5,F6,F7,F8");
    }

    this.debugText = this.add
      .text(0, 0, "", {
        fontFamily: "monospace",
        fontSize: "14px",
        color: "#cfe9ff",
        lineSpacing: 4,
      })
      .setScrollFactor(0)
      .setDepth(1000);

    // Placeholder game-over block (not final UI). Hidden until game over; its
    // text is filled with the finalized score when the run ends.
    this.gameOverText = this.add
      .text(this.viewWidth / 2, this.viewHeight / 2, "GAME OVER - Press R to Restart", {
        fontFamily: "monospace",
        fontSize: "22px",
        color: "#ffd0c2",
        align: "center",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001)
      .setVisible(false);

    this.layout(this.viewWidth, this.viewHeight);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.input.off(
        Phaser.Input.Events.POINTER_DOWN,
        this.onPointerDownRestart,
        this
      );
      this.inputController.destroy();
      this.waterDebug.destroy();
      this.projectilePool.destroy();
      this.shipPool.destroy();
      this.torpedoPool.destroy();
      this.minePool.destroy();
      this.healPool.destroy();
    });
  }

  update(_time: number, delta: number): void {
    this.lastDeltaMs = delta;
    if (import.meta.env.DEV) this.handleDebugToggleKeys();

    // Game over freezes all gameplay. Only restart input + debug text run, so
    // nothing moves, fires, spawns, or takes further damage.
    if (this.playerHealth.isGameOver()) {
      this.updateGameOver();
      this.restartRequested = false;
      return;
    }

    this.updateAlive(delta);
    // Clear any tap captured this frame so it can never carry into game over.
    this.restartRequested = false;
  }

  /** Full alive-state tick. Preserves the explicit Step-10 update order. */
  private updateAlive(delta: number): void {
    if (import.meta.env.DEV) this.handleDevCheatKeys();

    // 1. advance survival time; emit the live difficulty tuning (one shared
    //    state object, mutated in place — threaded into the spawners below)
    this.difficulty.update(delta);
    const difficulty = this.difficulty.getState();

    // 2. accrue survival score (frozen automatically once game over)
    this.scoreManager.update(delta, false);

    // 3. advance the water simulation
    this.waterEngine.update(delta);

    // 4. read input (movement + fire)
    const input = this.inputController.update();

    // 5. sample water at the submarine once; reuse for physics and debug
    this.waterEngine.sampleAt(this.submarine.x, this.submarine.y, this.sample);

    // 6. update submarine (top bound follows the animated surface)
    this.recomputeBounds();
    this.submarine.update(
      delta,
      input,
      this.bounds,
      this.sample.currentX,
      this.sample.currentY
    );

    // 7. weapon: fire from the submarine's muzzle on a fresh fire request
    this.submarine.getProjectileSpawnPoint(this.muzzle);
    this.weaponController.update(delta, input, this.muzzle);

    // 8. mirror shots fired into the score (single source: weapon controller)
    this.scoreManager.setShotsFired(this.weaponController.getShotsFired());

    // 9. advance projectiles (despawn vs animated surface / bounds / lifetime)
    this.projectilePool.update(
      delta,
      this.waterEngine,
      this.viewWidth,
      this.viewHeight
    );

    // 10. decide whether to spawn a new surface ship (difficulty-scaled)
    this.shipSpawner.update(delta, this.waterEngine, this.viewWidth, difficulty);

    // 11. advance active ships (surface-follow + horizontal drift + despawn)
    this.shipPool.update(delta, this.waterEngine, this.viewWidth);

    // 12. resolve player projectile -> ship collisions; award kill score
    this.checkProjectileShipCollisions();

    // 13. decide whether an active ship drops a torpedo (difficulty-scaled)
    this.torpedoDropController.update(delta, difficulty);

    // 14. advance torpedoes (current drift + despawn vs bounds / lifetime)
    this.torpedoPool.update(
      delta,
      this.waterEngine,
      this.viewWidth,
      this.viewHeight
    );

    // 15. resolve enemy torpedo -> submarine collisions; -1 health per hit
    this.submarine.getBounds(this.subBounds);
    this.torpedoPool.checkSubmarineCollision(
      this.subBounds,
      this.playerHealth,
      TORPEDO_DAMAGE
    );

    // 16. decide whether to spawn a new mine (difficulty-scaled)
    this.mineSpawner.update(
      delta,
      this.waterEngine,
      this.viewWidth,
      this.viewHeight,
      this.submarine.x,
      this.submarine.y,
      difficulty
    );

    // 17. advance mines (leftward drift + current + bob; no lifetime despawn)
    this.minePool.update(delta, this.waterEngine, this.viewWidth, this.viewHeight);

    // 18. resolve mine -> submarine collisions; -1 health per hit.
    //     subBounds was refreshed in step 15 and the sub hasn't moved since.
    this.minePool.checkSubmarineCollision(
      this.subBounds,
      this.playerHealth,
      MINE_DAMAGE
    );

    // 19. spawn rare heal pickups (only when the player needs health)
    this.healSpawner.update(
      delta,
      this.waterEngine,
      this.viewWidth,
      this.viewHeight,
      this.submarine.x,
      this.submarine.y,
      !this.playerHealth.isFull()
    );

    // 20. advance heal pickups (leftward drift + current + bob)
    this.healPool.update(delta, this.waterEngine, this.viewWidth, this.viewHeight);

    // 21. resolve heal pickup -> submarine collection; +1 health (never > max)
    this.healPool.checkSubmarineCollision(
      this.subBounds,
      this.playerHealth,
      HEAL_PICKUP_AMOUNT
    );

    // 22. mirror damage/heal stats into the score (single source: the systems
    //     that own them). Done BEFORE finalize so the lethal hit is captured.
    this.syncScoreStats();

    // 23. on a fresh game over, finalize the score once and fill the text.
    if (this.playerHealth.isGameOver()) {
      this.scoreManager.finalize();
      this.refreshGameOverText();
    }

    // 24. water debug visuals, then 25. debug text + game-over visibility
    this.waterDebug.draw(this.waterEngine, this.viewWidth, this.viewHeight);
    this.gameOverText.setVisible(this.playerHealth.isGameOver());
    this.updateDebugText();
  }

  /** Mirrors hit/heal counters from their owning systems into the score. */
  private syncScoreStats(): void {
    this.scoreManager.setTorpedoHitsTaken(
      this.torpedoPool.getDebugData(this.torpedoDebug).submarineHitCount
    );
    this.scoreManager.setMineHitsTaken(
      this.minePool.getDebugData(this.mineDebug).submarineHitCount
    );
    this.scoreManager.setHealsCollected(
      this.playerHealth.getDebugData(this.healthDebug).healsCollected
    );
  }

  /** Fills the placeholder game-over block with the finalized run summary. */
  private refreshGameOverText(): void {
    const s = this.scoreManager.getDebugData(this.scoreDebug);
    this.gameOverText.setText(
      `GAME OVER\n` +
        `Press R or tap to restart\n` +
        `Final Score: ${s.score}\n` +
        `Survived: ${s.elapsedSeconds.toFixed(1)}s\n` +
        `Ships Destroyed: ${s.shipsDestroyedByPlayer}`
    );
  }

  /**
   * Frozen-state tick. No gameplay systems run, so hazards stay put, the
   * submarine doesn't move, nothing fires or spawns, and no further damage can
   * land. R (keyboard) or any tap (mobile) restarts; otherwise only the debug
   * text refreshes.
   */
  private updateGameOver(): void {
    this.gameOverText.setVisible(true);

    const rPressed =
      this.restartKey !== undefined &&
      Phaser.Input.Keyboard.JustDown(this.restartKey);
    if (rPressed || this.restartRequested) {
      // Full scene restart: SHUTDOWN handler destroys pools + listeners, then
      // create() rebuilds everything with full health and reset difficulty.
      this.scene.restart();
      return;
    }
    this.updateDebugText();
  }

  /** Refreshes the debug overlay, honoring the show / compact toggles. */
  private updateDebugText(): void {
    if (!this.showDebugText) {
      this.debugText.setVisible(false);
      return;
    }
    this.debugText.setVisible(true);
    this.debugText.setText(
      this.compactText ? this.buildCompactDebugLines() : this.buildFullDebugLines()
    );
  }

  /** Flags a restart on any pointer-down (consumed only while game over). */
  private onPointerDownRestart(): void {
    this.restartRequested = true;
  }

  /** DEV-only: F1 debug text, F2 current grid, F3 surface line, F4 compact. */
  private handleDebugToggleKeys(): void {
    const k = this.devKeys;
    if (!k) return;
    if (Phaser.Input.Keyboard.JustDown(k.f1)) this.showDebugText = !this.showDebugText;
    if (Phaser.Input.Keyboard.JustDown(k.f2)) this.waterDebug.toggleCurrents();
    if (Phaser.Input.Keyboard.JustDown(k.f3)) this.waterDebug.toggleSurface();
    if (Phaser.Input.Keyboard.JustDown(k.f4)) this.compactText = !this.compactText;
  }

  /** DEV-only: F5 -1 HP, F6 +1 HP, F7 force game over, F8 fast-forward 30s. */
  private handleDevCheatKeys(): void {
    const k = this.devKeys;
    if (!k) return;
    if (Phaser.Input.Keyboard.JustDown(k.f5)) this.playerHealth.damage(1);
    if (Phaser.Input.Keyboard.JustDown(k.f6)) this.playerHealth.heal(1);
    if (Phaser.Input.Keyboard.JustDown(k.f7)) this.playerHealth.damage(99);
    if (Phaser.Input.Keyboard.JustDown(k.f8)) this.difficulty.update(30000);
  }

  /**
   * Tests every active projectile against active ships. Each projectile is
   * consumed by at most one ship (the pool's tryHit returns on first overlap),
   * and a deactivated projectile is skipped immediately so it can't carry on
   * hitting. A "killed" outcome awards ship-kill score exactly once; off-screen
   * despawns never reach tryHit, so they award nothing. All bounds use reused
   * scratch rectangles — zero per-frame allocs.
   */
  private checkProjectileShipCollisions(): void {
    const projectiles = this.projectilePool.getAll();
    for (let i = 0; i < projectiles.length; i++) {
      const projectile = projectiles[i];
      if (!projectile.active) continue;

      projectile.getBounds(this.projBounds);
      const result = this.shipPool.tryHit(this.projBounds, PLAYER_PROJECTILE_DAMAGE);
      if (result !== "miss") {
        projectile.deactivate();
        if (result === "killed") this.scoreManager.addShipKill();
      }
    }
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  /** Resize-time work: resize the engine, rebuild bounds, re-clamp, redraw. */
  private layout(width: number, height: number): void {
    this.viewWidth = width;
    this.viewHeight = height;
    this.waterEngine.resize(width, height);

    this.recomputeBounds();
    this.submarine.clampPosition(this.bounds);

    this.waterDebug.draw(this.waterEngine, width, height);

    this.gameOverText.setPosition(width / 2, height / 2);

    this.debugText.setPosition(12, 12);
    this.updateDebugText();
  }

  /** Recomputes play bounds, with the top following the animated surface. */
  private recomputeBounds(): void {
    const surfaceAtSub = this.waterEngine.getSurfaceY(this.submarine.x);
    this.bounds.left = SUBMARINE_SIDE_PADDING;
    this.bounds.right = this.viewWidth - SUBMARINE_SIDE_PADDING;
    this.bounds.top = surfaceAtSub + SUBMARINE_SURFACE_PADDING;
    this.bounds.bottom = this.viewHeight - SUBMARINE_BOTTOM_PADDING;
  }

  /** Compact debug summary: the essentials for quick playtest reads. */
  private buildCompactDebugLines(): string {
    const health = this.playerHealth.getDebugData(this.healthDebug);
    const score = this.scoreManager.getDebugData(this.scoreDebug);
    const d = this.difficulty.getState();

    return [
      `Scene: ${STEP_LABEL}`,
      `FPS: ${this.game.loop.actualFps.toFixed(0)}  dt: ${this.lastDeltaMs.toFixed(1)}ms`,
      `HP: ${health.currentHealth}/${health.maxHealth}   Score: ${score.score}${score.isFinalized ? " (FINAL)" : ""}`,
      `Phase: ${d.phaseName} (${d.intensity01.toFixed(2)})`,
      `Active: ships ${this.shipPool.getActiveCount()}  torp ${this.torpedoPool.getActiveCount()}  mine ${this.minePool.getActiveCount()}  heal ${this.healPool.getActiveCount()}`,
      `GAME OVER: ${health.isGameOver ? "YES - R / tap to restart" : "no"}`,
    ].join("\n");
  }

  private buildFullDebugLines(): string {
    const dpr =
      typeof window !== "undefined" && window.devicePixelRatio
        ? window.devicePixelRatio.toFixed(2)
        : "n/a";

    const sub = this.submarine.getDebugData();
    const input = this.inputController.getState();
    const weapon = this.weaponController.getDebugData();
    const ships = this.shipPool.getDebugData(this.shipDebug);
    const spawner = this.shipSpawner.getDebugData(this.spawnerDebug);
    const torpedoes = this.torpedoPool.getDebugData(this.torpedoDebug);
    const drop = this.torpedoDropController.getDebugData(this.torpedoDropDebug);
    const mines = this.minePool.getDebugData(this.mineDebug);
    const mineSpawn = this.mineSpawner.getDebugData(this.mineSpawnerDebug);
    const heals = this.healPool.getDebugData(this.healDebug);
    const healSpawn = this.healSpawner.getDebugData(this.healSpawnerDebug);
    const health = this.playerHealth.getDebugData(this.healthDebug);
    const score = this.scoreManager.getDebugData(this.scoreDebug);
    const d = this.difficulty.getState();
    const s = this.sample;
    const b = this.bounds;

    return [
      `Game: ${GAME_NAME}`,
      `Scene: ${STEP_LABEL}`,
      `Canvas: ${Math.round(this.viewWidth)} x ${Math.round(this.viewHeight)}`,
      `DPR: ${dpr}  FPS: ${this.game.loop.actualFps.toFixed(0)}  dt: ${this.lastDeltaMs.toFixed(1)}ms`,
      `Score: ${score.score}${score.isFinalized ? " (FINAL)" : ""}  survival ${score.survivalScore}  kills ${score.shipKillScore}`,
      `Run time: ${score.elapsedSeconds.toFixed(1)}s  ships killed ${score.shipsDestroyedByPlayer}  shots ${score.shotsFired}`,
      `Hits taken: torpedo ${score.torpedoHitsTaken}  mine ${score.mineHitsTaken}  heals ${score.healsCollected}`,
      `Health: ${health.currentHealth}/${health.maxHealth}  dmg taken ${health.damageTaken}  heals ${health.healsCollected}`,
      `GAME OVER: ${health.isGameOver ? "YES - Press R to Restart" : "no"}`,
      `Difficulty: ${d.elapsedSeconds.toFixed(1)}s  intensity=${d.intensity01.toFixed(2)}  phase=${d.phaseIndex} (${d.phaseName})`,
      `Pos: ${sub.x.toFixed(0)}, ${sub.y.toFixed(0)}`,
      `Vel: ${sub.velocityX.toFixed(1)}, ${sub.velocityY.toFixed(1)}`,
      `Input: ${input.x.toFixed(2)}, ${input.y.toFixed(2)}`,
      `Source: ${input.source}`,
      `Fire: pressed=${input.firePressed} held=${input.fireHeld} src=${input.fireSource}`,
      `Shots: ${weapon.shotsFired}`,
      `Projectiles: ${weapon.activeCount} active / ${weapon.capacity} cap`,
      `Cooldown: ${weapon.cooldownRemainingMs.toFixed(0)}ms`,
      `Ships: ${ships.activeCount} active / ${ships.pooledCount} pooled / ${ships.activeCount + ships.pooledCount} cap`,
      `Ships spawned: ${ships.spawnedCount}  destroyed: ${ships.destroyedCount}`,
      `Ship cfg: ${d.shipSpawnIntervalMinMs.toFixed(0)}-${d.shipSpawnIntervalMaxMs.toFixed(0)}ms  max ${d.shipMaxActive}  hp ${d.shipHp}  spd x${d.shipSpeedMultiplier.toFixed(2)}`,
      `Next ship: ${spawner.nextSpawnMs.toFixed(0)}ms`,
      `Torpedoes: ${torpedoes.activeCount} active / ${torpedoes.pooledCount + torpedoes.activeCount} cap`,
      `Torpedoes dropped: ${torpedoes.droppedCount}   Sub torpedo hits: ${torpedoes.submarineHitCount}`,
      `Torp cfg: ${d.torpedoDropIntervalMinMs.toFixed(0)}-${d.torpedoDropIntervalMaxMs.toFixed(0)}ms  max ${d.torpedoMaxActive}  spd x${d.torpedoSpeedMultiplier.toFixed(2)}`,
      `Next drop: ${drop.nextDropMs.toFixed(0)}ms`,
      `Mines: ${mines.activeCount} active / ${mines.pooledCount + mines.activeCount} cap`,
      `Mines spawned: ${mines.spawnedCount}   Sub mine hits: ${mines.submarineHitCount}`,
      `Mine cfg: ${d.mineSpawnIntervalMinMs.toFixed(0)}-${d.mineSpawnIntervalMaxMs.toFixed(0)}ms  max ${d.mineMaxActive}  spd x${d.mineSpeedMultiplier.toFixed(2)}`,
      `Next mine: ${mineSpawn.nextSpawnInMs.toFixed(0)}ms`,
      `Heals: ${heals.activeCount} active / ${heals.pooledCount + heals.activeCount} cap (max ${healSpawn.maxActive})`,
      `Heals spawned: ${heals.spawnedCount}   collected: ${heals.collectedCount}`,
      `Next heal: ${healSpawn.nextSpawnInMs.toFixed(0)}ms`,
      `Water pressure x${d.waterCurrentPressureMultiplier.toFixed(2)} (planned)`,
      `SurfaceY@sub: ${s.surfaceY.toFixed(1)}`,
      `Current: ${s.currentX.toFixed(1)}, ${s.currentY.toFixed(1)}`,
      `Depth: ${s.depthRatio.toFixed(2)}`,
      `Bounds: ${Math.round(b.left)},${Math.round(b.top)} - ${Math.round(
        b.right
      )},${Math.round(b.bottom)}`,
    ].join("\n");
  }
}
