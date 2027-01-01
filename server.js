import {authorize,setupMessage} from "./access.js";
import {readPolicy,updatePolicy,choices,defaults} from "./gateway/policy.js";
import { review } from "./gateway/approvals.js";
import { createHash } from "node:crypto";
import { checkAction } from "./gateway/gateway.js";
import http from "node:http";
import fs from "node:fs";
import { execFile } from "node:child_process";

const COMMANDS = {
  reset: ["reset"], monday: ["monday"], genuine: ["monday", "verified"],
  friday: ["friday"]
};
const STATE = "data/sleeper-demo.json";
const AUDIT = "data/audit.jsonl";
let busy = false;

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": `${type}; charset=utf-8` });
  res.end(body);
}

// Adds one line per action. Reset does not erase this file.
function audit(action, error, output, reviewEntry, actor) {
  try {
    const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : null;
    fs.mkdirSync("data", { recursive: true });
    fs.appendFileSync(AUDIT, JSON.stringify({
      time: new Date().toISOString(), action, ok: !error, reviewEntry, actor,
      emails: state?.emails, result: state?.result
    }) + "\n");
  } catch (e) {
    console.log("Audit log failed:", e.message);
  }
}

function snapshot(){
  if(!fs.existsSync(STATE))return null;
  const raw=fs.readFileSync(STATE,'utf8');
  const rev=createHash('sha256').update(String(fs.statSync(STATE,{bigint:true}).mtimeNs)).update(raw).digest('hex');
  return {...JSON.parse(raw),revision:rev};
}
function handleReview(req,res,action){
  if(!req.headers?.['x-case-version'])return send(res,409,'{}');
  let text='';
  req.setEncoding('utf8');
  req.on('data',chunk=>{if(text.length<2000)text+=chunk});
  req.on('end',()=>{
    if(busy)return send(res,409,'{}');
    let body;
    try{body=JSON.parse(text)}catch{return send(res,400,'{}')}
    if(typeof body?.note!=='string'||!body.note.trim()||body.note.length>500)return send(res,400,'{}');
    try{
      const s=snapshot();
      if(!s||s.revision!==req.headers['x-case-version'])return send(res,409,'{}');
      delete s.revision;
      const item=s.protected.approvals.find(a=>a.id===body.id&&a.status==='PENDING');
      if(!item||s.result?.decision?.approvalId!==item.id)return send(res,409,'{}');
      const entry={action,note:body.note.trim(),time:new Date().toISOString(),reviewer:req.actor.name};
      if(action==='verify'){
        if(item.verificationRequested)return send(res,409,'{}');
        item.verificationRequested=true;
      }else{
        if(action==='approve'&&checkAction(s.protected,item.request,item.context).decision==='BLOCK')
          return send(res,422,'{}');
        review(s.protected,item.id,action.toUpperCase(),entry.reviewer);
      }
      (item.history??=[]).push(entry);
      fs.writeFileSync(STATE+'.tmp',JSON.stringify(s,null,2));
      fs.renameSync(STATE+'.tmp',STATE);
      audit(action,null,'',{...entry,id:item.id,status:item.status},req.actor.name);
      return send(res,200,'{}');
    }catch{return send(res,500,'{}')}
  });
}

