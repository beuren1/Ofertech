/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { publicPagesPlugin } from './build/publicPages'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', ['VITE_API_URL', 'VITE_META_PIXEL_ID', 'FRONTEND_TUNNEL_HOST'])
  const tunnelHost = env.FRONTEND_TUNNEL_HOST?.trim().toLowerCase()
  const pixelId = env.VITE_META_PIXEL_ID?.trim() ?? ''
  if (command === 'build' && !/^\d+$/.test(pixelId)) {
    console.warn('VITE_META_PIXEL_ID ausente ou inválido. O Pixel ficará desativado neste build.')
  }
  if (tunnelHost && !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(tunnelHost)) {
    throw new Error('FRONTEND_TUNNEL_HOST deve ser um hostname exato, sem protocolo, porta ou curinga.')
  }

  return {
    plugins: [react(), publicPagesPlugin()],
    optimizeDeps: { include: ['@techstark/opencv-js'] },
    server: {
      port: 5173,
      allowedHosts: ['localhost', '127.0.0.1', ...(tunnelHost ? [tunnelHost] : [])],
    },
    envPrefix: [],
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(env.VITE_API_URL ?? ''),
      ...(mode === 'test' ? {} : { 'import.meta.env.VITE_META_PIXEL_ID': JSON.stringify(pixelId) }),
    },
    test: {
      environment: 'jsdom',
    },
  }
})
