import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // globals: o Testing Library só limpa o DOM entre testes se afterEach for global
  test: { environment: 'node', globals: true, include: ['tests/**/*.test.{ts,tsx}'] }
})
