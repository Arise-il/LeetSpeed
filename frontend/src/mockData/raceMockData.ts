import type { MockPlayer, RaceSettings } from "../types/race";
import carYou from "../assets/race/car-you.png";
import carPurple from "../assets/race/car-purple.png";
import carYellow from "../assets/race/car-yellow.png";
import carRed from "../assets/race/car-red.png";
import flagGreen from "../assets/race/flag-green.png";
import flagPurple from "../assets/race/flag-purple.png";
import flagYellow from "../assets/race/flag-yellow.png";
import flagRed from "../assets/race/flag-red.png";

// One shared, finite passage. Replace these fixtures with the race API later.
export const raceText = "the quick brown fox jumps over a lazy dog while a tiny bird chirps from a tree branch high above the green grass and a gentle breeze blows across the field. we walk down the road to see a small lake near our home and sit with friends under a tall tree. steady practice builds confidence and helps your fingers discover a comfortable rhythm. focus on accuracy before increasing your speed and remember that every small improvement matters.";
export const mockPlayers: MockPlayer[] = [
  { id: "you", name: "Name (you)", color: "#bae4b6", car: carYou, flag: flagGreen, wpm: 0 },
  { id: "enemy-1", name: "enemy 1", color: "#999ce7", car: carPurple, flag: flagPurple, wpm: 65 },
  { id: "enemy-2", name: "enemy 2", color: "#eeee72", car: carYellow, flag: flagYellow, wpm: 52 },
  { id: "enemy-3", name: "enemy 3", color: "#d8817d", car: carRed, flag: flagRed, wpm: 40 },
];

// Change these values here until the backend supplies the race settings.
export const raceSettings: RaceSettings = {
  playerCount: 4, // 2, 3 or 4 total players, including you.
  duration: 30, // Countdown length in seconds.
  text: raceText,
};