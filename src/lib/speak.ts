// پخش تلفظ: اول صدای سرور (Google TTS)؛ اگر سرور در دسترس نبود (مثلاً فیلتر
// vercel.app در ایران) با موتور TTS خود گوشی به آلمانی خوانده می‌شود — آفلاین.
import type { AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

export function speakGerman(player: AudioPlayer | null, text: string, slow = false) {
  const fallback = () => {
    try {
      Speech.stop();
      Speech.speak(text, { language: 'de-DE', rate: slow ? 0.6 : 0.95 });
    } catch {
      // هیچ‌وقت اپ را خراب نکن
    }
  };
  if (!player || !player.isLoaded) {
    fallback();
    return;
  }
  try {
    player.seekTo(0);
    player.play();
  } catch {
    fallback();
    return;
  }
  // اگر بعد از ۱.۵ ثانیه پخش شروع نشد، صدای گوشی
  setTimeout(() => {
    try {
      if (!player.playing && player.currentTime < 0.05) fallback();
    } catch {
      fallback();
    }
  }, 1500);
}
