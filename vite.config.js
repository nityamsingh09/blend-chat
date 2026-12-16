import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

// Clean URLs middleware
function cleanUrlsPlugin() {
  return {
    name: 'clean-urls',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url.split('?')[0].split('#')[0];
        
        // Skip assets, API calls, and paths with extensions
        if (
          url.match(/\.\w+$/) ||
          url === '/' ||
          url.startsWith('/@') ||
          url.startsWith('/node_modules/') ||
          url.startsWith('/public/')
        ) {
          return next();
        }
        
        // Try to serve corresponding .html file
        const htmlPath = url + '.html';
        req.url = htmlPath + (req.url.includes('?') ? '?' + req.url.split('?')[1] : '');
        next();
      });
    }
  };
}

export default defineConfig({
  root: '.',
  base: '/',
  publicDir: 'public',
  server: {
    port: 8000,
    host: '0.0.0.0',
    open: false,
    strictPort: false,
    fs: {
      strict: false
    }
  },
  plugins: [cleanUrlsPlugin()],
  resolve: {
    alias: {
      // Ensure proper module resolution
    }
  },
  optimizeDeps: {
    include: ['open-face-liveness', 'xstate']
  },
  build: {
    // Multi-page build configuration for clean URLs
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        login: resolve(__dirname, 'login.html'),
        signup: resolve(__dirname, 'signup.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        profile: resolve(__dirname, 'profile.html'),
        'video-chat': resolve(__dirname, 'video-chat.html'),
        verification: resolve(__dirname, 'verification.html'),
        'forgot-password': resolve(__dirname, 'forgot-password.html'),
        terms: resolve(__dirname, 'terms.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        guidelines: resolve(__dirname, 'guidelines.html'),
        'admin-index': resolve(__dirname, 'admin/index.html'),
        '404': resolve(__dirname, '404.html')
      }
    },
    assetsDir: 'assets',
    copyPublicDir: true
  }
});
