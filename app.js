// Configure these two values in config.js before deploying.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
const { createClient } = supabase;
const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let currentUser = null, trades = [], closingId = null, portfolio = null, portfolioError = "";
const $ = id => document.getElementById(id);
function showErr(m){
 let b=document.getElementById("err-banner");
 if(!b){b=document.createElement("div");b.id="err-banner";b.style.cssText="position:fixed;left:0;right:0;bottom:0;z-index:99;background:#4a1620;color:#ffd1d8;padding:10px 16px;font:13px/1.5 sans-serif;border-top:1px solid #ff5d73";document.body.appendChild(b)}
 b.textContent=m;
}
window.addEventListener("error",e=>{console.error(e.error||e.message);showErr("เกิดข้อผิดพลาดในสคริปต์: "+(e.message||"")+" — ตรวจสอบว่าอัปโหลด index.html, app.js, styles.css ครบและเป็นเวอร์ชันล่าสุด แล้วกด Ctrl+Shift+R")});
window.addEventListener("unhandledrejection",e=>{console.error(e.reason);showErr("เกิดข้อผิดพลาด: "+((e.reason&&e.reason.message)||e.reason))});
const pad2=n=>String(n).padStart(2,"0");
// รูปแบบเวลา: วว/ดด/ปปปป ชช:นน (24 ชม.)
const fmtDT=d=>`${pad2(d.getDate())}/${pad2(d.getMonth()+1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const localDate=()=>fmtDT(new Date());
const DT_HINT="รูปแบบเวลาไม่ถูกต้อง พิมพ์เป็น วว/ดด/ปปปป ชช:นน เช่น 14/12/2026 13:58";
function parseDT(s){
 const m=/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec((s||"").trim());
 if(!m)return new Date(NaN);
 let [,dd,mo,yy,hh,mi]=m.map(Number);
 if(yy>2400)yy-=543; // รองรับปี พ.ศ.
 const d=new Date(yy,mo-1,dd,hh,mi);
 if(d.getFullYear()!==yy||d.getMonth()!==mo-1||d.getDate()!==dd||d.getHours()!==hh||d.getMinutes()!==mi)return new Date(NaN);
 return d;
}
function maskDT(v){
 const d=v.replace(/\D/g,"").slice(0,12);let o=d.slice(0,2);
 if(d.length>2)o+="/"+d.slice(2,4);
 if(d.length>4)o+="/"+d.slice(4,8);
 if(d.length>8)o+=" "+d.slice(8,10);
 if(d.length>10)o+=":"+d.slice(10,12);
 return o;
}
["trade-date","close-date","edit-date","edit-close-date"].forEach(id=>$(id).addEventListener("input",e=>{const v=maskDT(e.target.value);if(v!==e.target.value)e.target.value=v}));
document.querySelectorAll("[data-now]").forEach(b=>b.onclick=()=>{$(b.dataset.now).value=localDate()});
const fmt = (n,d=2) => Number(n).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});

$("trade-date").value = localDate();

function authMessage(t){$("auth-message").textContent=t}
async function signIn(signup=false){
  const email=$("email").value.trim(), password=$("password").value;
  if(!email||!password){authMessage("กรุณากรอกอีเมลและรหัสผ่าน");return}
  authMessage("กำลังดำเนินการ...");
  const result=signup ? await client.auth.signUp({email,password}) : await client.auth.signInWithPassword({email,password});
  if(result.error){authMessage(result.error.message);return}
  if(signup && !result.data.session){authMessage("สมัครสำเร็จ กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี");return}
  authMessage("");
}
$("login-btn").onclick=()=>signIn(false);
$("signup-btn").onclick=()=>signIn(true);
$("logout-btn").onclick=async()=>{await client.auth.signOut();location.reload()};
client.auth.onAuthStateChange((_event,session)=>{if(session) startApp(session.user); else showAuth()});
async function boot(){const {data:{session}}=await client.auth.getSession(); if(session) startApp(session.user); else showAuth()}
function showAuth(){$("auth-screen").classList.remove("hidden");$("app").classList.add("hidden")}
async function startApp(user){currentUser=user;$("auth-screen").classList.add("hidden");$("app").classList.remove("hidden");$("user-email").textContent=user.email;try{await loadTrades()}catch(e){console.error(e);showErr("โหลดรายการเทรดไม่สำเร็จ: "+e.message)}
 try{await loadPortfolio()}catch(e){console.error(e)}
 subscribe()}
async function loadTrades(){
  const {data,error}=await client.from("trades").select("*").order("opened_at",{ascending:false});
  if(error){$("trade-message").textContent="โหลดข้อมูลไม่สำเร็จ: "+error.message;showErr("โหลดข้อมูลเทรดไม่สำเร็จ: "+error.message);return}
  trades=data||[];render();
}
function subscribe(){client.channel("shared-trades").on("postgres_changes",{event:"*",schema:"public",table:"trades"},()=>loadTrades()).subscribe()}
function getStats(){
 const closed=trades.filter(t=>t.status==="CLOSED"), wins=closed.filter(t=>netR(t)>0).length;
 let equity=0,peak=0,maxDD=0; const curve=[0];
 [...closed].sort((x,y)=>new Date(x.closed_at||x.opened_at)-new Date(y.closed_at||y.opened_at)).forEach(t=>{equity+=netR(t);peak=Math.max(peak,equity);maxDD=Math.max(maxDD,peak-equity);curve.push(equity)});
 return {closed,wins,rate:closed.length?wins/closed.length*100:0,net:closed.reduce((s,t)=>s+netR(t),0),maxDD,curve};
}
function render(){
 recomputeCosts();const s=getStats();$("total-trades").textContent=trades.length;$("win-rate").textContent=fmt(s.rate,1)+"%";
 $("net-r").textContent=fmt(s.net)+"R";$("net-r").style.color=s.net>=0?"#3ddc97":"#ff5d73";$("max-dd").textContent=fmt(s.maxDD)+"R";
 renderChart(s.curve);renderPortfolio();renderRows();
}
let lastCurve=[0],lastBal=null;
function drawChart(id,points,base,o){
 const svg=$(id),w=Math.max(320,Math.round(svg.getBoundingClientRect().width)||900),h=w<560?250:360;
 const padL=o.padL||56,padR=o.padR||76,padT=28,padB=30;
 svg.setAttribute("viewBox",`0 0 ${w} ${h}`);svg.style.height=h+"px";
 if(points.length<2){svg.innerHTML=`<text x="${w/2}" y="${h/2}" text-anchor="middle" fill="#62748c" font-size="14">${o.empty}</text>`;return}
 const min=Math.min(base,...points),max=Math.max(base,...points),span=(max-min)||1,lo=min-span*.08,hi=max+span*.08;
 const X=i=>padL+i*(w-padL-padR)/(points.length-1),Y=v=>h-padB-((v-lo)/(hi-lo))*(h-padT-padB);
 const coords=points.map((v,i)=>[X(i),Y(v)]);
 const path=coords.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
 const last=points[points.length-1],col=last>=base?"#3ddc97":"#ff5d73",lp=coords[coords.length-1],baseY=Y(base),gid="g-"+id;
 let grid="";
 for(let k=0;k<=4;k++){const v=min+span*k/4,y=Y(v);grid+=`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w-padR}" y2="${y.toFixed(1)}" stroke="#223043" stroke-opacity=".75"/>`;if(Math.abs(y-baseY)>14)grid+=`<text x="${padL-10}" y="${(y+4).toFixed(1)}" text-anchor="end" fill="#62748c" font-size="11">${o.axis(v)}</text>`}
 const dots=points.length<=80?coords.map((p,i)=>`<g><title>${o.tip(i,points[i])}</title><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="10" fill="transparent"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="#0f1824" stroke="${col}" stroke-width="2"/></g>`).join(""):"";
 svg.innerHTML=`<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".34"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${grid}<line x1="${padL}" y1="${baseY.toFixed(1)}" x2="${w-padR}" y2="${baseY.toFixed(1)}" stroke="#8696a8" stroke-dasharray="5 5"/><text x="${padL-10}" y="${(baseY+4).toFixed(1)}" text-anchor="end" fill="#8696a8" font-size="11">${o.baseLabel}</text><path d="${path} L${lp[0].toFixed(1)},${h-padB} L${padL},${h-padB} Z" fill="url(#${gid})"/><path d="${path}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}<circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="12" fill="${col}" fill-opacity=".2"/><circle cx="${lp[0].toFixed(1)}" cy="${lp[1].toFixed(1)}" r="5" fill="${col}"/><text x="${(lp[0]+16).toFixed(1)}" y="${(lp[1]+5).toFixed(1)}" fill="${col}" font-size="14" font-weight="600">${o.last(last)}</text><text x="${w-padR}" y="${h-8}" text-anchor="end" fill="#62748c" font-size="11">${points.length-1} เทรดที่ปิดแล้ว</text>`;
}
function renderChart(points){
 lastCurve=points;
 drawChart("equity-chart",points,0,{empty:"ยังไม่มีข้อมูลการเทรดที่ปิดแล้ว",baseLabel:"0R",axis:v=>fmt(v)+"R",last:v=>(v>0?"+":"")+fmt(v)+"R",tip:(i,v)=>(i?"เทรดที่ "+i:"เริ่มต้น")+": "+fmt(v)+"R"});
}
function renderBalanceChart(){
 if(!lastBal)return;
 const {cap,curve,cur}=lastBal,big=Math.max(...curve)>=1000;
 drawChart("balance-chart",curve,cap,{padL:big?72:60,padR:120,empty:"ยังไม่มีเทรดที่ปิดแล้ว กราฟยอดพอร์ตจะแสดงเมื่อมีรายการปิด",baseLabel:"เริ่มต้น",axis:v=>fmt(v,big?0:2),last:v=>fmt(v)+" "+cur,tip:(i,v)=>(i?"เทรดที่ "+i:"เงินทุนเริ่มต้น")+": "+fmt(v)+" "+cur});
}

