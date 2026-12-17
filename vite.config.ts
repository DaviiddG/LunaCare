import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { handleChat } from './api/chat';

function serveChat(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.envDir, ['LUNACARE_GEMINI_KEY', 'VITE_SUPABASE_']);
  server.middlewares.use('/api/chat', (req, res) => {
    void handleChat(req, res, env);
  });
}

export default defineConfig({
  // Older .env files also contain VITE_GEMINI_API_KEY. Only Supabase's public config belongs in the browser.
  envPrefix: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
  build: {
    rollupOptions: {
      output: { manualChunks: { supabase: ['@supabase/supabase-js'] } },
    },
  },
  plugins: [
    react(),
    {
      name: 'lunacare-chat',
      configureServer: serveChat,
      configurePreviewServer: serveChat,
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'nightlight.svg', 'luna-avatar.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: 'LunaCare - Cuidado de Bebés',
        short_name: 'LunaCare',
        description: 'Aplicación para registrar la dieta, sueño y pañales de tu bebé.',
        theme_color: '#6854c6',
        background_color: '#f8f8fd',
        icons: [
          {
            src: 'icon.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          },
          {
            src: 'icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
});
