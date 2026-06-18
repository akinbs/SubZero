/**
 * Central tuning constants for Subzero.
 * Step 1 only needs layout/identity values — no gameplay tuning yet.
 */

/** Default logical (design) resolution. Mobile-first vertical. */
export const GAME_WIDTH = 390;
export const GAME_HEIGHT = 844;

/**
 * Vertical position of the water surface guide line, as a fraction of the
 * current canvas height (0 = top, 1 = bottom). ~42% keeps it in the 40–45% band.
 */
export const WATER_SURFACE_RATIO = 0.42;

/** Scene registry keys. Keeps scene-to-scene transitions free of magic strings. */
export const SCENE_KEYS = {
  BOOT: "BootScene",
  GAME: "GameScene",
} as const;

/** Identity strings surfaced in the debug overlay. */
export const GAME_NAME = "Subzero";
export const STEP_LABEL = "Step 11 Stability & Mobile Tuning Test";

/** Placeholder submarine dimensions (logical pixels). */
export const SUBMARINE_WIDTH = 96;
export const SUBMARINE_HEIGHT = 36;

/* ------------------------------------------------------------------ *
 * Submarine movement tuning (Step 2)
 *
 * Acceleration and max speed are in px/s and px/s² — true delta-time units.
 * The two DRAG values are per-frame retention multipliers tuned for 60fps;
 * the Submarine applies them frame-rate independently as pow(drag, dt*60),
 * so the feel is identical at 30 / 60 / 120 Hz.
 * ------------------------------------------------------------------ */

/** Thrust applied per second while input is held (px/s²). */
export const SUBMARINE_ACCELERATION = 650;
/** Hard cap on speed magnitude (px/s). */
export const SUBMARINE_MAX_SPEED = 260;
/** Velocity retained per 60fps frame while actively thrusting (heavier). */
export const SUBMARINE_WATER_DRAG = 0.9;
/** Velocity retained per 60fps frame while coasting (floatier glide). */
export const SUBMARINE_IDLE_DRAG = 0.94;

/** Gap kept between the water surface line and the top of the play area. */
export const SUBMARINE_SURFACE_PADDING = 48;
/** Gap kept above the bottom edge of the canvas. */
export const SUBMARINE_BOTTOM_PADDING = 48;
/** Gap kept inside the left/right edges of the canvas. */
export const SUBMARINE_SIDE_PADDING = 32;

/** Drag distance (px) from the touch origin that maps to full deflection. */
export const SUBMARINE_TOUCH_MAX_RADIUS = 72;

/* ------------------------------------------------------------------ *
 * WaterEngine v1 tuning (Step 3)
 *
 * All formulas live in WaterEngine; these are just the knobs. Time is real
 * elapsed milliseconds, so the *_SPEED values are small. Space frequencies
 * are in radians per pixel.
 * ------------------------------------------------------------------ */

/* Surface waves: two summed sines around the base surface line. */
export const WATER_WAVE_AMPLITUDE = 10;
export const WATER_WAVE_FREQUENCY = 0.018;
export const WATER_WAVE_SPEED = 0.0018;
export const WATER_SECONDARY_WAVE_AMPLITUDE = 4;
export const WATER_SECONDARY_WAVE_FREQUENCY = 0.043;
export const WATER_SECONDARY_WAVE_SPEED = 0.0026;

/* Current field strengths (px/s) and how depth scales them. */
export const WATER_CURRENT_BASE_STRENGTH = 18;
export const WATER_CURRENT_SECONDARY_STRENGTH = 8;
export const WATER_CURRENT_VERTICAL_STRENGTH = 6;
/** Fraction of strength tied to depth: surface ~0.35x, sea floor ~1.0x. */
export const WATER_CURRENT_DEPTH_MULTIPLIER = 0.65;

