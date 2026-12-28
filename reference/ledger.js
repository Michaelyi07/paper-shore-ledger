'use strict';
function ledger(data,items){
 const lines=new Map(),events=[],seen=new Map();
 const fail=m=>{throw Error(m)};
 const round=(v,n,d)=>Math.floor((2*v*n+d)/(2*d));
 for(const [id,discount] of Object.entries(data.discounts)){
  const rows=data.orders.filter(l=>l.order===id).map(l=>({...l}));
  const total=rows.reduce((s,l)=>s+l.gross,0);
  let rest=discount;
  for(const l of rows){
   l.disc=Math.floor(discount*l.gross/total);
   rest-=l.disc;
  }
  rows.sort((a,b)=>discount*b.gross%total-discount*a.gross%total||a.line.localeCompare(b.line));
  rows.slice(0,rest).forEach(l=>l.disc++);
  for(const l of rows){
   l.paid=l.gross-l.disc;
   l.fee=round(l.paid,data.channels[l.channel],10000);
   lines.set(l.line,{...l,returned:0});
   events.push({...l,actual:l.day,refund:0,stock:l.qty*l.cost,id:'',batch:''});
  }
 }
 if(!Array.isArray(items)||!items.length)fail('请提供非空退款数组');
 for(const r of items){
  if(!r||!['id','batch'].every(k=>typeof r[k]==='string'&&/^[a-zA-Z0-9-]{1,32}$/.test(r[k])))fail('退款号或批次格式错误');
  const sig=JSON.stringify([r.batch,r.line,r.day,r.qty]);
  if(seen.has(r.id)){
   if(seen.get(r.id)!==sig)fail(r.id+' 同号冲突');
   continue;
  }
  const l=lines.get(r.line);
  if(!l)fail('未知订单行');
  if(typeof r.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.day)||isNaN(Date.parse(r.day))||new Date(r.day).toISOString().slice(0,10)!==r.day||r.day<l.day)fail('退款日期无效或早于销售日');
  if(!Number.isSafeInteger(r.qty)||r.qty<1||l.returned+r.qty>l.qty)fail('退册数无效或超量');
  seen.set(r.id,sig);
  l.returned+=r.qty;
 }
 for(const l of lines.values())l.returned=0;
 const unique=[...seen].map(([id,sig])=>{let [batch,line,day,qty]=JSON.parse(sig);return {id,batch,line,day,qty}});
 unique.sort((a,b)=>a.day.localeCompare(b.day)||(a.id<b.id?-1:a.id>b.id?1:0));
 for(const r of unique){
  const l=lines.get(r.line),n=l.returned+r.qty;
  const diff=v=>round(v,n,l.qty)-round(v,l.returned,l.qty);
  events.push({...l,actual:r.day,qty:-r.qty,gross:0,disc:0,paid:0,refund:diff(l.paid),fee:-diff(l.fee),stock:-l.cost*r.qty,id:r.id,batch:r.batch});
  l.returned=n;
 }
 for(const l of events){l.net=l.paid-l.refund;l.margin=l.net-l.fee-l.stock}
 return {events,unique};
}
function sum(rows){
 const t={};
 for(const k of ['gross','disc','paid','refund','net','stock','fee','margin'])t[k]=rows.reduce((v,l)=>v+l[k],0);
 return t;
}
if(typeof module!=='undefined')module.exports={ledger,sum};