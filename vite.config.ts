import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot, type Plugin } from 'vite'
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Dev-only: on `vite` start, exports the real MTGA collection of this PC
 * (pc-sync/MtgaTutor-Sync.ps1 -ExportTo) into .devdata/collection.json, which the
 * app loads in dev mode (src/dev/devCollection.ts). Skipped off Windows or without MTGA.
 */
function devCollectionPlugin(): Plugin {
  return {
    name: 'mtgatutor-devdata',
    apply: 'serve',
    configureServer(server) {
      if (process.platform !== 'win32' || process.env.MTGATUTOR_DEVDATA === '0') return;
      const log = path.join(os.homedir(), 'AppData', 'LocalLow', 'Wizards Of The Coast', 'MTGA', 'Player.log');
      if (!fs.existsSync(log)) return;
      const root = server.config.root;
      const out = path.join(root, '.devdata', 'collection.json');
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'pc-sync', 'MtgaTutor-Sync.ps1'), '-ExportTo', out],
        { windowsHide: true }
      );
      let text = '';
      child.stdout.on('data', (d) => (text += d));
      child.stderr.on('data', (d) => (text += d));
      child.on('close', (code) => {
        const msg = text.trim().split(/\r?\n/).pop() || '';
        server.config.logger.info(`[devdata] ${code === 0 ? msg : `export failed (${code}): ${msg}`}`);
        if (code === 0) server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    react(),
    tailwindcss(),
    devCollectionPlugin(),
  ],
  server: {
    // Exported test collection: read on demand, never hot-reloaded.
    watch: { ignored: ['**/.devdata/**'] },
    // In git worktrees node_modules is a junction to the main checkout: allow its real path (fonts).
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), fs.realpathSync('node_modules')] },
    proxy: {
      '/moxfield-api': {
        target: 'https://api2.moxfield.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/moxfield-api/, ''),
        headers: {
          'User-Agent': 'MtgaTutor/1.2',
          'Accept': 'application/json',
        },
      },
    },
  },
})
