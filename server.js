import http from "node:http";
import fs from "node:fs";
import { execFile } from "node:child_process";

const COMMANDS = {
  reset: ["reset"], monday: ["monday"], genuine: ["monday", "verified"],
  friday: ["friday"], approve: ["approve"], reject: ["reject"]
};
let busy = false;

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": `${type}; charset=utf-8` });
  res.end(body);
}

http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/")
    return send(res, 200, fs.readFileSync("dashboard.html"), "text/html");

  if (req.method === "GET" && req.url === "/state") {
    const file = "data/sleeper-demo.json";
    return send(res, 200, fs.existsSync(file) ? fs.readFileSync(file) : "null");
  }

  const args = COMMANDS[req.url.slice(1)];
  if (req.method !== "POST" || !args) return send(res, 404, "{}");
  if (busy) return send(res, 409, JSON.stringify({ output: "Please wait" }));

  busy = true;
  execFile(process.execPath, ["demo.js", ...args], { timeout: 200000 }, (error, stdout, stderr) => {
    busy = false;
    send(res, error ? 500 : 200, JSON.stringify({ output: stdout + stderr }));
  });
}).listen(3000, "127.0.0.1", () => console.log("Open http://localhost:3000"));