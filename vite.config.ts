import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths let the same build run on GitHub Pages,
  // Cloudflare Pages, or any static folder without reconfiguring.
  base: "./",
  server: {
    host: true,
  },
});
