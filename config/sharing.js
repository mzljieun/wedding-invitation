import { couple, wedding } from '../src/data/wedding.js';

export const invitationSharing = {
  title: `${couple.groom.name} · ${couple.bride.name} 결혼합니다`,
  description: `${wedding.dateLabel} · ${wedding.venue}`,
  url: wedding.publicUrl,
  imageFile: 'social/wedding-garden-v1.jpg',
  imageAlt: '초록 잎과 벽돌 담장 앞에서 함께 웃는 승훈과 지은',
  imageWidth: 1200,
  imageHeight: 630,
};
