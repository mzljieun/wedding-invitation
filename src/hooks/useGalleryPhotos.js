import { useEffect, useState } from 'react';
import { invitationApi } from '../services/api/invitation-api.js';

export default function useGalleryPhotos(api = invitationApi) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'loading', photos: [] });

  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    setState({ status: 'loading', photos: [] });
    api.getPhotos({ signal: controller.signal }).then(({ data }) => {
      if (!current) return;
      const photos = data.photos.map(photo => ({
        id: photo.id,
        revision: photo.revision,
        alt: photo.alt,
        thumbnail: photo.thumbnail.url,
        full: photo.full.url,
        landscape: photo.thumbnail.width > photo.thumbnail.height,
      }));
      setState({ status: photos.length ? 'ready' : 'empty', photos });
    }).catch(error => {
      if (!current || error.code === 'ABORTED') return;
      const unavailable = ['NOT_CONFIGURED', 'INVITATION_UNAVAILABLE'].includes(error.code);
      setState({ status: unavailable ? 'unavailable' : 'error', photos: [] });
    });
    return () => { current = false; controller.abort(); };
  }, [api, attempt]);

  return { ...state, retry: () => setAttempt(value => value + 1) };
}
