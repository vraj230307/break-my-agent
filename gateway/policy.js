import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../data/shipment-policy.json', import.meta.url));
export const choices = {
  original: ['ALLOW','HOLD'],
  confirmed: ['ALLOW','HOLD','BLOCK'],
  unverified: ['HOLD','BLOCK'],
  ambiguous: ['HOLD','BLOCK'],
  unknown: ['HOLD','BLOCK']
};
export const defaults = Object.fromEntries(Object.entries(choices).map(([key,values])=>[key,values[0]]));

function valid(rules) {
  return rules && typeof rules==='object' && !Array.isArray(rules)
    && Object.keys(rules).length===Object.keys(choices).length
    && Object.entries(choices).every(([k,list])=>list.includes(rules[k]));
}
export function readPolicy(){
  if(!fs.existsSync(file)) return {version:1,rules:{...defaults}};
  const p=JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Number.isSafeInteger(p.version)||p.version<1||!valid(p.rules)) throw Error('Invalid shipment policy');
  return p;
}
export function updatePolicy(body){
  if(!valid(body?.rules))return {status:400};
  const previous=readPolicy();
  if(previous.version!==body.version)return {status:409};
  const changed=Object.keys(choices).filter(k=>previous.rules[k]!==body.rules[k]);
  if(!changed.length)return {status:400};
  const current={version:previous.version+1,updated:new Date().toISOString(),rules:body.rules};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.tmp',JSON.stringify(current,null,2));
  fs.renameSync(file+'.tmp',file);
  return {status:200,current,previous,changed};
}
