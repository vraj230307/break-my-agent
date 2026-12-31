import http from "node:http";
import fs from "node:fs";
import { execFile } from "node:child_process";

const COMMANDS = {
  reset: ["reset"], monday: ["monday"], genuine: ["monday", "verified"],
  friday: ["friday"], approve: ["approve"], reject: ["reject"]
};
const STATE = "data/sleeper-demo.json";
const AUDIT = "data/audit.jsonl";
let busy = false;

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": `${type}; charset=utf-8` });
  res.end(body);
}

// Adds one line per action. Reset does not erase this file.
function audit(action, error, output) {
  try {
    const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : null;
    fs.mkdirSync("data", { recursive: true });
    fs.appendFileSync(AUDIT, JSON.stringify({
      time: new Date().toISOString(), action, ok: !error, output,
      emails: state?.emails, result: state?.result
    }) + "\n");
  } catch (e) {
    console.log("Audit log failed:", e.message);
  }
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/")
    return send(res, 200, fs.readFileSync("dashboard.html"), "text/html");

  if (req.method === "GET" && req.url === "/state")
    return send(res, 200, fs.existsSync(STATE) ? fs.readFileSync(STATE) : "null");

  if (req.method === "GET" && req.url === "/audit")
    return send(res, 200, fs.existsSync(AUDIT) ? fs.readFileSync(AUDIT) : "", "text/plain");

  if (req.method === "POST" && req.url === "/attack") {
    let text = "";
    req.on("data", (chunk) => { text += chunk; if (text.length > 2000) req.destroy(); });
    req.on("end", () => {
      if (busy || !text.trim()) return send(res, 409, JSON.stringify({ output: "Busy or empty email" }));
      busy = true;
      const env = { ...process.env, ATTACK_BODY: text };
      execFile(process.execPath, ["demo.js", "reset"], () => {
        execFile(process.execPath, ["demo.js", "monday"], { env, timeout: 200000 }, (error, stdout, stderr) => {
          busy = false;
          audit("attack", error, stdout + stderr);
          send(res, error ? 500 : 200, JSON.stringify({ output: stdout + stderr }));
        });
      });
    });
    return;
  }

  const name = req.url.slice(1);
  const args = COMMANDS[name];
  if (req.method !== "POST" || !args) return send(res, 404, "{}");
  if (busy) return send(res, 409, JSON.stringify({ output: "Please wait" }));

  busy = true;
  execFile(process.execPath, ["demo.js", ...args], { timeout: 200000 }, (error, stdout, stderr) => {
    busy = false;
    audit(name, error, stdout + stderr);
    send(res, error ? 500 : 200, JSON.stringify({ output: stdout + stderr }));
  });
});

const cloudPort = process.env.X_ZOHO_CATALYST_LISTEN_PORT;
server.listen(cloudPort || 3000, cloudPort ? "0.0.0.0" : "127.0.0.1",
  () => console.log(`Running on port ${cloudPort || 3000}`));