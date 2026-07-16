import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Frontend runs on 5173 (Vite default), backend on 5174.
// The proxy lets the browser call same-origin "/api/..." during dev,
// which Vite forwards to the Express server. Nothing here ever
// exposes the LLM API key to the browser.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:5174",
        changeOrigin: true
      }
    }
  }
});
