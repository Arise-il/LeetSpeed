export type PlayerCount = 2 | 3 | 4;
export interface RaceSettings {
  playerCount: PlayerCount;
  duration: number; // Seconds.
  text: string;
}
export interface MockPlayer {
  id: string;
  name: string;
  color: string;
  car: string;
  flag: string;
  wpm: number;
}
export interface RacePlayer extends MockPlayer {
  progress: number;
  correctCharacters: number;
  accuracy: number;
  mistakes: number;
  finishedAt: number | null;
}