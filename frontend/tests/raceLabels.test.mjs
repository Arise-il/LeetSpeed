import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("only the local racer is labeled, including when finishing second", async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
  try {
    const { default: Lane } = await server.ssrLoadModule("/src/components/race/RaceLane.tsx");
    const { default: Results } = await server.ssrLoadModule("/src/components/race/RaceResultsModal.tsx");
    const players = ["Sam", "Alex"].map((name, index) => ({
      id: String(index), name, placement: index + 1, accuracy: 99, progress: 100, wpm: 60,
    }));
    for (const player of players) {
      const isSelf = player.id === "1";
      const html = renderToStaticMarkup(createElement(Lane, { player, isSelf }));
      assert.equal(html.includes("(You)"), isSelf);
    }
    const results = renderToStaticMarkup(createElement(Results, { players, selfId: "1", place: 2 }));
    assert.match(results, /Sam.*Alex \(You\)/s);
    assert.equal(results.split("(You)").length, 2);
  } finally {
    await server.close();
  }
});
