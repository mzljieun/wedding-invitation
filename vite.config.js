import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { assertPublicClientEnv } from './config/public-client-env.js';
import { invitationSharingPlugin } from './config/invitation-sharing-plugin.js';

export default defineConfig(({ mode }) => ({
  base: '/wedding-invitation/',
  plugins: [react(), {
    name: 'check-public-client-env',
    apply: 'build',
    configResolved(config) { assertPublicClientEnv(config.env); },
  }, mode === 'invitation' && invitationSharingPlugin(), mode === 'rollback' && {
    name: 'preparation-only-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('src="/src/main.jsx"')) throw new Error('Rollback HTML entry changed');
        return html.replace('src="/src/main.jsx"', 'src="/src/rollback/main.jsx"');
      },
    },
  }],
}));
