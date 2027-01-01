// Local, single-process edition. Accounts live outside the Git checkout.
import fs from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
const home=join(homedir(),'.break-my-agent');
const file=join(home,'accounts.json');
const roles=['Administrator','Reviewer','Viewer'];
const token=()=>randomBytes(32).toString('hex');
const hash=(pass,salt)=>scryptSync(pass,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024});
const credentials=password=>{
 const salt=token();
 return {salt,hash:hash(password,salt).toString('hex')};
};
const validName=name=>typeof name==='string'&&/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name);
const validPass=p=>typeof p==='string'&&p.length>=15&&p.length<=128&&p.trim().length>=15;
let accounts=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
if(!Array.isArray(accounts)||accounts.some(a=>!validName(a.name)||!roles.includes(a.role)||typeof a.enabled!=='boolean'||!a.salt||!/^[a-f0-9]{128}$/.test(a.hash))||(accounts.length&&!accounts.some(a=>a.enabled&&a.role==='Administrator')))throw Error('Check local account file.');
let setup=accounts.length?'':randomBytes(16).toString('hex');
export function setupMessage(){
 if(setup)console.log('Private first-run setup code (do not share):',setup);
}
const sessions=new Map();
const visible=({name,role,enabled})=>({name,role,enabled});
const roster=()=>accounts.map(visible);
function save(next){
 fs.mkdirSync(home,{recursive:true,mode:0o700});
 fs.writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});
 fs.renameSync(file+'.tmp',file);
 accounts=next;
}
const id=req=>req.headers.cookie?.match(/(?:^|; *)bma_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const life=8*3600000,idle=30*60000;
function identity(req){
 const now=Date.now();
 for(const [k,v] of sessions)if(now>=v.end||now-v.last>=idle)sessions.delete(k);
 const s=sessions.get(id(req));
 return s&&accounts.find(a=>a.name===s.name&&a.enabled);
}
const cookie=(value,seconds)=>'bma_session='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds;
const json=(res,status,data={})=>{
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));
};
function body(req,res,fn){
 let data='';
 req.setEncoding('utf8');
 req.on('data',part=>{if(data.length<=4096)data+=part});
 req.on('end',()=>{
  if(data.length>4096)return json(res,413);
  let v;try{v=JSON.parse(data)}catch{return json(res,400)}
  if(!v||typeof v!=='object')return json(res,400);
  try{fn(v)}catch{json(res,500,{error:'Unable to update local accounts.'})}
 });
}
let attempts=[];
function signIn(req,res){
 body(req,res,v=>{
  const now=Date.now();
  attempts=attempts.filter(t=>now-t<60000);
  if(attempts.length>=8)return json(res,429,{error:'Please wait one minute before retrying.'});
  const deny=()=>{attempts.push(now);json(res,401,{error:'Check your username, password or setup code.'})};
  const name=String(v.name||'').trim().toLowerCase();
  if(!validName(name)||!validPass(v.password))return deny();
  let user;
  if(setup){
   if(v.setup!==setup)return deny();
   user={name,role:'Administrator',enabled:true,...credentials(v.password)};
   save([user]);setup='';
  }else{
   if(v.setup)return deny();
   user=accounts.find(a=>a.name===name);
   const proof=hash(v.password,user?.salt||'missing');
   if(!user?.enabled||!timingSafeEqual(proof,Buffer.from(user.hash,'hex')))return deny();
  }
  sessions.delete(id(req));
  const key=token();sessions.set(key,{name,end:now+life,last:now});
  res.setHeader('Set-Cookie',cookie(key,life/1000));
  json(res,200,visible(user));
 });
}
function manage(req,res){
 body(req,res,v=>{
  const admin=identity(req);
  if(admin?.role!=='Administrator')return json(res,403);
  const name=String(v.name||'').trim().toLowerCase();
  if(!validName(name)||name===admin.name||!roles.includes(v.role)||typeof v.enabled!=='boolean')return json(res,400,{error:'Invalid account details or self-edit.'});
  const previous=accounts.find(a=>a.name===name);
  if((previous?'edit':'create')!==v.mode)return json(res,409,{error:'Account list changed or username already taken. Reload and check.'});
  if((!previous||v.password)&&!validPass(v.password))return json(res,400,{error:'Use 15–128 characters for the password.'});
  const entry={...(v.password?credentials(v.password):previous),name,role:v.role,enabled:v.enabled};
  save([...accounts.filter(a=>a.name!==name),entry]);
  for(const [key,s] of sessions)if(s.name===name)sessions.delete(key);
  json(res,200,roster());
 });
}
export function authorize(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Frame-Options','DENY');
 res.setHeader('X-Content-Type-Options','nosniff');
 const host=req.headers.host;
 if(!['localhost:3000','127.0.0.1:3000'].includes(host)){json(res,403);return false}
 const path=req.url,post=req.method==='POST',get=req.method==='GET';
 if(post&&req.headers.origin!=='http://'+host){json(res,403);return false}
 if(post&&path==='/login'){signIn(req,res);return false}
 if(post&&path==='/logout'){
   sessions.delete(id(req));res.setHeader('Set-Cookie',cookie('',0));json(res,200);return false
 }
 const u=identity(req);
 if(!u){
  if(get&&path==='/'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
   res.end(fs.readFileSync('login.html','utf8').replace('FIRST_SETUP',setup?'true':'false'));
  }else json(res,401);
  return false;
 }
 req.actor=visible(u);
 if(get&&path==='/me'){json(res,200,req.actor);return false}
 sessions.get(id(req)).last=Date.now();
 const admin=u.role==='Administrator';
 if(admin&&path==='/users'){
   if(get)json(res,200,roster());else if(post)manage(req,res);else json(res,405);
   return false;
 }
 if(get&&['/','/state','/audit','/policy','/what-if'].includes(path))return true;
 if(post&&admin&&path==='/policy')return true;
 if(post&&u.role!=='Viewer'&&['/reset','/monday','/genuine','/friday','/attack','/approve','/reject','/verify'].includes(path))return true;
 json(res,403);return false;
}
