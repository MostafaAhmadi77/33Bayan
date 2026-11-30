// پخش تلفظ: اول صدای سرور (Google TTS)؛ اگر سرور در دسترس نبود (مثلاً فیلتر)
// با موتور TTS خود گوشی به آلمانی خوانده می‌شود — آفلاین.
//
// نکته‌ی اندروید: پلیرِ useAudioPlayer بعد از یک بار پخش تا انتها، روی بعضی
// گوشی‌ها دیگر با seekTo/play دوباره پخش نمی‌شود. برای همین برای «هر» فشار دکمه
// یک پلیر تازه می‌سازیم و بعد از پایان پخش آزادش می‌کنیم؛ هر بار مثل بار اول.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { ttsUrl } from '@/lib/api';

let current: AudioPlayer | null = null;
let currentSub: { remove: () => void } | null = null;
let startTimer: ReturnType<typeof setTimeout> | null = null;

function stopCurrent() {
  if (startTimer) {
    clearTimeout(startTimer);
    startTimer = null;
  }
  try {
    currentSub?.remove();
  } catch {}
  currentSub = null;
  if (current) {
    const p = current;
    current = null;
    try {
      p.pause();
    } catch {}
    try {
      p.remove();
    } catch {}
  }
}

function speakWithDevice(text: string, slow: boolean) {
  try {
    Speech.stop();
    Speech.speak(text, { language: 'de-DE', rate: slow ? 0.6 : 0.95 });
  } catch {
    // هیچ‌وقت اپ را خراب نکن
  }
}

/** پارامتر اول فقط برای سازگاری با کدهای قبلی است و استفاده نمی‌شود. */
export function speakGerman(_player: AudioPlayer | null, text: string, slow = false) {
  if (!text) return;
  stopCurrent();
  try {
    Speech.stop();
  } catch {}

  let p: AudioPlayer;
  try {
    p = createAudioPlayer({ uri: ttsUrl(text, slow) });
  } catch {
    speakWithDevice(text, slow);
    return;
  }
  current = p;
  let started = false;
  try {
    currentSub = p.addListener('playbackStatusUpdate', (s) => {
      if (s.playing || s.currentTime > 0.05) started = true;
      if (s.didJustFinish && current === p) stopCurrent();
    });
  } catch {}
  try {
    p.play();
  } catch {
    stopCurrent();
    speakWithDevice(text, slow);
    return;
  }
  // اگر تا ۳ ثانیه صدای سرور شروع نشد (اینترنت/فیلتر)، صدای گوشی
  startTimer = setTimeout(() => {
    startTimer = null;
    if (current !== p) return;
    let ok = started;
    try {
      ok = ok || p.playing || p.currentTime > 0.05;
    } catch {}
    if (!ok) {
      stopCurrent();
      speakWithDevice(text, slow);
    }
  }, 3000);
}
