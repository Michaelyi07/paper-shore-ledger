'use strict';
const $=id=>document.getElementById(id),money=v=>(v/100).toFixed(2),fmt=v=>'¥'+(v/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const labels=['订单','行号','书名','站点','渠道','销售日','发生日','批次','退款号','册','原价','优惠','实收','退款','净销售','进货成本','渠道费用','贡献'];
const amounts=['gross','disc','paid','refund','net','stock','fee','margin'];
function waterfall(t){
 const names=['原价','优惠','实收','退款','净销售','进货成本','渠道费用','贡献'];
 const v=[t.gross,-t.disc,t.paid,-t.refund,t.net,-t.stock,-t.fee,t.margin];
 let y=0;
 const bars=v.map((n,i)=>{
  const total=[0,2,4,7].includes(i),a=total?0:y;
  y=a+n;
  return {a,b:y,n,total};
 });
 const low=Math.min(0,...bars.map(b=>b.b)),high=Math.max(0,...bars.map(b=>b.b));
 const pos=n=>33+(high-n)*168/(high-low||1);
 return `<svg viewBox="0 0 768 250" role="img" aria-label="销售贡献瀑布，数值详见表尾"><path stroke="#95afa4" d="M0 ${pos(0)}H768"/>${bars.map(({a,b,n,total},i)=>{
 const x=96*i+15,top=pos(Math.max(a,b)),h=Math.abs(pos(a)-pos(b)),c=total?'#173e37':n<0?'#c75534':'#138267';
 return `<g data-cents="${n}"><title>${names[i]} ${money(n)}</title>
 ${i<7?`<path stroke="#95a79c" stroke-dasharray="3 3" d="M${x+66} ${pos(b)}h30"/>`:''}
 <rect x="${x}" y="${top}" width="66" height="${n?Math.max(1.5,h):0}" fill="${c}" rx="3"/>
 <text x="${x+33}" y="${n<0?top+h+16:top-8}" text-anchor="middle" font-size="14" font-weight="bold" fill="${c}">${!total&&n>0?'+':''}${money(n)}</text>
 <text x="${x+33}" y="243" text-anchor="middle" font-size="14" fill="#365549">${names[i]}</text></g>`
 }).join('')}</svg>`
}
async function start(){
 const d=location.protocol==='file:'?snapshot:await (await fetch('market.json',{signal:AbortSignal.timeout(6000)})).json();
 let book=ledger(d,d.returns),saved,exportRows;
 const controls=[...document.querySelectorAll('#filters select,#filters input')];
 for(const k of ['site','channel','order']){
  $(k).add(new Option('全部',''));
  new Set(d.orders.map(l=>l[k])).forEach(x=>$(k).add(new Option(x,x)));
 }
 document.querySelector('thead').innerHTML='<tr>'+labels.map(x=>`<th scope="col">${x}</th>`).join('')+'</tr>';
 function render(msg=''){
  const basis=$('basis').value,a=$('start').value,b=$('end').value,invalid=a&&b&&a>b;
  const rows=book.events.filter(l=>['site','channel','order'].every(k=>!$(k).value||l[k]===$(k).value)&&(!a||l[basis]>=a)&&(!b||l[basis]<=b));
  rows.sort((x,y)=>x[basis].localeCompare(y[basis])||x.line.localeCompare(y.line)||x.actual.localeCompare(y.actual));
  const t=sum(rows);
  $('notice').textContent=[msg,invalid?'起始日不能晚于截止日':rows.length?'':'没有符合条件的账行'].filter(Boolean).join(' · ');
  $('sub').textContent=`${new Set(rows.map(l=>l.order)).size} 笔订单　/　${rows.filter(l=>l.id).length} 笔退款　·　人民币元`;
  $('cards').innerHTML=[['实收',t.paid],['退款',t.refund],['净销售',t.net],['销售贡献',t.margin]].map(([name,n])=>`<div><small>${name}</small><b data-cents="${n}">${fmt(n)}</b></div>`).join('');
  $('chart').innerHTML=waterfall(t);
  const series=[...new Set(rows.map(l=>l.channel))].map(k=>[k,sum(rows.filter(l=>l.channel===k)).margin]).sort((x,y)=>y[1]-x[1]);
  const peak=Math.max(1,...series.map(x=>Math.abs(x[1])));
  $('bars').innerHTML=series.map(([k,n])=>`<button data-kind="channel" data-key="${k}"><span class="row">${k} ↘ <span>${fmt(n)}</span></span><i><span style="width:${100*Math.abs(n)/peak}%;background:${n<0?'#c75534':'#23826c'}"></span></i></button>`).join('');
  $('note').textContent=basis==='day'?'按销售日归集 · 退款冲回原单，含后续退货。':'按退款日核算 · 销售留在原日，退货在实际退款日冲回。';
  $('count').textContent=rows.length+' 行';
  exportRows=rows.map(l=>[l.order,l.line,l.book,l.site,l.channel,l.day,l.actual,l.batch,l.id,l.qty,...amounts.map(k=>money(l[k]))]);
  document.querySelector('tbody').innerHTML=exportRows.map(r=>`<tr><td><button data-kind="order" data-key="${r[0]}">${r[0]}</button></td>${r.slice(1).map(v=>`<td>${v||'—'}</td>`).join('')}</tr>`).join('');
  document.querySelector('tfoot').innerHTML='<tr><th colspan="10">本期合计</th>'+amounts.map(k=>`<td>${money(t[k])}</td>`).join('')+'</tr>';
  $('csv').disabled=!rows.length;
 }
 controls.forEach(c=>c.onchange=()=>render());
 document.addEventListener('click',e=>{
  const hit=e.target.closest('[data-kind]');
  if(hit){$(hit.dataset.kind).value=hit.dataset.key;render();$(hit.dataset.kind).focus()}
 });
 function clear(){for(const c of controls)c.value=c.id==='basis'?'day':''}
 $('clear').onclick=()=>{saved=controls.map(c=>c.value);clear();$('undo').disabled=false;render()};
 $('undo').onclick=()=>{controls.forEach((c,i)=>c.value=saved[i]);$('undo').disabled=true;render()};
 $('reset').onclick=()=>{clear();book=ledger(d,d.returns);$('undo').disabled=true;render('已恢复初始账本')};
 const modal=document.querySelector('dialog');
 $('take').onclick=()=>{$('raw').value=JSON.stringify(d.batch,null,2);$('err').textContent='';modal.showModal()};
 $('close').onclick=()=>modal.close();
 $('commit').onclick=()=>{
  try{
   const pack=JSON.parse($('raw').value);
   if(!Array.isArray(pack)||!pack.length)throw Error('请提供非空退款数组');
   const next=ledger(d,[...book.unique,...pack]),n=next.unique.length-book.unique.length;
   book=next;modal.close();render(`新增 ${n} 笔，忽略重复 ${pack.length-n} 笔 · 按退款日及退款号重算，补录可能调整历史分币`);
  }catch(e){$('err').textContent=e instanceof SyntaxError?'JSON 格式错误':e.message}
 };
 $('csv').onclick=()=>{
  const lines=[labels,...exportRows].map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(','));
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='market.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 render();
}
start().catch(e=>{$('notice').textContent='账本加载失败 '+e.message;console.error(e)});