/* Current field time/space frequencies (kept slow for a calm, alive feel). */
export const WATER_CURRENT_SLOW_SPEED = 0.0006;
export const WATER_CURRENT_FAST_SPEED = 0.0013;
export const WATER_CURRENT_DEPTH_FREQUENCY = 0.004;
export const WATER_CURRENT_HORIZONTAL_FREQUENCY = 0.006;
export const WATER_CURRENT_VERTICAL_SPEED = 0.0009;
export const WATER_CURRENT_VERTICAL_FREQUENCY = 0.005;

/**
 * How strongly the current pushes the submarine. Applied as a delta-time
 * acceleration; the heavy idle drag (~97%/s) decays it, so this is tuned well
 * above the suggested 0.55 to keep the drift visible (~12 px/s) yet far below
 * the player's ~97 px/s thrust — the player always wins.
 */
export const WATER_CURRENT_PLAYER_INFLUENCE = 3.2;

export const WATER_DEBUG_GRID_SPACING = 96;
/** Horizontal sampling step (px) for the surface debug polyline. */
export const WATER_DEBUG_SURFACE_STEP = 20;

/* ------------------------------------------------------------------ *
 * Debug visualisation toggles (Step 11)
 *
 * Initial values for the runtime-toggleable debug layers. The renderer / scene
 * seed mutable flags from these so DEV F-keys (F1-F4) can flip them live. These
 * are debug aids, not UI — no on-screen controls.
 * ------------------------------------------------------------------ */

/** Draw the animated water surface debug polyline. */
export const DEBUG_SHOW_WATER_SURFACE = true;
/** Draw the current-field debug arrow grid (skips all sampling when off). */
export const DEBUG_SHOW_CURRENT_GRID = true;
/** Show the debug text overlay (hides + skips text building when off). */
export const DEBUG_SHOW_DEBUG_TEXT = true;
/** Start in compact debug-text mode (summary only) vs full detail. */
export const DEBUG_COMPACT_TEXT = false;

/* ------------------------------------------------------------------ *
 * Player projectiles / weapon (Step 4)
 * ------------------------------------------------------------------ */

/** Upward muzzle speed (px/s). Fast enough to feel responsive, slow enough
 *  to stay collision-friendly for the next step. */
export const PLAYER_PROJECTILE_SPEED = 520;
/** Hard despawn after this long alive (ms), as a safety net. */
export const PLAYER_PROJECTILE_MAX_LIFETIME_MS = 1800;
export const PLAYER_PROJECTILE_WIDTH = 4;
export const PLAYER_PROJECTILE_HEIGHT = 14;
/** How much water current nudges a projectile. Kept subtle so aim stays true. */
export const PLAYER_PROJECTILE_WATER_CURRENT_INFLUENCE = 0.35;
/** Off-screen margin (px) past which a projectile despawns. */
export const PLAYER_PROJECTILE_BOUNDS_MARGIN = 24;

/** Pre-allocated projectile count. Reused; never grown at runtime. */
export const PLAYER_PROJECTILE_POOL_SIZE = 32;

/** Minimum gap between shots (ms). */
export const PLAYER_FIRE_COOLDOWN_MS = 240;
/** Vertical offset from the submarine centre to the muzzle (negative = up). */
export const PLAYER_PROJECTILE_SPAWN_OFFSET_Y = -28;
/** Damage one projectile deals to a ship on hit. */
export const PLAYER_PROJECTILE_DAMAGE = 1;

/* ------------------------------------------------------------------ *
 * Surface ships (Step 5)
 * ------------------------------------------------------------------ */

export const SURFACE_SHIP_WIDTH = 56;
export const SURFACE_SHIP_HEIGHT = 20;

/** Vertical offset from the surface to the ship centre (negative = above). */
export const SURFACE_SHIP_Y_OFFSET = -18;
/** Per-60fps-frame fraction the ship eases toward the surface (anti-jitter). */
export const SURFACE_SHIP_SURFACE_FOLLOW_STRENGTH = 0.18;
/**
 * Extra collision height (px) below the hull — the "submerged" part. Ensures a
 * fast upward projectile reliably overlaps the ship before it despawns at the
 * surface (window must exceed the per-frame projectile step).
 */
