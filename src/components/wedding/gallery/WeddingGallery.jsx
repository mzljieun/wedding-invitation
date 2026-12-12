import { useRef, useState } from 'react';
import useGalleryPhotos from '../../../hooks/useGalleryPhotos.js';
import GalleryImage from './GalleryImage.jsx';
import './gallery.css';


export default function WeddingGallery({ api } = {}) {
  const { status, photos, retry } = useGalleryPhotos(api);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const pressedBackground = useRef(false);
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);

  function movePhoto(offset) {
    if (!photos.length) return;
    setSelected(index => (index + offset + photos.length) % photos.length);
  }

  function openPhoto(index, button) {
    trigger.current = button;
    setSelected(index);
    dialog.current.showModal();
  }

  function closePhoto() {
    setSelected(null);
    trigger.current?.focus();
  }

  return (
    <section className="wedding-gallery" aria-labelledby="gallery-title">
      <p className="wedding-gallery__label" lang="en">GALLERY</p>
      <h2 id="gallery-title">함께한 순간들</h2>
      {status !== 'ready' && <div className="wedding-gallery__status" role="status" aria-live="polite" aria-busy={status === 'loading'}>
        <p>{status === 'loading' ? '함께한 순간들을 불러오고 있어요.'
          : status === 'error' ? '사진 목록을 불러오지 못했어요.'
          : status === 'empty' ? '함께한 순간들을 곧 채워둘게요.'
          : '사진을 준비하고 있어요. 조금만 기다려 주세요.'}</p>
        {status === 'error' && <button type="button" className="wedding-gallery__retry" onClick={retry}>다시 불러오기</button>}
      </div>}
      {status === 'ready' && <>
      <ul className="wedding-gallery__track">
        {(showAll ? photos : photos.slice(0, 12)).map(({ id, revision, thumbnail, alt, landscape }, index) => (
          <li key={`${id}/${revision}`}>
            <GalleryImage src={thumbnail} alt={alt} thumbnail landscape={landscape}
              onOpen={button => openPhoto(index, button)} />
          </li>
        ))}
      </ul>
      {!showAll && photos.length > 12 && <button type="button" className="wedding-gallery__more"
        onClick={() => setShowAll(true)}>사진 더보기</button>}
      <p>사진을 누르면 크게 볼 수 있어요.</p>
      </>}
      <dialog className="wedding-gallery__dialog" ref={dialog} aria-label="웨딩 사진 크게 보기"
        onPointerDown={event => { pressedBackground.current = event.target === event.currentTarget; }}
        onClick={event => {
          if (pressedBackground.current && event.target === event.currentTarget) dialog.current.close();
          pressedBackground.current = false;
        }}
        onClose={closePhoto} onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }}>
        <button className="wedding-gallery__close" type="button" aria-label="확대 사진 닫기"
          autoFocus onClick={() => dialog.current.close()}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        <div className="wedding-gallery__dialog-photo">
          {selected !== null && photos[selected] && <GalleryImage
            key={`${photos[selected].id}/${photos[selected].revision}`}
            src={photos[selected].full} alt={photos[selected].alt} />}
        </div>
        <button className="wedding-gallery__arrow wedding-gallery__arrow--previous" type="button"
          onClick={() => movePhoto(-1)} disabled={photos.length < 2} aria-label="이전 사진">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14 6-6 6 6 6" /></svg>
        </button>
        <button className="wedding-gallery__arrow wedding-gallery__arrow--next" type="button"
          onClick={() => movePhoto(1)} disabled={photos.length < 2} aria-label="다음 사진">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m10 6 6 6-6 6" /></svg>
        </button>
        <div className="wedding-gallery__position" aria-live="polite">
          {selected === null ? '' : `${selected + 1} / ${photos.length}`}
        </div>
      </dialog>
    </section>
  );
}
