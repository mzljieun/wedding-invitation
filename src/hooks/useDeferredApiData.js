import { useEffect, useRef, useState } from 'react';

// Keep successful data only for this mounted section. No persistent storage or automatic retries.
export default function useDeferredApiData(load, enabled) {
  const cached = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'idle', data: null });

  useEffect(() => {
    if (!enabled || cached.current?.load === load) return;
    const controller = new AbortController();
    let current = true;
    setState({ status: 'loading', data: null });
    load({ signal: controller.signal }).then(({ data }) => {
      if (!current) return;
      cached.current = { load, data };
      setState({ status: 'ready', data });
    }).catch(error => {
      if (!current || error.code === 'ABORTED') return;
      const unavailable = ['NOT_CONFIGURED', 'INVITATION_UNAVAILABLE'].includes(error.code);
      setState({ status: unavailable ? 'unavailable' : 'error', data: null });
    });
    return () => { current = false; controller.abort(); };
  }, [load, enabled, attempt]);

  return { ...state, retry: () => setAttempt(value => value + 1) };
}