export const SURFACE_SHIP_COLLISION_DEPTH = 18;

export const SURFACE_SHIP_SPEED_MIN = 55;
export const SURFACE_SHIP_SPEED_MAX = 95;
/** Off-screen distance (px) ships spawn from. */
export const SURFACE_SHIP_SPAWN_MARGIN = 80;
/** Off-screen distance (px) past which ships despawn. */
export const SURFACE_SHIP_DESPAWN_MARGIN = 120;

export const SURFACE_SHIP_POOL_SIZE = 8;

/* Ship spawn interval, max-active cap and HP are now driven by the
 * DifficultyDirector (see the per-phase tables below). */

/* ------------------------------------------------------------------ *
 * Enemy torpedoes (Step 6)
 *
 * Surface ships periodically drop torpedoes straight down into the water.
 * Mirrors the player-projectile model: the entity integrates its own motion
 * and is fed plain current numbers by its pool. Speed is deliberately slow so
 * torpedoes stay readable and dodgeable; current only nudges them subtly.
 * ------------------------------------------------------------------ */

/** Downward travel speed (px/s). Slow enough to dodge, fast enough to threaten. */
export const ENEMY_TORPEDO_SPEED = 165;
/** Hard despawn after this long alive (ms), as a safety net. */
export const ENEMY_TORPEDO_MAX_LIFETIME_MS = 6500;
export const ENEMY_TORPEDO_WIDTH = 8;
export const ENEMY_TORPEDO_HEIGHT = 24;
/** How strongly water current accumulates into torpedo velocity. */
export const ENEMY_TORPEDO_WATER_CURRENT_INFLUENCE = 0.65;
/**
 * Clamp on accumulated horizontal drift (px/s). Keeps the current-driven sway
 * subtle so torpedoes stay mostly vertical and readable instead of wandering.
 */
export const ENEMY_TORPEDO_MAX_DRIFT_X = 45;
/**
 * Vertical velocity stays inside [SPEED*MIN, SPEED*MAX] so a torpedo always
 * travels clearly downward even as vertical current nudges it.
 */
export const ENEMY_TORPEDO_VELOCITY_Y_MIN_FACTOR = 0.6;
export const ENEMY_TORPEDO_VELOCITY_Y_MAX_FACTOR = 1.4;
/** Off-screen margin (px) past which a torpedo despawns. */
export const ENEMY_TORPEDO_BOUNDS_MARGIN = 24;

/** Pre-allocated torpedo count. Reused; never grown at runtime. */
export const ENEMY_TORPEDO_POOL_SIZE = 24;

/* Ship torpedo drop controller (Step 6). Drop interval, max-active cap and
 * torpedo speed are now driven by the DifficultyDirector (tables below). */
/** Vertical offset below a ship's centre where its torpedo enters the water. */
export const SHIP_TORPEDO_DROP_Y_OFFSET = 18;

/* ------------------------------------------------------------------ *
 * Underwater mines (Step 7)
 *
 * Drifting obstacle hazards. A mine enters from off the right edge, below the
 * animated surface, and drifts mostly leftward to create forward-motion
 * pressure. Current nudges it subtly (non-accumulating, like a projectile, so
 * it never builds speed) and a deterministic per-mine bob adds gentle vertical
 * sway. Mines do not chase, home, or accelerate — they are dodgeable hazards.
 * ------------------------------------------------------------------ */

/** Pre-allocated mine count. Reused; never grown at runtime. */
export const MINE_POOL_SIZE = 16;

export const MINE_RADIUS = 13;
/** Length (px) of the radiating spike lines beyond the mine body. */
export const MINE_SPIKE_LENGTH = 5;

