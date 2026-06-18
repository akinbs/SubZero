import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Minimal Vite config for the Subzero React + Phaser foundation.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // expose on LAN so mobile devices can test the responsive canvas
  },
});
