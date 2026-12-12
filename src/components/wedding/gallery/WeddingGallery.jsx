import { useRef, useState } from 'react';
import useGalleryPhotos from '../../../hooks/useGalleryPhotos.js';
import GalleryImage from './GalleryImage.jsx';
import './gallery.css';


export default function WeddingGallery({ api } = {}) {
  const { status, photos, retry } = useGalleryPhotos(api);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const track = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const pressedBackground = useRef(false);
  const [selected, setSelected] = useState(null);
  const [active, setActive] = useState(0);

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

  function slideStep() {
    const [firstCard, nextCard] = track.current?.children || [];
    return nextCard ? nextCard.offsetLeft - firstCard.offsetLeft : 1;
  }

  function goToSlide(index) {
    const target = Math.max(0, Math.min(photos.length - 1, index));
    track.current.scrollTo({ left: target * slideStep() });
  }

  function startDrag(event) {
    suppressClick.current = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag.current = { x: event.clientX, left: track.current.scrollLeft, index: active, moved: false };
    event.target.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const gesture = drag.current;
    if (!gesture) return;
    const delta = event.clientX - gesture.x;
    if (!gesture.moved && Math.abs(delta) < 8) return;
    if (!gesture.moved) {
      gesture.moved = true;
      suppressClick.current = true;
      event.currentTarget.classList.add('is-dragging');
    }
    track.current.scrollLeft = gesture.left - delta;
  }

  function finishDrag(event) {
    const gesture = drag.current;
    drag.current = null;
    if (!gesture) return;
    const delta = event.clientX - gesture.x;
    if (!gesture.moved && Math.abs(delta) < 32) return;
    suppressClick.current = true;
    event.currentTarget.classList.remove('is-dragging');
    const offset = Math.abs(delta) >= 32 && event.type === 'pointerup' ? -Math.sign(delta) : 0;
    goToSlide(gesture.index + offset);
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
      <div className="wedding-gallery__slider">
        <ul className="wedding-gallery__track" ref={track}
          onScroll={() => setActive(Math.max(0, Math.min(photos.length - 1, Math.round(track.current.scrollLeft / slideStep()))))}
          onPointerDown={startDrag} onPointerMove={moveDrag}
          onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}
          onClickCapture={event => {
            if (!suppressClick.current || event.detail === 0) return;
            suppressClick.current = false;
            event.stopPropagation();
          }}>
          {photos.map(({ id, revision, thumbnail, alt, landscape }, index) => (
            <li key={`${id}/${revision}`}>
              <GalleryImage src={thumbnail} alt={alt} thumbnail landscape={landscape}
                onOpen={button => openPhoto(index, button)} />
            </li>
          ))}
        </ul>
        <button className="wedding-gallery__arrow wedding-gallery__arrow--previous" type="button"
          onClick={() => goToSlide(active - 1)} disabled={active === 0} aria-label="갤러리 왼쪽으로">‹</button>
        <button className="wedding-gallery__arrow wedding-gallery__arrow--next" type="button"
          onClick={() => goToSlide(active + 1)} disabled={active === photos.length - 1} aria-label="갤러리 오른쪽으로">›</button>
      </div>
      <p className="wedding-gallery__counter"><strong>{active + 1}</strong> / {photos.length}</p>
      <p>옆으로 넘기고, 사진을 누르면 전체 구도를 볼 수 있어요.</p>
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
