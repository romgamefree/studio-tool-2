import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(p, import.meta.url));
export default {
  root: at('./web'),
  plugins: [react()],
  build: { outDir: at('./dist'), emptyOutDir: true, assetsDir: 'static' }, // /assets is the server's fonts and sounds
  server: { fs: { allow: [at('.')] } },
};