// ---------- Fee (ตัวเงิน) ----------
// Fee ของแต่ละเทรดเป็นจำนวนเงิน หักจากยอดพอร์ตโดยตรง
// แปลงเป็นหน่วย R = Fee / (ยอดพอร์ตก่อนเทรดนั้น x Risk%)  จึงต้องตั้งค่าเงินทุนไว้
let costMap=new Map();
function recomputeCosts(){
 costMap=new Map();
 if(!portfolio||!(Number(portfolio.initial_capital)>0))return;
 let bal=Number(portfolio.initial_capital);
 trades.filter(t=>t.status==="CLOSED").sort((x,y)=>new Date(x.closed_at||x.opened_at)-new Date(y.closed_at||y.opened_at)).forEach(t=>{
  const risk=bal*Number(t.risk_percent)/100,c=risk>0?(Number(t.fee_amount)||0)/risk:0;
  costMap.set(t.id,c);
  bal=bal+(Number(t.pnl_r)-c)*risk;
 });
}
const costR=t=>costMap.get(t.id)||0;
const netR=t=>Number(t.pnl_r)-costR(t);
function costHint(){
 const fee=Number($("fee").value)||0;if(!(fee>0))return "";
 const p=getPortfolio();
 if(!p)return ` · Fee ${fmt(fee)} (ตั้งค่าเงินทุนเพื่อให้ระบบคำนวณผลสุทธิ)`;
 const r=p.bal*(Number($("risk").value)||1)/100,c=r>0?fee/r:0;
 return ` · Fee ${fmt(fee)} ${p.cur} ≈ ${fmt(c)}R (TP สุทธิ ≈ ${fmt(1.5-c)}R)`;
}
function applyDefaults(){
 $("fee").placeholder=portfolio?"0.00 "+portfolio.currency:"0.00";
}

