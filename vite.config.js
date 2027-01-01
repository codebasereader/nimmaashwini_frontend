import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import upiDemoServer from './dev/upiDemoServer.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), upiDemoServer()],
})
