import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.js'],
    setupFiles: [],
    // Limite por teste: os 5 s de omissão falhavam testes certos quando o PC estava carregado (19/12/2026:
    // 4 testes a 5–10 s, que sozinhos passam). Um teste que precise de mais declara o seu.
    testTimeout: 60_000,
  },
})