/** Leftward base horizontal speed range (px/s); always negative (right→left). */
export const MINE_BASE_SPEED_X_MIN = -55;
export const MINE_BASE_SPEED_X_MAX = -28;
/** Amplitude (px/s) of the deterministic vertical bob. */
export const MINE_VERTICAL_DRIFT_SPEED = 10;
/** Bob angular frequency (radians per ms). Slow, calm sway. */
export const MINE_BOB_FREQUENCY = 0.002;

/* Mines have NO lifetime despawn (Step 9): a mine must never vanish while still
 * on screen. They drift strictly leftward, so they always exit the left edge
 * and despawn via the off-screen margin check (or on submarine collision). */
/** How strongly water current nudges a mine. Kept subtle and non-accumulating. */
export const MINE_WATER_CURRENT_INFLUENCE = 0.75;

/** Off-screen distance (px) mines spawn beyond the right edge. */
export const MINE_SPAWN_MARGIN_X = 80;
/** Off-screen distance (px) past any edge at which a mine despawns. */
export const MINE_DESPAWN_MARGIN_X = 120;

/** Gap kept below the animated surface for the top of the spawn band. */
export const MINE_SURFACE_PADDING = 90;
/** Gap kept above the bottom edge for the bottom of the spawn band. */
export const MINE_BOTTOM_PADDING = 48;
/** Preferred minimum spawn distance from the submarine (px). */
export const MINE_MIN_SPAWN_DISTANCE_FROM_SUB = 120;

/* Mine spawn interval, max-active cap and speed are now driven by the
 * DifficultyDirector (see the per-phase tables below). */

/* ------------------------------------------------------------------ *
 * Difficulty director (Step 8)
 *
 * Time-only pressure progression. The director measures survival time, derives
 * a discrete phase (calm → normal → high → survival) and a smooth intensity01
 * meter, and emits per-phase tuning the existing spawners read each frame.
 *
 * Gameplay knobs come from the per-phase lookup tables below (indexed by phase:
 * 0 calm, 1 normal, 2 high, 3 survival) so the numbers match the design tables
 * exactly and stay trivially readable / tunable. intensity01 is the smooth
 * progress meter (debug + the planned water multiplier). All maxActive values
 * stay within the fixed pool capacities (ships 8 / torpedoes 24 / mines 16).
 * ------------------------------------------------------------------ */

/** Phase start times (ms of survival). Phase 0 (calm) starts at 0. */
export const DIFFICULTY_PHASE_1_START_MS = 30000;
export const DIFFICULTY_PHASE_2_START_MS = 75000;
export const DIFFICULTY_PHASE_3_START_MS = 150000;
/** Elapsed time at which intensity01 reaches 1.0. */
export const DIFFICULTY_FULL_INTENSITY_MS = 240000;

/** Water current pressure multiplier at full intensity (exposed/planned only). */
export const DIFFICULTY_WATER_PRESSURE_MAX = 1.25;

/* Per-phase ship tuning. Index: 0 calm, 1 normal, 2 high, 3 survival. */
export const DIFFICULTY_SHIP_SPAWN_MIN_MS = [2600, 2100, 1700, 1350] as const;
export const DIFFICULTY_SHIP_SPAWN_MAX_MS = [4400, 3600, 2900, 2400] as const;
export const DIFFICULTY_SHIP_MAX_ACTIVE = [2, 3, 3, 4] as const;
export const DIFFICULTY_SHIP_HP = [1, 2, 2, 3] as const;
export const DIFFICULTY_SHIP_SPEED_MUL = [0.9, 1.0, 1.12, 1.25] as const;

/* Per-phase torpedo tuning. */
export const DIFFICULTY_TORPEDO_DROP_MIN_MS = [2600, 2100, 1650, 1250] as const;
export const DIFFICULTY_TORPEDO_DROP_MAX_MS = [4200, 3400, 2800, 2300] as const;
export const DIFFICULTY_TORPEDO_MAX_ACTIVE = [3, 5, 6, 8] as const;
export const DIFFICULTY_TORPEDO_SPEED_MUL = [0.9, 1.0, 1.12, 1.22] as const;

