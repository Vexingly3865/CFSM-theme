import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

function escapeAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cfsmRuntimeMetaPlugin() {
  return {
    name: 'cfsm-runtime-meta',
    transformIndexHtml(html) {
      const apiBase = process.env.API_BASE || process.env.VITE_API_BASE || '';
      const title = process.env.TITLE || process.env.VITE_TITLE || '';
      const bgImage = process.env.BACKGROUND_IMAGE || process.env.VITE_BACKGROUND_IMAGE || '';
      const cspApi = process.env.CSP_API || process.env.VITE_CSP_API || '';
      const cspStatic = process.env.CSP_STATIC || process.env.VITE_CSP_STATIC || '';

      const metaTags = [];
      if (apiBase) {
        metaTags.push(`    <meta name="api-base" content="${escapeAttr(apiBase)}" />`);
      }
      if (title) {
        metaTags.push(`    <meta name="cfsm-title" content="${escapeAttr(title)}" />`);
      }
      if (bgImage) {
        metaTags.push(`    <meta name="cfsm-background-image" content="${escapeAttr(bgImage)}" />`);
      }
      if (cspApi || cspStatic) {
        const connectSources = ["'self'", 'https:', 'wss:', 'ws:', cspApi].filter(Boolean).join(' ');
        const staticSources = ["'self'", 'data:', 'blob:', 'https:', cspStatic].filter(Boolean).join(' ');
        const csp = [
          `default-src 'self' ${cspStatic}`.trim(),
          `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com ${cspStatic}`.trim(),
          `style-src 'self' 'unsafe-inline' ${cspStatic}`.trim(),
          `img-src ${staticSources}`,
          `font-src ${staticSources}`,
          `connect-src ${connectSources}`,
          `frame-src 'self' https://challenges.cloudflare.com`,
        ].join('; ');
        metaTags.push(`    <meta http-equiv="Content-Security-Policy" content="${escapeAttr(csp)}" />`);
      }

      let out = html;
      if (title) {
        out = out.replace(/<title>.*?<\/title>/, `<title>${escapeAttr(title)}</title>`);
      }
      return out.replace('<!--__CFSM_META__-->', metaTags.join('\n'));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [vue(), cfsmRuntimeMetaPlugin()],
  build: {
    outDir: 'dist',
    modulePreload: false, // One JS bundle, no dynamic imports to preload.
    assetsDir: 'assets',
    emptyOutDir: true,
    copyPublicDir: false,
    // CFSM proxies theme assets through the Worker. Bundle the two fonts and
    // small mask with the existing CSS/JS, keeping large WebP sheets cacheable.
    assetsInlineLimit: file => /\.(?:woff2|svg)$/i.test(file),
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
