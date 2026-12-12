import { useEffect, useState } from 'react';

export default function useFocusInput() {
  const [input, setInput] = useState('keyboard');

  useEffect(() => {
    const pointer = () => setInput('pointer');
    const keyboard = event => {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) setInput('keyboard');
    };
    // Capture before a tap opens a dialog and transfers focus to its close button.
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, []);

  return input;
}
