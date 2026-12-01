import { SUPPORTED_LANGUAGES } from "@studye/contracts";

export function getSpeechLocale(langCode: string): string {
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
  return found?.speechLocale || "en-US";
}

export function getLanguageLabel(langCode: string): string {
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
  return found?.label || langCode.toUpperCase();
}

export function speakText(text: string, langCode: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    // Clean parenthetical reading guides for cleaner Japanese/Korean TTS if present
    const cleaned = text.replace(/\([^)]*\)/g, "").trim() || text;
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = getSpeechLocale(langCode);
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in restricted environments
  }
}
