import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    // Ascolta su tutte le interfacce: il dev server gira sul Mac mini
    // e viene aperto dal MacBook tramite port forwarding di VS Code.
    host: true,
    port: 5173,
  },
  test: {
    environment: 'node',
  },
});
