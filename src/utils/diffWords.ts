export type DiffKind = 'same' | 'removed' | 'changed';

export interface DiffToken {
  text: string;
  kind: DiffKind;
}

function tokenize(input: string): string[] {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Computes word-level diff tokens for Raw vs Corrected side-by-side comparison.
 * - Raw view marks deleted fillers/repeats in pink strikethrough ('removed').
 * - Corrected view highlights modified/capitalized/punctuated words in yellow ('changed').
 */
export function computeTranscriptDiff(
  rawText: string,
  correctedText: string
): {
  rawTokens: DiffToken[];
  correctedTokens: DiffToken[];
  unchanged: boolean;
  removedCount: number;
  fixedCount: number;
} {
  const a = tokenize(rawText);
  const b = tokenize(correctedText);

  if (rawText.trim() === correctedText.trim()) {
    return {
      rawTokens: a.map((t) => ({ text: t, kind: 'same' })),
      correctedTokens: b.map((t) => ({ text: t, kind: 'same' })),
      unchanged: true,
      removedCount: 0,
      fixedCount: 0,
    };
  }

  const n = a.length;
  const m = b.length;

  // LCS matrix on lowercase-stripped word forms for alignment
  const norm = (w: string) => w.toLowerCase().replace(/^[,.;:!?'"()।]+|[,.;:!?'"()।]+$/g, '');
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (norm(a[i]) === norm(b[j]) && norm(a[i]).length > 0) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawTokens: DiffToken[] = [];
  const correctedTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  let removedCount = 0;
  let fixedCount = 0;

  while (i < n && j < m) {
    if (norm(a[i]) === norm(b[j]) && norm(a[i]).length > 0) {
      if (a[i] === b[j]) {
        rawTokens.push({ text: a[i], kind: 'same' });
        correctedTokens.push({ text: b[j], kind: 'same' });
      } else {
        rawTokens.push({ text: a[i], kind: 'same' });
        correctedTokens.push({ text: b[j], kind: 'changed' });
        fixedCount++;
      }
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawTokens.push({ text: a[i], kind: 'removed' });
      removedCount++;
      i++;
    } else {
      correctedTokens.push({ text: b[j], kind: 'changed' });
      fixedCount++;
      j++;
    }
  }

  while (i < n) {
    rawTokens.push({ text: a[i], kind: 'removed' });
    removedCount++;
    i++;
  }
  while (j < m) {
    correctedTokens.push({ text: b[j], kind: 'changed' });
    fixedCount++;
    j++;
  }

  return {
    rawTokens,
    correctedTokens,
    unchanged: false,
    removedCount,
    fixedCount,
  };
}
