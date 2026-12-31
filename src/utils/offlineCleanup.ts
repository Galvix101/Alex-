import type { Language, TextProcessingOptions } from '../types';

const FILLER_PHRASES = [
  /\byou know\b[,\s]*/gi,
  /\bi mean\b[,\s]*/gi,
  /\buh+\b[,\s]*/gi,
  /\bum+\b[,\s]*/gi,
  /\ber+\b[,\s]*/gi,
  /\bah+\b[,\s]*/gi,
  /\bhmm+\b[,\s]*/gi,
];

/**
 * Deterministic rule-based cleanup used in Offline mode.
 * Strictly never adds words and preserves names, numbers, dates, and meaning.
 */
export function runOfflineRuleCleanup(
  rawText: string,
  language: Language,
  options: TextProcessingOptions
): { correctedText: string; unchanged: boolean } {
  const original = rawText.trim();
  if (!original || !options.enabled) {
    return { correctedText: original, unchanged: true };
  }

  let text = original;

  // 1. Remove filler sounds / phrases when enabled
  if (options.removeFillers) {
    for (const pattern of FILLER_PHRASES) {
      text = text.replace(pattern, '');
    }
    // Collapse accidental immediate duplicate words (case-insensitive), keeping first
    text = text.replace(/\b([\p{L}\p{N}]+)(?:\s+\1)+\b/giu, '$1');
  }

  // Normalize extra spaces and stray commas created by filler removal
  text = text
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/^[,\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text) {
    return { correctedText: original, unchanged: true };
  }

  // 2. Capitalize sentence starts and standalone pronoun "I" (skip Devanagari-only)
  if (options.capitalization && language !== 'hindi') {
    text = text.charAt(0).toUpperCase() + text.slice(1);
    text = text.replace(/([.!?]\s+)([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
    if (language === 'english' || language === 'auto') {
      text = text.replace(/\bi\b/g, 'I');
      text = text.replace(/\bi'([a-z]+)/gi, (_, rest: string) => `I'${rest.toLowerCase()}`);
    }
  }

  // 3. Ending punctuation
  if (options.punctuation) {
    const endsWithPunct = /[.!?।]$/.test(text);
    if (!endsWithPunct) {
      const hasDevanagari = /[\u0900-\u097F]/.test(text);
      text += hasDevanagari && language === 'hindi' ? '।' : '.';
    }
    text = text.replace(/\s+([.!?।])/g, '$1');
  }

  const unchanged = text === original;
  return { correctedText: text, unchanged };
}