// ---------- เงินทุนและการเติบโตของพอร์ต ----------
function getPortfolio(){
 if(!portfolio)return null;
 const cap=Number(portfolio.initial_capital);if(!(cap>0))return null;
 const closed=trades.filter(t=>t.status==="CLOSED").sort((x,y)=>new Date(x.closed_at||x.opened_at)-new Date(y.closed_at||y.opened_at));
 let bal=cap,gross=cap,fees=0,peak=cap,maxDD=0;const curve=[cap];
 closed.forEach(t=>{fees+=Number(t.fee_amount)||0;bal=bal*(1+netR(t)*Number(t.risk_percent)/100);gross=gross*(1+Number(t.pnl_r)*Number(t.risk_percent)/100);curve.push(bal);peak=Math.max(peak,bal);maxDD=Math.max(maxDD,(peak-bal)/peak*100)});
 return {cap,bal,gross,fees,pl:bal-cap,ret:(bal/cap-1)*100,maxDD,curve,cur:portfolio.currency||"USD"};
}
function moneyHint(){
 const p=getPortfolio();if(!p)return "";
 const r=p.bal*(Number($("risk").value)||1)/100;
 return ` · ยอดพอร์ต ${fmt(p.bal)} ${p.cur} → เสี่ยง ≈ ${fmt(r)} ${p.cur} / เป้าหมาย 1.5R ≈ +${fmt(r*1.5)} ${p.cur}`;
}
function renderPortfolio(){
 const empty=$("portfolio-empty"),body=$("portfolio-body"),p=getPortfolio();
 if(!p){
  empty.classList.remove("hidden");body.classList.add("hidden");lastBal=null;$("pf-cur-pill").textContent="—";
  $("portfolio-empty-text").textContent=portfolioError?"โหลดข้อมูลเงินทุนไม่สำเร็จ: "+portfolioError+" (ถ้าเพิ่งเพิ่มฟีเจอร์นี้ ให้รันไฟล์ add-portfolio.sql ใน Supabase ก่อน)":"ยังไม่ได้ตั้งค่าเงินทุน ใส่เงินทุนเริ่มต้นเพื่อติดตามการเติบโตของพอร์ตเป็นจำนวนเงิน และดูว่าแต่ละเทรดเสี่ยงเท่าไรตอนบันทึก";
  return;
 }
 empty.classList.add("hidden");body.classList.remove("hidden");
 const up=p.bal>=p.cap,col=up?"#3ddc97":"#ff5d73";
 $("pf-cur-pill").textContent=p.cur;
 $("pf-initial").textContent=fmt(p.cap);$("pf-initial-sub").textContent="สกุลเงิน "+p.cur;
 $("pf-balance").textContent=fmt(p.bal);$("pf-balance").style.color=col;
 $("pf-pl").textContent=(p.pl>0?"+":"")+fmt(p.pl)+" "+p.cur;$("pf-pl").style.color=col;
 $("pf-ret").textContent=(p.ret>0?"+":"")+fmt(p.ret)+"% ของเงินทุนเริ่มต้น";
 $("pf-dd").textContent=fmt(p.maxDD)+"%";
 $("pf-cost").textContent=p.fees>0?`Fee สะสม ${fmt(p.fees)} ${p.cur} · ถ้าไม่มี Fee ยอดพอร์ตจะเป็น ${fmt(p.gross)} ${p.cur}`:"ยังไม่มี Fee ในผลลัพธ์ ใส่ Fee ของแต่ละเทรดตอนบันทึกหรือปิดรายการ เพื่อให้ยอดพอร์ตตรงกับเงินจริง";
 lastBal={cap:p.cap,curve:p.curve,cur:p.cur};renderBalanceChart();
}
async function loadPortfolio(){
 const {data,error}=await client.from("portfolio_settings").select("*").eq("id",1).maybeSingle();
 portfolioError=error?error.message:"";portfolio=error?null:data;applyDefaults();render();
}
function openCapital(){
 $("capital-input").value=portfolio?portfolio.initial_capital:"";
 $("capital-currency").value=(portfolio&&portfolio.currency)||"USD";
 $("capital-message").textContent="";$("capital-modal").classList.remove("hidden");
}
$("capital-btn").onclick=openCapital;$("capital-empty-btn").onclick=openCapital;
$("cancel-capital").onclick=()=>$("capital-modal").classList.add("hidden");
$("save-capital").onclick=async()=>{
 const v=Number($("capital-input").value),cur=$("capital-currency").value;
 if(!(v>0)){$("capital-message").textContent="กรุณาระบุเงินทุนเริ่มต้นที่มากกว่า 0";return}
 $("capital-message").textContent="กำลังบันทึก...";
 const {error}=await client.from("portfolio_settings").upsert({id:1,initial_capital:v,currency:cur,updated_at:new Date().toISOString(),updated_by:currentUser.id});
 if(error){$("capital-message").textContent="บันทึกไม่สำเร็จ: "+error.message;return}
 $("capital-modal").classList.add("hidden");await loadPortfolio();
};

