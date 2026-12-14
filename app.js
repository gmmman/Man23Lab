// Configure these two values in config.js before deploying.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
const { createClient } = supabase;
const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let currentUser = null, trades = [], closingId = null;
const $ = id => document.getElementById(id);
const fmt = (n,d=2) => Number(n).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const localDate = () => { const d=new Date(); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,16); };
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
async function startApp(user){currentUser=user;$("auth-screen").classList.add("hidden");$("app").classList.remove("hidden");$("user-email").textContent=user.email;await loadTrades();subscribe()}
async function loadTrades(){
  const {data,error}=await client.from("trades").select("*").order("opened_at",{ascending:false});
  if(error){$("trade-message").textContent="โหลดข้อมูลไม่สำเร็จ: "+error.message;return}
  trades=data||[];render();
}
function subscribe(){client.channel("shared-trades").on("postgres_changes",{event:"*",schema:"public",table:"trades"},()=>loadTrades()).subscribe()}
function getStats(){
 const closed=trades.filter(t=>t.status==="CLOSED"), wins=closed.filter(t=>Number(t.pnl_r)>0).length;
 let equity=0,peak=0,maxDD=0; const curve=[0];
 [...closed].reverse().forEach(t=>{equity+=Number(t.pnl_r);peak=Math.max(peak,equity);maxDD=Math.max(maxDD,peak-equity);curve.push(equity)});
 return {closed,wins,rate:closed.length?wins/closed.length*100:0,net:closed.reduce((s,t)=>s+Number(t.pnl_r),0),maxDD,curve};
}
function render(){
 const s=getStats();$("total-trades").textContent=trades.length;$("win-rate").textContent=fmt(s.rate,1)+"%";
 $("net-r").textContent=fmt(s.net)+"R";$("net-r").style.color=s.net>=0?"#4cdbab":"#ff8c9b";$("max-dd").textContent=fmt(s.maxDD)+"R";
 renderChart(s.curve);renderRows();
}
function renderChart(points){
 const svg=$("equity-chart"),w=700,h=220,pad=22;
 if(points.length<2){svg.innerHTML='<text x="350" y="110" text-anchor="middle" fill="#8391a8">ยังไม่มีข้อมูลการเทรดที่ปิดแล้ว</text>';return}
 const min=Math.min(0,...points),max=Math.max(0,...points),range=max-min||1;
 const coords=points.map((v,i)=>[pad+i*(w-2*pad)/(points.length-1),h-pad-((v-min)/range)*(h-2*pad)]);
 const path=coords.map((p,i)=>(i?"L":"M")+p[0]+","+p[1]).join(" ");
 const zeroY=h-pad-((0-min)/range)*(h-2*pad);
 svg.innerHTML=`<line x1="${pad}" y1="${zeroY}" x2="${w-pad}" y2="${zeroY}" stroke="#34465f" stroke-dasharray="4 5"/><path d="${path}" fill="none" stroke="#39d6a2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="${pad}" y="13" fill="#8192aa" font-size="10">${fmt(max)}R</text><text x="${pad}" y="${h-2}" fill="#8192aa" font-size="10">${fmt(min)}R</text>`;
}
function renderRows(){
 const body=$("trade-rows");
 if(!trades.length){body.innerHTML='<tr><td colspan="10" class="empty">ยังไม่มีรายการ — เริ่มบันทึก Paper Trade รายการแรกได้เลย</td></tr>';return}
 body.innerHTML=trades.map(t=>`<tr><td>${new Date(t.opened_at).toLocaleString("th-TH")}</td><td><b>${esc(t.symbol)}</b></td><td><span class="tag ${t.side==="BUY"?"buy":"sell"}">${t.side}</span></td><td>${fmt(t.entry_price,4)}</td><td>${fmt(t.stop_price,4)}</td><td>${fmt(t.target_price,4)}</td><td><span class="tag ${t.status==="OPEN"?"open-tag":Number(t.pnl_r)>0?"win":"loss"}">${t.status==="OPEN"?"OPEN":Number(t.pnl_r)>0?"WIN":Number(t.pnl_r)<0?"LOSS":"BREAKEVEN"}</span></td><td>${t.status==="OPEN"?"—":(Number(t.pnl_r)>0?"+":"")+fmt(t.pnl_r)+"R"}</td><td>${esc(t.created_by_email||"สมาชิก")}</td><td>${t.status==="OPEN"?`<button class="table-btn" data-close="${t.id}">ปิดรายการ</button>`:""}</td></tr>`).join("");
 body.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>openClose(b.dataset.close));
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function preview(){
 const e=Number($("entry").value),sl=Number($("stop").value),side=$("side").value;
 if(!(e>0&&sl>0)||(side==="BUY"?sl>=e:sl<=e)){$("trade-preview").textContent="ตรวจสอบ Entry และ SL: BUY ต้องมี SL ต่ำกว่า Entry และ SELL ต้องมี SL สูงกว่า Entry";return}
 const risk=Math.abs(e-sl),tp=side==="BUY"?e+1.5*risk:e-1.5*risk;
 $("trade-preview").textContent=`ระยะความเสี่ยง ${fmt(risk,4)} · Take Profit 1.5R = ${fmt(tp,4)} · ความเสี่ยงพอร์ต ${$("risk").value||1}%`;
 return {e,sl,tp};
}
["entry","stop","side","risk"].forEach(id=>$(id).addEventListener("input",preview));
$("trade-form").onsubmit=async ev=>{
 ev.preventDefault();$("trade-message").textContent="";
 const p=preview();if(!p)return;
 const date=new Date($("trade-date").value);
 if(Number.isNaN(date.getTime())){$("trade-message").textContent="กรุณาระบุวันเวลา";return}
 if([0,6].includes(date.getDay())){$("trade-message").textContent="กฎข้อ 7: ไม่อนุญาตให้เปิดรายการใหม่ในวันเสาร์–อาทิตย์";return}
 if(!$("linreg").checked){$("trade-message").textContent="กฎข้อ 2: ต้องยืนยัน LinReg ก่อนบันทึก";return}
 const recent=[...trades].filter(t=>t.status==="CLOSED").sort((a,b)=>new Date(b.closed_at)-new Date(a.closed_at));
 let streak=0;for(const t of recent){if(Number(t.pnl_r)<0)streak++;else break}
 if(streak>=3){$("trade-message").textContent="กฎข้อ 6: แพ้ติดต่อกัน 3 ครั้งแล้ว ระบบหยุดเปิดรายการใหม่";return}
 const risk=Number($("risk").value);
 if(!(risk>0&&risk<=1)){$("trade-message").textContent="กฎข้อ 5: ความเสี่ยงต้องไม่เกิน 1% ต่อรายการ";return}
 const payload={symbol:$("symbol").value.trim().toUpperCase(),side:$("side").value,entry_price:p.e,stop_price:p.sl,target_price:p.tp,risk_percent:risk,linreg_confirmed:true,opened_at:date.toISOString(),notes:$("notes").value.trim(),status:"OPEN",created_by:currentUser.id,created_by_email:currentUser.email};
 const {error}=await client.from("trades").insert(payload);
 if(error){$("trade-message").textContent="บันทึกไม่สำเร็จ: "+error.message;return}
 $("trade-form").reset();$("risk").value="1";$("trade-date").value=localDate();$("trade-preview").textContent="บันทึกสำเร็จ";await loadTrades();
};
function openClose(id){closingId=id;$("exit-price").value="";$("close-preview").textContent="";$("modal").classList.remove("hidden")}
$("cancel-close").onclick=()=>$("modal").classList.add("hidden");
$("exit-price").oninput=()=>{
 const t=trades.find(x=>x.id===closingId),exit=Number($("exit-price").value);if(!t||!(exit>0))return;
 const r=Math.abs(Number(t.entry_price)-Number(t.stop_price)),move=t.side==="BUY"?exit-Number(t.entry_price):Number(t.entry_price)-exit;
 $("close-preview").textContent=`ผลจำลอง: ${fmt(move/r)}R · ผลตอบแทนเทียบความเสี่ยง ${fmt(move/r*Number(t.risk_percent))}% ของพอร์ต`;
};
$("confirm-close").onclick=async()=>{
 const t=trades.find(x=>x.id===closingId),exit=Number($("exit-price").value);if(!t||!(exit>0))return;
 const risk=Math.abs(Number(t.entry_price)-Number(t.stop_price)),move=t.side==="BUY"?exit-Number(t.entry_price):Number(t.entry_price)-exit,pnl=move/risk;
 const {error}=await client.from("trades").update({exit_price:exit,pnl_r:pnl,status:"CLOSED",closed_at:new Date().toISOString()}).eq("id",closingId);
 if(error){$("close-preview").textContent="ผิดพลาด: "+error.message;return}
 $("modal").classList.add("hidden");await loadTrades();
};
$("refresh-btn").onclick=loadTrades;
$("export-btn").onclick=()=>{
 const cols=["opened_at","symbol","side","entry_price","stop_price","target_price","exit_price","risk_percent","pnl_r","status","created_by_email","notes"];
 const csv=[cols.join(","),...trades.map(t=>cols.map(k=>'"'+String(t[k]??"").replace(/"/g,'""')+'"').join(","))].join("\n");
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="trading-journal.csv";a.click();URL.revokeObjectURL(a.href);
};
boot();
