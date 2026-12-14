import type { Locale } from "@/lib/i18n/translations";

/** Texto bilingüe { es, en }. */
type Bilingual = { en: string };

/**
 * Emociones de un trade. La clave es el valor que se guarda en la BD
 * (histórico, en español); el label se muestra según el idioma activo.
 */
export const EMOTION_LABELS: Record<string, Bilingual> = {
  disciplinado: { en: "Disciplined" },
  confiado: { en: "Confident" },
  paciente: { en: "Patient" },
  ansioso: { en: "Anxious" },
  miedo: { en: "Fearful" },
  codicia: { en: "Greedy" },
  frustrado: { en: "Frustrated" },
  "eufórico": { en: "Euphoric" },
  revenge_trading: { en: "Revenge Trading" },
  fomo: { en: "FOMO" },
};

/** Valores de emoción en el orden en que se ofrecen en los formularios. */
export const EMOTION_VALUES: string[] = Object.keys(EMOTION_LABELS);

export function emotionLabel(value: string, locale: Locale): string {
  return EMOTION_LABELS[value]?.en ?? value;
}

export const EXIT_REASON_LABELS: Record<string, Bilingual> = {
  take_profit: { en: "Take Profit" },
  stop_loss: { en: "Stop Loss" },
  trailing: { en: "Trailing Stop" },
  break_even: { en: "Break Even" },
  manual: { en: "Manual Exit" },
  timeout: { en: "Timeout" },
};

export function exitReasonLabel(value: string | null | undefined, locale: Locale): string {
  if (!value) return "No reason";
  return EXIT_REASON_LABELS[value]?.en ?? value;
}
