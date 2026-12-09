type Difficulty = "easy" | "medium" | "hard";
type Settings = {
  duration: number;
  difficulty: Difficulty;
  numbers: boolean;
  punctuation: boolean;
  custom: string;
};

// Data is supplied by the caller, so this function works with mock or fetched paragraphs.
// Use custom text when provided; otherwise build text from the selected difficulty.
export function generateWords(
  settings: Settings,
  passages: Record<Difficulty, string[]>,
): string[] {
  if (settings.custom.trim()) return settings.custom.trim().split(/\s+/);

  const source = passages[settings.difficulty];
  const words: string[] = [];

  // Reject missing data before choosing a random paragraph.
  if (!source?.length || source.some((paragraph) => !paragraph.trim())) {
    throw new Error("Practice paragraphs must contain non-empty text.");
  }

  // Combine several randomly selected passages to supply enough words for the timer.
  for (let i = 0; i < 12; i++)
    words.push(
      ...source[Math.floor(Math.random() * source.length)].trim().split(/\s+/),
    );

  // Optionally replace some words with numbers and add punctuation at fixed positions.
  return words.map((word, i) => {
    let result =
      settings.numbers && i % 9 === 6
        ? String(Math.floor(Math.random() * 999))
        : word;
    if (settings.punctuation) {
      if (i % 12 === 0) result = result[0].toUpperCase() + result.slice(1);
      if (i % 12 === 5) result += ",";
      if (i % 12 === 11) result += ".";
    }
    return result;
  });
}
