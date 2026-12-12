import { defineConfig, mergeConfig } from 'vite';
import publicConfig from './vite.config.js';

export default defineConfig(env => {
  if (env.mode === 'invitation') throw new Error('Private review cannot use the public invitation mode');
  return mergeConfig(publicConfig(env),{
  base:'/',
  build:{outDir:'dist-private-review',rollupOptions:{input:'review.html'}},
  });
});
