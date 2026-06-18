import { useEffect, useRef } from "react";
import { SubzeroGame } from "../game/SubzeroGame";
import { GAME_PARENT_ID } from "../game/config/gameConfig";

/**
 * GameCanvas
 *
 * Mounts the Phaser game into a dedicated container div and tears it down on
 * unmount. Designed to survive React 18 StrictMode (which mounts → unmounts →
 * remounts effects in dev) and Vite HMR without ever leaving two live Phaser
 * instances pointing at the same DOM node.
 */
export function GameCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<SubzeroGame | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Guard against a duplicate instance within a single mount. We deliberately
    // rely on the instance ref only — NOT on the container's child count.
    // Phaser's destroy() is deferred to its next step, so during a StrictMode
    // remount the previous game's canvas may still be attached momentarily;
    // checking child count here would wrongly skip creating the new instance.
    if (gameRef.current) return;

    const game = new SubzeroGame();
    game.create(container);
    gameRef.current = game;

    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  return (
    <div
      id={GAME_PARENT_ID}
      ref={containerRef}
      className="subzero-game-container"
    />
  );
}
