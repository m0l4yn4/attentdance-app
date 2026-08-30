// frontend/vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        // Service workers are not needed during local development and add
        // noticeable startup work on the OneDrive-backed workspace.
        enabled: false
      },
      workbox: {
        // Don't precache API routes or uploads — they're dynamic
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        // Only cache static assets (js, css, images, fonts)
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
      },
      includeAssets: ['pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Attendance App',
        short_name: 'Attendance',
        description: 'App for scanning and managing attendance',
        theme_color: '#0d1a2e',
        background_color: '#060e1a',
        display: 'standalone',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000'
    }
  }
})
