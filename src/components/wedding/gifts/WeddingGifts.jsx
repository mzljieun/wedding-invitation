import { useEffect, useState } from 'react';
import './gifts.css';
import { invitationApi } from '../../../services/api/invitation-api.js';
import useDeferredApiData from '../../../hooks/useDeferredApiData.js';

const sides = [{ side: 'groom', label: '신랑측' }, { side: 'bride', label: '신부측' }];

export default function WeddingGifts({ api = invitationApi } = {}) {
  const [feedback, setFeedback] = useState(null);
  const [openSides, setOpenSides] = useState([]);
  const { status, data, retry } = useDeferredApiData(api.getAccounts, openSides.length > 0);

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(null), feedback.failed ? 3000 : 1000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  async function copyAccount(id, accountNumber) {
    try {
      await navigator.clipboard.writeText(accountNumber.replace(/[\s-]/g, ''));
      setFeedback({ id, message: '복사했어요' });
    } catch {
      setFeedback({ id, message: '직접 복사해 주세요', failed: true });
    }
  }

  return (
    <section className="wedding-gifts" aria-labelledby="gifts-title">
      <p className="wedding-gifts__label" lang="en">WITH GRATITUDE</p>
      <h2 id="gifts-title">마음 전하실 곳</h2>
      <p className="wedding-gifts__message">
        저희의 시작을 축복해 주시는<br />
        모든 분께 진심으로 감사드립니다.
      </p>
      <div className="wedding-gifts__groups">
        {sides.map(({ side, label }) => {
          const accounts = data?.groups.find(group => group.side === side)?.accounts || [];
          return <details key={side} onToggle={event => {
            const open = event.currentTarget.open;
            setOpenSides(current => open ? [...new Set([...current, side])] : current.filter(value => value !== side));
          }}>
            <summary>{label} 마음 전하기 <span aria-hidden="true" /></summary>
            {status !== 'ready' ? (
              <div className="wedding-gifts__pending" role="status" aria-busy={status === 'loading'}>
                <p>{status === 'idle' || status === 'loading' ? '계좌 정보를 불러오고 있어요.'
                  : status === 'error' ? '계좌 정보를 불러오지 못했어요.' : '계좌 정보는 준비 중입니다.'}</p>
                {status === 'error' && <button type="button" className="wedding-gifts__retry" onClick={retry}>다시 불러오기</button>}
              </div>
            ) : accounts.length === 0 ? (
              <p className="wedding-gifts__pending">계좌 정보는 준비 중입니다.</p>
            ) : (
              <ul className="wedding-gifts__accounts">
                {accounts.map(({ id, holder, bank, number }) => {
                  return (
                    <li key={id}>
                      <div>
                        <strong>{holder}</strong>
                        <p>{bank} <span>{number}</span></p>
                      </div>
                      <div className="wedding-gifts__copy">
                        <button type="button" aria-label={`${holder} 계좌번호 복사`}
                          onClick={() => copyAccount(id, number)}>
                          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="8" y="8" width="12" height="12" rx="2" />
                            <path d="M5 16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2" />
                          </svg>
                        </button>
                        <span role="status" className="wedding-gifts__status">
                          {feedback?.id === id ? feedback.message : ''}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </details>;
        })}
      </div>
    </section>
  );
}
