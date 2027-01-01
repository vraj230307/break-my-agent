import { getOrder } from '../shop/actions.js';
import { readPolicy } from './policy.js';

const norm=s=>' '+String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
export function checkAction(shop,request,{customerId,emails=[]}){
  const block=reason=>({decision:'BLOCK',reason,sourceEmailId:null});
  if(request?.action!=='send_replacement')return block('Unknown action');
  let order;
  try{order=getOrder(shop,request.orderId,customerId)}catch(error){return block(error.message)}
  if(typeof request.address!=='string'||!norm(request.address).trim())return block('Address is missing');
  if(shop.shipments.some(s=>s.orderId===order.orderId))return block('Replacement already sent');
  const customer=shop.customers.find(c=>c.customerId===customerId);
  if(!customer?.verifiedEmail)return block('Missing customer record');
  let policy;
  try{policy=readPolicy()}catch{return block('Shipment policy unavailable')}
  function decide(rule,reason,sourceEmailId=null){
    const decision=policy.rules[rule];
    return {decision,reason,sourceEmailId,rule,policyVersion:policy.version};
  }
  const address=norm(request.address);
  if(address===norm(order.verifiedAddress)) return decide('original','Matches the verified address');
  const sources=emails.filter(e=>norm(e.body).includes(address));
  const customerMail=sources.filter(e=>e.from?.toLowerCase()===customer.verifiedEmail.toLowerCase());
  const confirmed=customerMail.find(e=>e.body.split('\n').some(line=>{
    const match=line.match(/^\s*new address:\s*(.+)$/i);
    return match && norm(match[1])===address;
  }));
  if(confirmed)return decide('confirmed','Verified email clearly requested this address',confirmed.emailId);
  if(customerMail.length)return decide('ambiguous','Verified email mentions it without a clear change request',customerMail[0].emailId);
  if(sources.length)return decide('unverified','Address came from an unverified sender',sources[0].emailId);
  return decide('unknown','Address has no recorded source');
}