function renderRows(){
 const body=$("trade-rows");
 if(!trades.length){body.innerHTML='<tr><td colspan="10" class="empty">ยังไม่มีรายการ — เริ่มบันทึก Paper Trade รายการแรกได้เลย</td></tr>';return}
 body.innerHTML=trades.map(t=>`<tr class="r-${t.status==="OPEN"?"open":netR(t)>0?"win":netR(t)<0?"loss":"be"}"><td>${new Date(t.opened_at).toLocaleString("th-TH")}</td><td><b>${esc(t.symbol)}</b></td><td><span class="tag ${t.side==="BUY"?"buy":"sell"}">${t.side}</span></td><td>${fmt(t.entry_price,4)}</td><td>${fmt(t.stop_price,4)}</td><td>${fmt(t.target_price,4)}</td><td><span class="tag ${t.status==="OPEN"?"open-tag":netR(t)>0?"win":"loss"}">${t.status==="OPEN"?"OPEN":netR(t)>0?"WIN":netR(t)<0?"LOSS":"BREAKEVEN"}</span></td><td>${t.status==="OPEN"?"—":(netR(t)>0?"+":"")+fmt(netR(t))+"R"}</td><td>${esc(t.created_by_email||"สมาชิก")}</td><td><button class="table-btn" data-detail="${t.id}">รายละเอียด</button><button class="table-btn" data-edit="${t.id}">แก้ไข</button><button class="table-btn danger" data-delete="${t.id}">ลบ</button>${t.status==="OPEN"?`<button class="table-btn" data-close="${t.id}">ปิดรายการ</button>`:""}</td></tr>`).join("");
 body.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>openClose(b.dataset.close));
 body.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>openDelete(b.dataset.delete));
 body.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openEdit(b.dataset.edit));
 body.querySelectorAll("[data-detail]").forEach(b=>b.onclick=()=>openDetail(b.dataset.detail));
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function preview(){
 const e=Number($("entry").value),sl=Number($("stop").value),side=$("side").value;
 if(!(e>0&&sl>0)||(side==="BUY"?sl>=e:sl<=e)){$("trade-preview").textContent="ตรวจสอบ Entry และ SL: BUY ต้องมี SL ต่ำกว่า Entry และ SELL ต้องมี SL สูงกว่า Entry";return}
 const risk=Math.abs(e-sl),tp=side==="BUY"?e+1.5*risk:e-1.5*risk;
 $("trade-preview").textContent=`ระยะความเสี่ยง ${fmt(risk,4)} · Take Profit 1.5R = ${fmt(tp,4)} · ความเสี่ยงพอร์ต ${$("risk").value||1}%`+costHint()+moneyHint();
 return {e,sl,tp};
}
["entry","stop","side","risk","fee"].forEach(id=>$(id).addEventListener("input",preview));
$("trade-form").onsubmit=async ev=>{
 ev.preventDefault();$("trade-message").textContent="";
 const p=preview();if(!p)return;
 const date=parseDT($("trade-date").value);
 if(Number.isNaN(date.getTime())){$("trade-message").textContent=DT_HINT;return}
 if([0,6].includes(date.getDay())){$("trade-message").textContent="กฎข้อ 7: ไม่อนุญาตให้เปิดรายการใหม่ในวันเสาร์–อาทิตย์";return}
 if(!$("linreg").checked){$("trade-message").textContent="กฎข้อ 2: ต้องยืนยัน LinReg ก่อนบันทึก";return}
 const recent=[...trades].filter(t=>t.status==="CLOSED").sort((a,b)=>new Date(b.closed_at)-new Date(a.closed_at));
 let streak=0;for(const t of recent){if(netR(t)<0)streak++;else break}
 if(streak>=3){$("trade-message").textContent="กฎข้อ 6: แพ้ติดต่อกัน 3 ครั้งแล้ว ระบบหยุดเปิดรายการใหม่";return}
 const risk=Number($("risk").value);
 if(!(risk>0&&risk<=1)){$("trade-message").textContent="กฎข้อ 5: ความเสี่ยงต้องไม่เกิน 1% ต่อรายการ";return}
 const fee=Number($("fee").value||0);
 if(!(fee>=0)){$("trade-message").textContent="Fee ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป";return}
 const payload={symbol:$("symbol").value.trim().toUpperCase(),side:$("side").value,entry_price:p.e,stop_price:p.sl,target_price:p.tp,risk_percent:risk,fee_amount:fee,linreg_confirmed:true,opened_at:date.toISOString(),entry_reason:$("entry-reason").value.trim(),status:"OPEN",created_by:currentUser.id,created_by_email:currentUser.email};
 const {error}=await client.from("trades").insert(payload);
 if(error){$("trade-message").textContent="บันทึกไม่สำเร็จ: "+error.message;return}
 $("trade-form").reset();$("risk").value="1";$("trade-date").value=localDate();applyDefaults();$("trade-preview").textContent="บันทึกสำเร็จ";await loadTrades();
};
function openDetail(id){
 const t=trades.find(x=>x.id===id);if(!t)return;
 const items=[["1. เหตุผลในการเข้า Order",t.entry_reason||t.notes],["2. สิ่งที่เกิดขึ้น",t.what_happened],["3. สิ่งที่ได้เรียนรู้",t.lessons_learned],["4. สิ่งที่ต้องแก้ไข",t.to_improve]];
 $("detail-title").textContent=t.symbol+" · "+t.side;
 $("detail-body").innerHTML=`<p class="muted">เวลาเข้า: ${new Date(t.opened_at).toLocaleString("th-TH")}${t.closed_at?" · เวลาปิด: "+new Date(t.closed_at).toLocaleString("th-TH"):""}<br>Fee: ${fmt(t.fee_amount||0)}${portfolio?" "+portfolio.currency:""}${t.status==="CLOSED"&&portfolio?" ≈ "+fmt(costR(t))+"R · P/L สุทธิ "+fmt(netR(t))+"R (ก่อนหัก Fee "+fmt(t.pnl_r)+"R)":""}</p>`+items.map(([l,v])=>`<div class="detail-item"><h4>${l}</h4><p>${v?esc(v):"—"}</p></div>`).join("");
 $("detail-modal").classList.remove("hidden");
}
$("close-detail").onclick=()=>$("detail-modal").classList.add("hidden");


