export const INTRO_DELAY_MS = 350;
export const INTRO_MINIMUM_MS = 900;

export default async function loadWeddingPage() {
  const started = performance.now();
  const page = await import('../pages/WeddingPage.jsx');
  const elapsed = performance.now() - started;

  // Fast loads skip the intro. Once it appears, allow time to read it.
  if (elapsed >= INTRO_DELAY_MS) {
    const remaining = INTRO_DELAY_MS + INTRO_MINIMUM_MS - elapsed;
    if (remaining > 0) {
      await new Promise(resolve => setTimeout(resolve, remaining));
    }
  }

  return page;
}
