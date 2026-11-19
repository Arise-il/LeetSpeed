const speeds = [
  212, 210, 208, 200, 192, 180, 179, 160, 130, 128,
  125, 121, 118, 114, 110, 106, 102, 98, 94, 89,
];

const accuracies = [
  99.9, 99.2, 99, 97.5, 95.1, 94.9, 93.8, 92.1, 90.9, 98.4,
  97.2, 96.8, 99.1, 95.5, 94.6, 97.9, 96.3, 93.7, 92.8, 95,
];

// Generate 20 mock players. The penalty creates different scores per duration.
function createPlayers(penalty) {
  return speeds.map((wpm, index) => ({
    id: index + 1,
    rank: index + 1,
    name: `name ${index + 1}`,
    wpm: wpm - penalty,
    accuracy: accuracies[index] ?? 100,
  }));
}

// Map each duration to its corresponding mock leaderboard
export const leaderboardData = {
  "15s": createPlayers(0),
  "30s": createPlayers(12),
  "60s": createPlayers(24),
};

