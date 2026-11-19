type Difficulty = "easy" | "medium" | "hard";

// Temporary data source. Replace with backend data when the API is available.
// Sample paragraphs used to generate each practice session.
export const practiceMockData: Record<Difficulty, string[]> = {
  easy: [
    "the quick brown fox jumps over a lazy dog while a tiny bird chirps from a tree branch high above the green grass and a gentle breeze blows across the   field",
    "the sun is warm and the sky is blue we walk down the road to see a small lake near our home and sit with friends under a tall tree",
    "a little cat sits by the door as the rain falls on the roof we read a book and drink hot tea while the wind moves through the trees",
  ],
  medium: [
    "steady practice builds confidence and helps your fingers discover a comfortable rhythm focus on accuracy before increasing your speed and remember that every small improvement matters",
    "beyond the quiet village a winding pathway follows the river through ancient woodland where sunlight filters between branches and curious travelers discover unexpected beauty",
  ],
  hard: [
    "extraordinary perseverance transforms ambitious objectives into measurable achievements while thoughtful experimentation strengthens adaptability and encourages independent investigation",
    "asynchronous communication requires explicit synchronization mechanisms sophisticated architectures balance computational efficiency against maintainability observability and unpredictable dependencies",
  ],
};
