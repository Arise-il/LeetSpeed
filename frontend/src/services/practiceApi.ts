import type { PracticePassages } from "../types/practice";

// Set this in .env.local. No mock data is bundled into the frontend.
const endpoint = import.meta.env.VITE_PRACTICE_API_URL;

export async function fetchPracticePassages(signal?: AbortSignal): Promise<PracticePassages> {
  if (!endpoint) throw new Error("Set VITE_PRACTICE_API_URL in .env.local and restart Vite.");
  // Timeout and unmount cancellation have separate handling so timeout shows Retry.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 10000);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Practice API returned HTTP ${response.status}.`);
    const data: unknown = await response.json();
    if (!isPracticePassages(data)) throw new Error("Practice API returned invalid paragraphs.");
    return data;
  } catch (error) {
    if (timedOut) throw new Error("Practice API took too long. Please retry.");
    throw error;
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
    return Array.isArray(paragraphs) && paragraphs.length > 0 &&
      paragraphs.every((text: unknown) => typeof text === "string" && text.trim().length > 0);
  });
}
