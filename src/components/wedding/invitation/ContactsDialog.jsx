import { useRef, useState } from 'react';
import { invitationApi } from '../../../services/api/invitation-api.js';
import useDeferredApiData from '../../../hooks/useDeferredApiData.js';

const sideLabels = { groom: '신랑측', bride: '신부측' };
const roleLabels = { groom: '신랑', bride: '신부', father: '아버지', mother: '어머니' };

function formatPhone(phone) {
  if (!phone) return '번호 미등록';
  const domestic = phone.startsWith('+82') ? `0${phone.slice(3).replace(/^0/, '')}` : phone;
  if (/^02\d{7,8}$/.test(domestic)) return domestic.replace(/^(02)(\d{3,4})(\d{4})$/, '$1-$2-$3');
  if (/^0\d{9,10}$/.test(domestic)) return domestic.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
  if (/^\d{8}$/.test(domestic)) return domestic.replace(/^(\d{4})(\d{4})$/, '$1-$2');
  return phone;
}

function Icon({ type }) {
  const paths = {
    phone: 'M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a13 13 0 0 1-7-7l2-2-2-5Z',
    sms: 'M3 5h18v14H3z M3 6l9 7 9-7',
  };

  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[type]} />
  </svg>;
}

export default function ContactsDialog({ api = invitationApi } = {}) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const pressedBackdrop = useRef(false);
  const [open, setOpen] = useState(false);
  const { status, data, retry } = useDeferredApiData(api.getContacts, open);

  return (
    <>
      <button ref={trigger} className="wedding-invitation__contact" type="button" aria-haspopup="dialog"
        onClick={() => { dialog.current.showModal(); setOpen(true); }}><Icon type="phone" /> 연락하기</button>
      <dialog className="wedding-contacts" ref={dialog} aria-labelledby="wedding-contacts-title"
        onClose={() => { setOpen(false); trigger.current?.focus(); }}
        onPointerDown={event => { pressedBackdrop.current = event.target === event.currentTarget; }}
        onClick={event => {
          if (pressedBackdrop.current && event.target === event.currentTarget) {
            const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
            if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.current.close();
          }
          pressedBackdrop.current = false;
        }}>
        <header>
          <h3 id="wedding-contacts-title">연락하기</h3>
          <button type="button" aria-label="연락처 닫기" autoFocus onClick={() => dialog.current.close()}>×</button>
        </header>
        {status !== 'ready' && <div className="wedding-contacts__feedback" role="status" aria-busy={status === 'loading'}>
          <p>{status === 'idle' || status === 'loading' ? '연락처를 불러오고 있어요.'
            : status === 'error' ? '연락처를 불러오지 못했어요.' : '연락처를 준비하고 있어요.'}</p>
          {status === 'error' && <button type="button" onClick={retry}>다시 불러오기</button>}
        </div>}
        {status === 'ready' && data.families.map(({ side, members }) => (
          <section key={side} className="wedding-contacts__group">
            <h4>{sideLabels[side]}</h4>
            {members.length === 0 && <p className="wedding-contacts__note">등록된 연락처가 없습니다.</p>}
            <ul>
              {members.map(({ id, role, name, phone }) => (
                <li key={id}>
                  <span className="wedding-contacts__role">{roleLabels[role]}</span>
                  <span className="wedding-contacts__identity">
                    <strong>{name}</strong>{' '}
                    <span className="wedding-contacts__number">({formatPhone(phone)})</span>
                  </span>
                  <div className="wedding-contacts__actions">
                    {[['tel', '전화', 'phone'], ['sms', '문자', 'sms']].map(([scheme, label, icon]) =>
                      phone ? <a key={scheme} href={`${scheme}:${phone}`} aria-label={`${name}에게 ${label}하기`}><Icon type={icon} /></a>
                        : <button key={scheme} type="button" disabled aria-label={`${name} ${label} 번호 미등록`}><Icon type={icon} /></button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {status === 'ready' && <p className="wedding-contacts__note">등록된 번호로 전화하거나 문자를 보낼 수 있어요.</p>}
      </dialog>
    </>
  );
}