/* Per-phase mine tuning. */
export const DIFFICULTY_MINE_SPAWN_MIN_MS = [4200, 3200, 2500, 1900] as const;
export const DIFFICULTY_MINE_SPAWN_MAX_MS = [6500, 5200, 4300, 3600] as const;
export const DIFFICULTY_MINE_MAX_ACTIVE = [2, 3, 4, 5] as const;
export const DIFFICULTY_MINE_SPEED_MUL = [0.85, 1.0, 1.1, 1.2] as const;

/* ------------------------------------------------------------------ *
 * Player health, damage & heal (Step 9)
 * ------------------------------------------------------------------ */

/** Submarine hit points. 3 damaging hits from full = game over. */
export const PLAYER_MAX_HEALTH = 3;
/** Damage one enemy torpedo deals to the submarine. */
export const TORPEDO_DAMAGE = 1;
/** Damage one mine deals to the submarine. */
export const MINE_DAMAGE = 1;
/** Health restored by one heal pickup. */
export const HEAL_PICKUP_AMOUNT = 1;

/* ------------------------------------------------------------------ *
 * Heal pickups (Step 9)
 *
 * Rare drifting collectible. Mirrors the mine/hazard flow (enters from off the
 * right edge, below the surface, drifts leftward with subtle current + bob) but
 * is beneficial. Very rare and capped at one active so it never trivialises the
 * game. Visually distinct: a cyan plus/cross.
 * ------------------------------------------------------------------ */

export const HEAL_PICKUP_POOL_SIZE = 4;
export const HEAL_PICKUP_RADIUS = 11;

/** Leftward base horizontal speed range (px/s); always negative (right→left). */
export const HEAL_PICKUP_BASE_SPEED_X_MIN = -48;
export const HEAL_PICKUP_BASE_SPEED_X_MAX = -24;
/** How strongly water current nudges a pickup. Subtle, non-accumulating. */
export const HEAL_PICKUP_WATER_CURRENT_INFLUENCE = 0.65;
/** Amplitude (px/s) of the deterministic vertical bob. */
export const HEAL_PICKUP_VERTICAL_DRIFT_SPEED = 8;
/** Bob angular frequency (radians per ms). Slow, calm sway. */
export const HEAL_PICKUP_BOB_FREQUENCY = 0.002;

/** Off-screen distance (px) pickups spawn beyond the right edge. */
export const HEAL_PICKUP_SPAWN_MARGIN_X = 80;
/** Off-screen distance (px) past any edge at which a pickup despawns. */
export const HEAL_PICKUP_DESPAWN_MARGIN_X = 120;

export const HEAL_PICKUP_SPAWN_INTERVAL_MIN_MS = 18000;
export const HEAL_PICKUP_SPAWN_INTERVAL_MAX_MS = 32000;
/** Only one heal pickup active at a time. */
export const HEAL_PICKUP_MAX_ACTIVE = 1;

/** Gap kept below the animated surface for the top of the spawn band. */
export const HEAL_PICKUP_SURFACE_PADDING = 95;
/** Gap kept above the bottom edge for the bottom of the spawn band. */
export const HEAL_PICKUP_BOTTOM_PADDING = 56;
/** Preferred minimum spawn distance from the submarine (px). */
export const HEAL_PICKUP_MIN_SPAWN_DISTANCE_FROM_SUB = 140;

/* ------------------------------------------------------------------ *
 * Scoring & run metrics (Step 10)
 * ------------------------------------------------------------------ */

/** Passive survival score earned per second alive. */
export const SURVIVAL_SCORE_PER_SECOND = 10;
/** Score awarded when a player projectile destroys a ship. */
export const SHIP_KILL_SCORE = 100;

/**
 * Toggle Arcade Physics debug rendering. Off by default; flip to true to
 * visualise bodies once physics work begins in a later step.
 */
export const PHYSICS_DEBUG = false;