// ---------- ลบรายการ ----------
let deletingId=null;
function openDelete(id){
 const t=trades.find(x=>x.id===id);if(!t)return;
 deletingId=id;
 $("delete-summary").textContent=`${t.symbol} · ${t.side} · ${new Date(t.opened_at).toLocaleString("th-TH")}`;
 $("delete-message").textContent="";$("confirm-delete").disabled=false;
 $("delete-modal").classList.remove("hidden");
}
$("cancel-delete").onclick=()=>$("delete-modal").classList.add("hidden");
$("confirm-delete").onclick=async()=>{
 const btn=$("confirm-delete");btn.disabled=true;
 const {data,error}=await client.from("trades").delete().eq("id",deletingId).select();
 if(error){$("delete-message").textContent="ลบไม่สำเร็จ: "+error.message;btn.disabled=false;return}
 if(!data||!data.length){$("delete-message").textContent="ลบไม่สำเร็จ: ไม่มีสิทธิ์หรือไม่พบรายการ";btn.disabled=false;return}
 $("delete-modal").classList.add("hidden");await loadTrades();
};

// ---------- แก้ไขบันทึก ----------
let editingId=null;
const toLocalInput=iso=>fmtDT(new Date(iso));
function openEdit(id){
 const t=trades.find(x=>x.id===id);if(!t)return;
 editingId=id;
 $("edit-symbol").value=t.symbol;$("edit-side").value=t.side;
 $("edit-entry").value=t.entry_price;$("edit-stop").value=t.stop_price;$("edit-risk").value=t.risk_percent;$("edit-fee").value=t.fee_amount??0;
 $("edit-date").value=toLocalInput(t.opened_at);
 $("edit-exit").value=t.exit_price??"";
 $("edit-exit-wrap").classList.toggle("hidden",t.status!=="CLOSED");
 $("edit-close-wrap").classList.toggle("hidden",t.status!=="CLOSED");
 $("edit-close-date").value=t.closed_at?toLocalInput(t.closed_at):"";
 $("edit-reason").value=t.entry_reason||t.notes||"";
 $("edit-happened").value=t.what_happened||"";
 $("edit-lessons").value=t.lessons_learned||"";
 $("edit-improve").value=t.to_improve||"";
 $("edit-message").textContent="";
 $("edit-modal").classList.remove("hidden");
}
$("cancel-edit").onclick=()=>$("edit-modal").classList.add("hidden");
$("save-edit").onclick=async()=>{
 const msg=m=>{$("edit-message").textContent=m};
 const t=trades.find(x=>x.id===editingId);if(!t)return;
 const symbol=$("edit-symbol").value.trim().toUpperCase(),side=$("edit-side").value;
 const e=Number($("edit-entry").value),sl=Number($("edit-stop").value),risk=Number($("edit-risk").value);
 if(!symbol){msg("กรุณาระบุ Symbol");return}
 if(!(e>0&&sl>0)||(side==="BUY"?sl>=e:sl<=e)){msg("BUY ต้องมี SL ต่ำกว่า Entry และ SELL ต้องมี SL สูงกว่า Entry");return}
 if(!(risk>0&&risk<=1)){msg("กฎข้อ 5: ความเสี่ยงต้องไม่เกิน 1% ต่อรายการ");return}
 const fee=Number($("edit-fee").value||0);
 if(!(fee>=0)){msg("Fee ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");return}
 const dateStr=$("edit-date").value,date=parseDT(dateStr);
 if(Number.isNaN(date.getTime())){msg(DT_HINT);return}
 const dateChanged=dateStr!==toLocalInput(t.opened_at);
 if(dateChanged&&[0,6].includes(date.getDay())){msg("กฎข้อ 7: ไม่อนุญาตให้ใช้วันเสาร์–อาทิตย์");return}
 const r=Math.abs(e-sl);
 const patch={symbol,side,entry_price:e,stop_price:sl,target_price:side==="BUY"?e+1.5*r:e-1.5*r,risk_percent:risk,fee_amount:fee,
  entry_reason:$("edit-reason").value.trim(),what_happened:$("edit-happened").value.trim(),
  lessons_learned:$("edit-lessons").value.trim(),to_improve:$("edit-improve").value.trim()};
 if(dateChanged)patch.opened_at=date.toISOString();
 if(t.status==="CLOSED"){
  const exit=Number($("edit-exit").value);
  if(!(exit>0)){msg("กรุณาระบุ Exit Price");return}
  patch.exit_price=exit;
  const cStr=$("edit-close-date").value,cDate=parseDT(cStr);
  if(Number.isNaN(cDate.getTime())){msg(DT_HINT);return}
  if(cDate<(dateChanged?date:new Date(t.opened_at))){msg("เวลาปิดต้องไม่ก่อนเวลาเข้าเทรด");return}
  if(cStr!==(t.closed_at?toLocalInput(t.closed_at):""))patch.closed_at=cDate.toISOString();
  patch.pnl_r=(side==="BUY"?exit-e:e-exit)/r;
 }
 msg("กำลังบันทึก...");
 const {error}=await client.from("trades").update(patch).eq("id",editingId);
 if(error){msg("บันทึกไม่สำเร็จ: "+error.message);return}
 $("edit-modal").classList.add("hidden");await loadTrades();
};
function openClose(id){closingId=id;{const t0=trades.find(x=>x.id===id);$("close-fee").value=(t0&&Number(t0.fee_amount))||0}$("exit-price").value="";$("close-date").value=localDate();$("what-happened").value="";$("lessons-learned").value="";$("to-improve").value="";$("close-preview").textContent="";$("modal").classList.remove("hidden")}
$("cancel-close").onclick=()=>$("modal").classList.add("hidden");
function closePreview(){
 const t=trades.find(x=>x.id===closingId),exit=Number($("exit-price").value);if(!t||!(exit>0))return;
 const r=Math.abs(Number(t.entry_price)-Number(t.stop_price)),move=t.side==="BUY"?exit-Number(t.entry_price):Number(t.entry_price)-exit;
 const p=getPortfolio(),fee=Number($("close-fee").value)||0,c=p&&p.bal>0?fee/(p.bal*Number(t.risk_percent)/100):0,n=move/r-c;
 $("close-preview").textContent=`ผลจำลอง: ${fmt(move/r)}R${c>0?` − Fee ${fmt(c)}R = สุทธิ ${fmt(n)}R`:""} · ผลต่อพอร์ต ${fmt(n*Number(t.risk_percent))}%`;
}
$("exit-price").oninput=closePreview;$("close-fee").oninput=closePreview;
$("confirm-close").onclick=async()=>{
 const t=trades.find(x=>x.id===closingId),exit=Number($("exit-price").value);if(!t||!(exit>0))return;
 const closeFee=Number($("close-fee").value||0);
 if(!(closeFee>=0)){$("close-preview").textContent="Fee ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป";return}
 const closeDate=parseDT($("close-date").value);
 if(Number.isNaN(closeDate.getTime())){$("close-preview").textContent=DT_HINT;return}
 if(closeDate<new Date(t.opened_at)){$("close-preview").textContent="เวลาปิดต้องไม่ก่อนเวลาเข้าเทรด";return}
 const risk=Math.abs(Number(t.entry_price)-Number(t.stop_price)),move=t.side==="BUY"?exit-Number(t.entry_price):Number(t.entry_price)-exit,pnl=move/risk;
 const {error}=await client.from("trades").update({exit_price:exit,pnl_r:pnl,status:"CLOSED",closed_at:closeDate.toISOString(),fee_amount:closeFee,what_happened:$("what-happened").value.trim(),lessons_learned:$("lessons-learned").value.trim(),to_improve:$("to-improve").value.trim()}).eq("id",closingId);
 if(error){$("close-preview").textContent="ผิดพลาด: "+error.message;return}
 $("modal").classList.add("hidden");await loadTrades();
};
$("refresh-btn").onclick=loadTrades;
$("export-btn").onclick=()=>{
 const cols=["opened_at","closed_at","symbol","side","entry_price","stop_price","target_price","exit_price","risk_percent","pnl_r","net_r","fee_amount","status","created_by_email","entry_reason","what_happened","lessons_learned","to_improve"];
 const csv=[cols.join(","),...trades.map(t0=>{const t={...t0,net_r:t0.status==="CLOSED"?netR(t0):""};return cols.map(k=>'"'+String(t[k]??"").replace(/"/g,'""')+'"').join(",")})].join("\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="trading-journal.csv";a.click();URL.revokeObjectURL(a.href);
};
$("rules-img-btn").onclick=()=>$("img-modal").classList.remove("hidden");
$("img-modal").onclick=()=>$("img-modal").classList.add("hidden");
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal").forEach(m=>m.classList.add("hidden"))});
let rz;window.addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{renderChart(lastCurve);renderBalanceChart()},150)});
const tick=()=>{const el=$("clock");if(el)el.textContent=new Date().toLocaleTimeString("en-GB")+" "+Intl.DateTimeFormat().resolvedOptions().timeZone};tick();setInterval(tick,1000);
boot();