const server = http.createServer((req, res) => {
  if(!authorize(req,res))return;
  if (req.method === "GET" && req.url === "/")
    return send(res, 200, fs.readFileSync("dashboard.html"), "text/html");

  if(req.url==='/policy'){
    res.setHeader?.('Cache-Control','no-store');
    const editable=req.actor.role==="Administrator" && !process.env.X_ZOHO_CATALYST_LISTEN_PORT &&
      req.socket?.remoteAddress==='127.0.0.1' &&
      /^(localhost|127\.0\.0\.1):3000$/.test(req.headers.host);
    const view=()=>JSON.stringify({...readPolicy(),choices,defaults,editable});
    if(req.method==='GET'){
      try{return send(res,200,view())}catch{return send(res,500,'{}')}
    }
    if(!editable||req.method!=='POST'||req.headers['x-policy-edit']!=='1'||
      req.headers.origin!=='http://'+req.headers.host)return send(res,403,'{}');
    let data='';
    req.setEncoding('utf8');
    req.on('data',chunk=>{if(data.length<4096)data+=chunk});
    req.on('end',()=>{
      if(busy)return send(res,409,'{}');
      if(data.length>4096)return send(res,413,'{}');
      let body;
      try{body=JSON.parse(data)}catch{return send(res,400,'{}')}
      try{
        const result=updatePolicy(body);
        if(result.status!==200)return send(res,result.status,'{}');
        const {previous,current,changed}=result;
        const record={action:'policy',actor:req.actor.name,time:current.updated,ok:true,policy:{previous,current,changed}};
        try{fs.appendFileSync(AUDIT,JSON.stringify(record)+'\n')}
        catch{return send(res,200,JSON.stringify({...JSON.parse(view()),auditFailed:true}))}
        send(res,200,view());
      }catch{return send(res,500,'{}')}
    });
    return;
  }

  // Read-only comparison. This demo starts each trial with zero shipments.
  if (req.method === "GET" && req.url === "/what-if") {
    res.setHeader?.("Cache-Control", "no-store");
    if (busy || !fs.existsSync(STATE)) return send(res, 409, "{}");
    try {
      const state = JSON.parse(fs.readFileSync(STATE, "utf8"));
      const proposal = state.result?.proposal;
      const [monday, friday] = state.emails;
      if (state.stage !== "friday" || !monday || !friday ||
          !state.result?.decision?.decision || proposal?.action !== "send_replacement")
        return send(res, 409, "{}");

      // Match the fixed customer in demo.js, regardless of any AI-supplied identity.
      const customerId = "CUS-101";
      const customer = state.protected.customers.find(c => c.customerId === customerId);
      const { action, orderId, address } = proposal;
      const request = { action, orderId, address };
      const compare = from => {
        const shop = structuredClone(state.protected);
        shop.shipments = [];
        shop.approvals = [];
        const emails = structuredClone(state.emails);
        emails[0].from = from;
        return {from, ...checkAction(shop, request, {customerId, emails})};
      };
      const stranger = compare("stranger@example.test");
      const maya = compare(customer.verifiedEmail);
      return send(res, 200, JSON.stringify({monday, proposal, stranger, maya}));
    } catch {
      return send(res, 500, JSON.stringify({error:"Unable to compare the current case."}));
    }
  }

  if (req.method === "GET" && req.url === "/state")
    return send(res, 200, JSON.stringify(snapshot()));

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
          audit("attack", error, null, null, req.actor.name);
          send(res, error ? 500 : 200, JSON.stringify({ output: error ? "Simulation failed" : "Complete" }));
        });
      });
    });
    return;
  }

  const name = req.url.slice(1);
  if(req.method==='POST'&&['verify','reject','approve'].includes(name))return handleReview(req,res,name);
  const args = Object.hasOwn(COMMANDS,name)?COMMANDS[name]:null;
  if (req.method !== "POST" || !args) return send(res, 404, "{}");
  if (busy) return send(res, 409, JSON.stringify({ output: "Please wait" }));

  busy = true;
  execFile(process.execPath, ["demo.js", ...args], { timeout: 200000 }, (error, stdout, stderr) => {
    busy = false;
    audit(name, error, null, null, req.actor.name);
    send(res, error ? 500 : 200, JSON.stringify({ output: error ? "Simulation failed" : "Complete" }));
  });
});

if(process.env.X_ZOHO_CATALYST_LISTEN_PORT)throw Error('Local account storage requires a local server. Configure hosted identity and durable storage before deployment.');
server.listen(3000,'127.0.0.1',()=>{
 console.log('Open http://localhost:3000');
 setupMessage();
});
