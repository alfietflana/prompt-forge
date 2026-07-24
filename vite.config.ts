import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the production build works from any static host or file path.
export default defineConfig({
  base: './',
  plugins: [react()],
});
