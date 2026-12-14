import carYou from "../assets/race/car-you.png";
import carPurple from "../assets/race/car-purple.png";
import carYellow from "../assets/race/car-yellow.png";
import carRed from "../assets/race/car-red.png";
import flagGreen from "../assets/race/flag-green.png";
import flagPurple from "../assets/race/flag-purple.png";
import flagYellow from "../assets/race/flag-yellow.png";
import flagRed from "../assets/race/flag-red.png";

// The purple and yellow PNG filenames are reversed. Match the artwork itself.
const skins = [
  { car: carYou, flag: flagGreen, color: "#bae4b6" },
  { car: carPurple, flag: flagPurple, color: "#efea77" },
  { car: carYellow, flag: flagYellow, color: "#8d99e4" },
  { car: carRed, flag: flagRed, color: "#ce7872" },
];
export function raceAssets(skin: number) {
  return skins[skin] ?? skins[0];
}
