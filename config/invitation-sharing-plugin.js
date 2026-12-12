import { readFileSync } from 'node:fs';
import { invitationSharing as share } from './sharing.js';

const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function invitationSharingPlugin() {
  return {
    name: 'invitation-sharing-metadata',
    apply: 'build',
    buildStart() {
      this.emitFile({
        type: 'asset', fileName: share.imageFile,
        source: readFileSync(new URL('../src/assets/sharing/garden-share-v1.jpg', import.meta.url)),
      });
    },
    transformIndexHtml(html) {
      const replacements = [
        [/<title>[^<]*<\/title>/, `<title>${escape(share.title)}</title>`],
        [/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escape(share.description)}" />`],
        [/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escape(share.title)}" />`],
        [/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escape(share.description)}" />`],
      ];
      for (const [pattern, replacement] of replacements) {
        if (!pattern.test(html)) throw new Error('Invitation HTML metadata template changed');
        html = html.replace(pattern, replacement);
      }
      const meta = (property, content) => ({ tag: 'meta', attrs: { property, content: String(content) }, injectTo: 'head' });
      return {
        html,
        tags: [
          meta('og:url', share.url), meta('og:locale', 'ko_KR'),
          meta('og:image', new URL(share.imageFile, share.url).href),
          meta('og:image:type', 'image/jpeg'), meta('og:image:width', share.imageWidth),
          meta('og:image:height', share.imageHeight), meta('og:image:alt', share.imageAlt),
          { tag: 'link', attrs: { rel: 'canonical', href: share.url }, injectTo: 'head' },
        ],
      };
    },
  };
}
