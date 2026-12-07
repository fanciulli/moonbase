import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    // Listen on all interfaces: the dev server runs on the Mac mini
    // and is opened from the MacBook through VS Code port forwarding.
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
  },
});
