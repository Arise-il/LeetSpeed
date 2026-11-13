import http from "node:http";
import { readFileSync } from "node:fs";

const passages = JSON.parse(readFileSync(new URL("./passages.json", import.meta.url), "utf8"));
const port = Number(process.env.MOCK_API_PORT || 3001);
// Local development only: contains public sample paragraphs, no account data.
const server = http.createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Accept, Content-Type");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    return response.end();
  }
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (pathname !== "/api/practice/passages") {
    response.writeHead(404);
    return response.end(JSON.stringify({ message: "Endpoint not found" }));
  }
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET, OPTIONS");
    response.writeHead(405);
    return response.end(JSON.stringify({ message: "Method not allowed" }));
  }
  response.end(JSON.stringify(passages));
});
server.listen(port, "127.0.0.1", () => {
  console.log(`Mock practice API: http://localhost:${port}/api/practice/passages`);
});
