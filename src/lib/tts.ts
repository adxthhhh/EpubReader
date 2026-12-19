/**
 * Minimal wrapper around the Web Speech API for optional read-aloud support.
 */
export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(
  text: string,
  rate: number,
  callbacks: { onEnd?: () => void; onError?: () => void } = {}
): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.5, Math.min(2, rate));
  utterance.onend = () => callbacks.onEnd?.();
  utterance.onerror = () => callbacks.onError?.();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeech(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.cancel();
}

export function pauseSpeech(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.pause();
}

export function resumeSpeech(): void {
  if (!isTtsSupported()) return;
  window.speechSynthesis.resume();
}

