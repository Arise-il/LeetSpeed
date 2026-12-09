import type { PracticePassages } from "../types/practice";

export async function fetchPracticePassages(
  signal?: AbortSignal,
): Promise<PracticePassages> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  const timeout = setTimeout(cancel, 10000);
  try {
    const response = await fetch("/api/practice/passages", {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok)
      throw new Error(`Practice API returned HTTP ${response.status}.`);
    const data: unknown = await response.json();
    if (!isPracticePassages(data))
      throw new Error("Practice API returned invalid paragraphs.");
    return data;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}

function isPracticePassages(value: unknown): value is PracticePassages {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return ["easy", "medium", "hard"].every((key) => {
    const paragraphs = data[key];
    return (
      Array.isArray(paragraphs) &&
      paragraphs.length > 0 &&
      paragraphs.every(
        (text: unknown) => typeof text === "string" && text.trim().length > 0,
      )
    );
  });
}
