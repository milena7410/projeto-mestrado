import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// BUILD_SINGLE=1 gera um único index.html (para compartilhar/demonstrar sem servidor).
const single = process.env.BUILD_SINGLE === '1'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(single
      ? [viteSingleFile()]
      : [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon-192.png', 'icon-512.png'],
            manifest: {
              name: 'Translado Hospitalar',
              short_name: 'Translado',
              description: 'Rastreabilidade e gestão preditiva do translado interno de pacientes',
              theme_color: '#0f4a96',
              background_color: '#f6f7f9',
              display: 'standalone',
              lang: 'pt-BR',
              icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
              ],
            },
          }),
        ]),
  ],
  build: single ? { outDir: 'dist-single' } : {},
  server: { host: true },
})
