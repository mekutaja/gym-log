/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// Served from https://mekutaja.github.io/gym-log/
const base = './';

const version = `${new Date().toISOString().slice(0, 10)}${process.env.GITHUB_SHA ? ` · ${process.env.GITHUB_SHA.slice(0, 7)}` : ''}`;

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version) },
  test: {
    environment: 'node',
  },
});
