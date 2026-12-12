import type { ParagraphDifficulty } from "../types/admin";

export const paragraphRules = {
  easy: { minChars: 40, maxChars: 150, minWords: 8, maxAverage: 5.5, maxWord: 10, minScore: 0, maxScore: 2 },
  medium: { minChars: 80, maxChars: 300, minWords: 15, maxAverage: 7, maxWord: 18, minScore: 3, maxScore: 5 },
  hard: { minChars: 120, maxChars: 600, minWords: 20, maxAverage: null, maxWord: 35, minScore: 6, maxScore: 12 },
} satisfies Record<ParagraphDifficulty, { minChars: number; maxChars: number; minWords: number; maxAverage: number | null; maxWord: number; minScore: number; maxScore: number }>;

const complexSymbols = new Set(Array.from("@#$%&*+=/\\[]{}<>_"));
const length = (value: string) => Array.from(value).length;

// The handoff does not define exact tokenization, Unicode length or counted
// punctuation. Metrics below are previews, not replacements for the server.
export function validateParagraph(raw: string, difficulty: ParagraphDifficulty) {
  const text = raw.trim();
  const rules = paragraphRules[difficulty];
  const characters = length(text);
  const words = text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const lengths = words.map(length);
  const average = lengths.length ? lengths.reduce((sum, n) => sum + n, 0) / lengths.length : 0;
  const longest = lengths.reduce((max, n) => Math.max(max, n), 0);
  const hasDigits = /\p{Nd}/u.test(text);
  const hasComplex = Array.from(text).some((char) => complexSymbols.has(char));
  const punctuation = (text.match(/[.,!?]/g) ?? []).length;
  const score = 2 * (Number(average >= 5.5) + Number(lengths.filter(n => n >= 10).length >= 3)
    + Number(longest >= 12) + Number(hasDigits) + Number(hasComplex))
    + Number(punctuation >= 4) + Number(words.length >= 30);

  const blocking: string[] = [];
  if (!text) blocking.push("Enter a paragraph.");
  // Do not silently strip line breaks or control characters when submitting.
  // Unicode property escapes avoid control-character literals in regex source.
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(raw)) blocking.push("Use a single line without control characters.");
  const checks = [
    { label: `Characters: ${characters} / ${rules.minChars}–${rules.maxChars}`, passed: characters >= rules.minChars && characters <= rules.maxChars },
    { label: `Words: ${words.length} / at least ${rules.minWords}`, passed: words.length >= rules.minWords },
    { label: `Average word length: ${average.toFixed(2)} / ${rules.maxAverage === null ? "unlimited" : `at most ${rules.maxAverage}`}`, passed: rules.maxAverage === null || average <= rules.maxAverage },
    { label: `Longest word: ${longest} / at most ${rules.maxWord}`, passed: longest <= rules.maxWord },
    { label: `Numbers: ${difficulty === "easy" ? "not allowed" : "allowed"}`, passed: difficulty !== "easy" || !hasDigits },
    { label: `Complex symbols: ${difficulty === "hard" ? "allowed" : "not allowed"}`, passed: difficulty === "hard" || !hasComplex },
    { label: `Complexity score: ${score} / ${rules.minScore}–${rules.maxScore}`, passed: score >= rules.minScore && score <= rules.maxScore },
  ];
  if (difficulty === "easy") {
    checks.push({ label: "Easy characters: letters, combining marks, spaces and . , ! ?", passed: /^[\p{L}\p{M} .,!?]*$/u.test(text) });
  }
  // Block only unequivocal input errors for now. The backend implementation
  // must be compared before using estimated metrics as submission gates.
  if (difficulty === "easy" && /[0-9]/.test(text)) blocking.push("Easy paragraphs cannot contain digits.");
  if (difficulty !== "hard" && hasComplex) blocking.push("Complex symbols are allowed only in hard paragraphs.");
  if (difficulty === "easy" && !/^[\p{L}\p{M} .,!?]*$/u.test(text)) blocking.push("Easy text must use letters, combining marks, spaces and basic punctuation.");
  // ASCII text has the same length under UTF-16 and code-point counting.
  if (/^[\x20-\x7E]*$/.test(text) && (characters < rules.minChars || characters > rules.maxChars)) {
    blocking.push(`Use ${rules.minChars}–${rules.maxChars} characters for ${difficulty}.`);
  }
  return { characters, checks, blocking };
}
