import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/; the deploy job sets SITE_BASE to that path.
  base: process.env.SITE_BASE ?? '/',
  plugins: [tailwindcss(), svelte()],
});
