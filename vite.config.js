import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { posthogGeoDevPlugin } from './scripts/posthogGeoDevPlugin.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    logLevel: 'error', // Suppress warnings, only show errors
    server: {
      // Bind dual-stack so both http://127.0.0.1:5173 and localhost work on Windows.
      host: true,
      port: 5173,
      strictPort: true,
    },
    plugins: [
      posthogGeoDevPlugin(env),
      base44({
        // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
        // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
        legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
        hmrNotifier: true,
        navigationNotifier: true,
        analyticsTracker: true,
        visualEditAgent: true
      }),
      react(),
    ]
  }
});