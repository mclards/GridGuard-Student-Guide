(function(){
const $=id=>document.getElementById(id),val=id=>$(id).value,setVal=(id,v)=>{$(id).value=v},on=(id,ev,fn)=>$(id).addEventListener(ev,fn),toastEl=$("globalToast");
let cachedCustomers=[],lastTelemetry=[],maxChannels=16,adsChipMask=0,biasOkMask=0,installedCtMask=15,ctMaskDirty=false,showAbsentChips=false,lastCapSig="",confirmResolver=null,svcModeActive=false,lastFwVersion="2.2.0",lastOtaPartition="app0",lastFreeSketch=0;

function showToast(msg,isError){
toastEl.textContent=msg;
toastEl.className=isError?"alert alert-err":"alert alert-ok";
clearTimeout(showToast._t);
showToast._t=setTimeout(()=>{toastEl.className="alert hidden"},4500);
}

async function api(url,opts){
const o=Object.assign({cache:"no-store"},opts);
o.headers=Object.assign({},o.headers||{}, {"X-Requested-With":"GridGuard"});
const res=await fetch(url,o);
if(res.status===401){window.location.replace("./login.html");throw new Error("Unauthorized")}
const txt=await res.text();let data={};
try{data=txt?JSON.parse(txt):{}}catch(_){}
if(!res.ok){
if(res.status===429&&data.sessionRevoked){
showToast(data.error||"Too many failed attempts. Signing out...",true);
setTimeout(()=>window.location.replace("./login.html"),700);
}
throw new Error(data.error||("Request failed ("+res.status+")"));
}
return data;
}

function postJson(url,body,method){
return api(url,{method:method||"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}

function normPhone(raw){const t=raw.trim();return /^09\d{9}$/.test(t)?t.replace(/^0/,"+63"):t}
function popcount(m){let c=0;for(let i=0;i<maxChannels;i++)if(m&(1<<i))c++;return c}
const EVENT_MAP={OK:"NORMAL",CLEARED:"RESOLVED",THEFT:"THEFT ALERT",OFFLINE_TAMPER:"TAMPER ALERT",OFFLINE:"OFFLINE",DISABLED:"PAUSED",LOGIN_OK:"SIGNED IN",AUTH_FAIL:"FAILED LOGIN",AUTH_LOCKOUT:"LOGIN LOCKED",SECURITY_CHANGE:"SECURITY UPDATED",HOTLINE_CHANGE:"NUMBER CHANGED",LOG_CLEARED:"LOGS CLEARED",AP_WAKE_SMS:"WI-FI ON (TEXT)",AP_WAKE_BTN:"WI-FI ON (BTN)",AP_SLEEP:"WI-FI OFF",FACTORY_RESET:"FACTORY RESET",RESET_BLOCKED:"RESET BLOCKED",BOX_TAMPER:"BOX OPENED",SERVICE_START:"SERVICE START",SERVICE_END:"SERVICE END",OTA_UPDATE:"FW UPDATED",SLAVE_OTA_WAKE:"SLAVE OTA",METER_DISABLED:"METER PAUSED",METER_DELETED:"METER REMOVED",TEST_SMS:"TEST TEXT"};
function stateTag(st){
const lbl=esc(EVENT_MAP[st]||String(st||"").replace(/_/g," "));
if(["OK","CLEARED","LOGIN_OK","AP_WAKE_SMS","AP_WAKE_BTN","SERVICE_END","OTA_UPDATE"].indexOf(st)>=0)return'<span class="tag tag-ok">'+lbl+"</span>";
if(["THEFT","OFFLINE_TAMPER","AUTH_LOCKOUT","BOX_TAMPER","RESET_BLOCKED"].indexOf(st)>=0)return'<span class="tag tag-err">'+lbl+"</span>";
if(["OFFLINE","AUTH_FAIL","HOTLINE_CHANGE","LOG_CLEARED","FACTORY_RESET","METER_DISABLED","METER_DELETED","AP_SLEEP","SERVICE_START","SLAVE_OTA_WAKE"].indexOf(st)>=0)return'<span class="tag tag-warn">'+lbl+"</span>";
return'<span class="tag tag-muted">'+lbl+"</span>";
}
function rowCls(st){
if(["THEFT","OFFLINE_TAMPER","AUTH_LOCKOUT","BOX_TAMPER","RESET_BLOCKED"].indexOf(st)>=0)return' class="row-alert"';
if(["OFFLINE","AUTH_FAIL","HOTLINE_CHANGE","LOG_CLEARED","FACTORY_RESET","METER_DISABLED","METER_DELETED","SERVICE_START","SLAVE_OTA_WAKE"].indexOf(st)>=0)return' class="row-warn"';
return"";
}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
function custMetaHtml(c,showAddr){
const parts=[];
if(c.accountNumber)parts.push("Acct #"+esc(c.accountNumber));
if(c.consumerType)parts.push(esc(c.consumerType));
let out=parts.length?'<div class="cust-sub">'+parts.join(" &middot; ")+"</div>":"";
if(showAddr&&c.address)out+='<div class="cust-addr">'+esc(c.address)+"</div>";
return out;
}

function chipLabel(ch){
const chip=Math.floor(ch/4),chipOk=(adsChipMask&(1<<chip))!==0,ctOn=(installedCtMask&(1<<ch))!==0;
return"Line "+(ch+1)+" ("+(!chipOk?"No Board":(ctOn?"Ready":"Off"))+")";
}

function syncChannelSelect(){
const sig=maxChannels+":"+adsChipMask+":"+installedCtMask;
if(sig===lastCapSig)return;
lastCapSig=sig;
const sel=$("custChannel"),prev=sel.value||"0";
let html="";for(let ch=0;ch<maxChannels;ch++)html+='<option value="'+ch+'">'+chipLabel(ch)+"</option>";
sel.innerHTML=html;if(Number(prev)<maxChannels)sel.value=prev;
}

function renderAdcMatrix(){
const el=$("adcMatrix"),tog=$("btnToggleAbsent");if(!el)return;
const chips=Math.ceil(maxChannels/4),vis=[],absNames=[];
for(let c=0;c<chips;c++){
const chipOk=(adsChipMask&(1<<c))!==0,hasCt=(installedCtMask&(0xF<<(c*4)))!==0;
if(chipOk||hasCt||showAbsentChips)vis.push(c);else absNames.push("Board "+(c+1));
}
if(vis.length===0)vis.push(0);
let html="";
vis.forEach(c=>{
const chipOk=(adsChipMask&(1<<c))!==0,sCh=c*4+1,eCh=Math.min(maxChannels,(c+1)*4);
html+='<div class="adc-card'+(chipOk?"":" miss")+'"><div class="adc-head"><span>Board '+(c+1)+" (Lines "+sCh+"-"+eCh+")</span>"+(chipOk?'<span class="tag tag-ok">CONNECTED</span>':'<span class="tag tag-muted">NOT INSTALLED</span>')+'</div><div class="ct-grid">';
for(let loc=0;loc<4;loc++){
const ch=c*4+loc;if(ch>=maxChannels)continue;
const onBit=(installedCtMask&(1<<ch))!==0,bOk=(biasOkMask&(1<<ch))!==0,dotCls=chipOk?(bOk?"ok":"nobias"):"",tip=!chipOk?"No current sensor board connected":(bOk?"Current sensor connected and ready":"No current sensor signal detected");
html+='<button type="button" class="ct-chip'+(onBit?" on":"")+(chipOk?"":" nohw")+'" data-ct="'+ch+'" title="'+tip+'"><span>Line '+(ch+1)+'</span><span class="ct-dot '+dotCls+'"></span></button>';
}
html+="</div></div>";
});
el.innerHTML=html;
if(tog){
const totalAbs=chips-vis.length+(showAbsentChips?vis.filter(c=>!(adsChipMask&(1<<c))&&!(installedCtMask&(0xF<<(c*4)))).length:0);
if(totalAbs>0){tog.classList.remove("hidden");tog.textContent=showAbsentChips?"Hide empty board slots":("Show "+absNames.length+" unused board slot(s): "+absNames.join(", "))}
else tog.classList.add("hidden");
}
}

on("adcMatrix","click",async e=>{
const btn=e.target.closest(".ct-chip");if(!btn)return;
const ch=Number(btn.getAttribute("data-ct")),isOn=(installedCtMask&(1<<ch))!==0;
if(!await askConfirm("Turn Line "+(ch+1)+(isOn?" Off?":" On?"),"Are you sure you want to turn monitoring "+(isOn?"off":"on")+" for Line "+(ch+1)+"?",isOn))return;
installedCtMask^=(1<<ch);ctMaskDirty=true;renderAdcMatrix();syncChannelSelect();
});
on("btnToggleAbsent","click",()=>{showAbsentChips=!showAbsentChips;renderAdcMatrix()});

document.querySelectorAll(".nav-item").forEach(btn=>{
btn.addEventListener("click",()=>{
document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));
document.querySelectorAll(".tab-panel").forEach(x=>x.classList.remove("active"));
btn.classList.add("active");$("tab-"+btn.dataset.tab).classList.add("active");
$("pageTitle").textContent=btn.dataset.title||"Overview";
const mc=document.querySelector(".main-content");if(mc)mc.scrollTop=0;
if(btn.dataset.tab==="customers")loadCustomers();
if(btn.dataset.tab==="settings")loadSettings();
if(btn.dataset.tab==="logs")loadLogs();
if(btn.dataset.tab==="security")loadSecurity();
});
});

document.querySelectorAll(".preset-btn").forEach(btn=>{btn.addEventListener("click",()=>{setVal("custCal",btn.getAttribute("data-cal"))})});
document.querySelectorAll(".js-logout").forEach(b=>b.addEventListener("click",async()=>{await fetch("/api/logout",{method:"POST",cache:"no-store",headers:{"X-Requested-With":"GridGuard"}}).catch(()=>{});window.location.replace("./login.html")}));

async function refreshStatus(){
try{
const s=await api("/api/status");
maxChannels=Number(s.maxChannels||16);adsChipMask=Number(s.adsChipMask||0);biasOkMask=Number(s.biasOkMask||0);
if(!ctMaskDirty&&s.installedCtMask!==undefined)installedCtMask=Number(s.installedCtMask);
syncChannelSelect();renderAdcMatrix();
$("hdrPoleId").textContent=s.poleId||"POLE-01";
if(s.fwVersion)lastFwVersion=String(s.fwVersion);
if(s.otaPartition)lastOtaPartition=String(s.otaPartition);
if(s.freeSketchSpace)lastFreeSketch=Number(s.freeSketchSpace||0);
if($("hdrFwVer"))$("hdrFwVer").textContent="v"+lastFwVersion;
if($("otaVerPill"))$("otaVerPill").textContent="v"+lastFwVersion+" | "+lastOtaPartition;
$("hdrTimestamp").textContent=(s.timestamp||"--")+(s.rtcReady?" (Clock Synced)":" (Clock Not Set)");
if($("custCapHint"))$("custCapHint").textContent=(s.customers||[]).length+" / "+maxChannels+" slots";
const pAlarm=$("pillAlarm");
if(s.tamperActive){pAlarm.textContent="BOX OPENED";pAlarm.className="tag tag-err"}
else if(s.alarmActive){pAlarm.textContent="ALERT ACTIVE";pAlarm.className="tag tag-err"}
else if(s.serviceModeActive){pAlarm.textContent="SERVICE MODE";pAlarm.className="tag tag-warn"}
else{pAlarm.textContent="ALL NORMAL";pAlarm.className="tag tag-ok"}
renderServiceUi(s);
if($("tab-security")&&$("tab-security").classList.contains("active"))renderSecStatusFromPoll(s);
const pGsm=$("pillGsm"),lGsm=$("lblGsm");
const op=String(s.gsmOperator||"").trim().toUpperCase();
if(lGsm)lGsm.textContent=(s.gsmReady&&op)?op:"CELLULAR";
if(pGsm){
const bars=pGsm.querySelectorAll("i"),txtEl=pGsm.querySelector(".sig-txt");
if(s.gsmReady){
const rssi=Number(s.gsmRssi||0),lvl=(rssi>=20&&rssi<=31)?4:(rssi>=15&&rssi<20)?3:(rssi>=10&&rssi<15)?2:(rssi>=1&&rssi<10)?1:0;
bars.forEach((b,idx)=>b.classList.toggle("on",idx<lvl));
if(txtEl){txtEl.textContent="";txtEl.classList.add("hidden")}
pGsm.className="sig-pill "+(lvl>=2?"sig-ok":"sig-warn");
pGsm.title=(op||"CELLULAR")+" signal ready ("+lvl+"/4 bars)";
}else{
const err=String(s.gsmError||"");let txt="Starting...";
if(err.indexOf("SIM")>=0)txt="No SIM";else if(err.indexOf("network")>=0)txt="Searching...";else if(err.indexOf("No AT")>=0)txt="Offline";
bars.forEach(b=>b.classList.remove("on"));
if(txtEl){txtEl.textContent=txt;txtEl.classList.remove("hidden")}
pGsm.className="sig-pill sig-warn";
pGsm.title=err||"Starting cellular connection";
}
}
const list=s.customers||[];lastTelemetry=list;updateCalView();let en=0,onCnt=0,al=0;
list.forEach(c=>{if(c.enabled)en++;if(c.meterOnline)onCnt++;if(c.state==="THEFT"||c.state==="OFFLINE_TAMPER")al++});
$("statOnline").textContent=onCnt+" / "+en;
const simEl=$("statSimNum"),simNum=String(s.gsmSimNumber||"").trim();
if(simEl){simEl.textContent=simNum||"Not Set";simEl.className="kpi-value kpi-value-num"+(simNum?"":" is-muted")}
const alEl=$("statAlerts");alEl.textContent=String(al);alEl.className=al>0?"kpi-value has-alert":"kpi-value";
const rfEl=$("statRfCh"),rfType=s.rfType||"HC-12";
rfEl.textContent="Ch "+(s.hc12Channel||"--")+(rfType==="LoRa SX1278"?" (LoRa)":"");
rfEl.title=rfType==="LoRa SX1278"?("LoRa SX1278 | Last RSSI: "+(s.rfRssi||0)+" dBm"):("HC-12 | "+(s.rfBaud||19200)+" bps");
const sqEl=$("statSmsQ"),sq=Number(s.gsmPending||0);
if(sqEl){sqEl.textContent=String(sq);sqEl.className=sq>0?"kpi-value is-warn":"kpi-value"}
const tbody=$("telemetryBody");
if(list.length===0){tbody.innerHTML='<tr class="empty-row"><td colspan="9" class="muted center">No customer meters added yet.</td></tr>';return}
tbody.innerHTML=list.map(c=>{
const ago=c.lastSeenAgoSec>=0?(c.lastSeenAgoSec+"s ago"):"Never";
const poleTxt=!c.enabled?"0.00":(c.poleAdcValid?Number(c.poleAmps).toFixed(2):'<span class="muted" title="Current sensor board missing or line turned off">N/A</span>');
return"<tr"+rowCls(c.state)+"><td>Line "+(Number(c.ctChannel)+1)+"</td><td><code>"+esc(c.meterNumber)+"</code></td><td>"+esc(c.customerName)+custMetaHtml(c,true)+"</td>"+
'<td class="num" data-label="Pole (A)">'+poleTxt+'</td><td class="num" data-label="House (A)">'+Number(c.meterAmps).toFixed(2)+"</td>"+
'<td class="num" data-label="Missing (A)">'+Number(c.diffAmps).toFixed(2)+'</td><td class="num" data-label="Limit (A)">'+Number(c.thresholdA).toFixed(2)+"</td>"+
"<td>"+stateTag(c.state)+'</td><td class="muted mono">'+ago+"</td></tr>";
}).join("");
}catch(_){}
}

async function loadCustomers(){
try{
cachedCustomers=await api("/api/customers");
syncCalSelect();
const tbody=$("customersBody");
if(cachedCustomers.length===0){tbody.innerHTML='<tr class="empty-row"><td colspan="6" class="muted center">No customers added yet.</td></tr>';return}
tbody.innerHTML=cachedCustomers.map(c=>
'<tr><td data-label="Line">Line '+(Number(c.ctChannel)+1)+"</td><td><code>"+esc(c.meterNumber)+"</code></td>"+
"<td>"+esc(c.customerName)+(c.enabled?"":' <span class="tag tag-muted">PAUSED</span>')+custMetaHtml(c,true)+"</td>"+
'<td class="num" data-label="Sensor (A)">'+Number(c.ampsPerVolt).toFixed(1)+'</td><td class="num" data-label="Limit (A)">'+Number(c.thresholdA).toFixed(2)+"</td>"+
'<td class="act-col"><button class="btn btn-secondary btn-sm" type="button" data-cal-meter="'+esc(c.meterNumber)+'">Cal</button> <button class="btn btn-secondary btn-sm" type="button" data-edit="'+esc(c.meterNumber)+'">Edit</button> <button class="btn btn-danger btn-sm" type="button" data-del="'+esc(c.meterNumber)+'">Delete</button></td></tr>'
).join("");
}catch(err){showToast(err.message,true)}
}

function openModal(id){
const m=$(id);if(!m)return;
m.classList.remove("hidden");
const tp=$("eatTip");if(tp)tp.classList.remove("show");
}
function closeModal(id){
const m=$(id);if(m)m.classList.add("hidden");
if(id==="confirmModal"&&confirmResolver){const r=confirmResolver;confirmResolver=null;r(false)}
const tp=$("eatTip");if(tp)tp.classList.remove("show");
}
function askConfirm(title,msg,danger,yesLabel){
if(confirmResolver){const r=confirmResolver;confirmResolver=null;r(false)}
$("confirmTitle").textContent=title;
$("confirmMsg").textContent=msg;
const yes=$("btnConfirmYes");
yes.textContent=yesLabel||"Yes";
yes.className="btn "+(danger?"btn-danger":"btn-primary")+" btn-sm";
openModal("confirmModal");
setTimeout(()=>yes.focus(),40);
return new Promise(r=>{confirmResolver=r});
}
on("btnConfirmYes","click",()=>{
const r=confirmResolver;confirmResolver=null;
closeModal("confirmModal");
if(r)r(true);
});
document.querySelectorAll("[data-close-modal]").forEach(btn=>{
btn.addEventListener("click",()=>closeModal(btn.getAttribute("data-close-modal")));
});
document.querySelectorAll(".modal-backdrop").forEach(bd=>{
bd.addEventListener("click",e=>{if(e.target===bd)closeModal(bd.id)});
const pb=bd.querySelector(".panel-body");if(pb)pb.addEventListener("scroll",()=>{const tp=$("eatTip");if(tp)tp.classList.remove("show")},{passive:true});
});
document.addEventListener("keydown",e=>{
if(e.key==="Escape"){
const cm=$("confirmModal");
if(cm&&!cm.classList.contains("hidden")){closeModal("confirmModal");return}
document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach(m=>closeModal(m.id));
}
});

on("btnAddCust","click",()=>{
$("customerForm").reset();$("custEnabled").checked=true;
setVal("custAccount","");setVal("custAddress","");setVal("custType","");
$("custFormTitle").textContent="Add Customer";
openModal("custModal");
setTimeout(()=>$("custAccount").focus(),40);
});

on("customersBody","click",async e=>{
const calId=e.target.getAttribute("data-cal-meter"),editId=e.target.getAttribute("data-edit"),delId=e.target.getAttribute("data-del");
if(calId){
syncCalSelect();setVal("calMeter",calId);setCalStatus("","");updateCalView();
openModal("calModal");
setTimeout(()=>$("calKnownAmps").focus(),40);
}else if(editId){
const c=cachedCustomers.find(x=>x.meterNumber===editId);if(!c)return;
setVal("custChannel",String(c.ctChannel));setVal("custMeter",c.meterNumber);setVal("custName",c.customerName);
setVal("custAccount",c.accountNumber||"");setVal("custAddress",c.address||"");
const ctSel=$("custType"),ctVal=c.consumerType||"";
if(ctVal&&!Array.from(ctSel.options).some(o=>o.value===ctVal)){const opt=document.createElement("option");opt.value=ctVal;opt.textContent=ctVal;ctSel.appendChild(opt)}
setVal("custType",ctVal);
setVal("custCal",c.ampsPerVolt);setVal("custThresh",c.thresholdA);$("custEnabled").checked=Boolean(c.enabled);
$("custFormTitle").textContent="Edit: "+c.meterNumber;
openModal("custModal");
}else if(delId){
if(!await askConfirm("Remove Customer?","Are you sure you want to remove "+delId+"?",true))return;
try{await api("/api/customers?meter="+encodeURIComponent(delId),{method:"DELETE"});showToast("Removed "+delId,false);loadCustomers();refreshStatus()}
catch(err){showToast(err.message,true)}
}
});

function syncCalSelect(){
const sel=$("calMeter");if(!sel)return;
const list=cachedCustomers.length?cachedCustomers:lastTelemetry;
const prev=sel.value;
if(!list.length){sel.innerHTML='<option value="">No customers yet</option>';updateCalView();return}
sel.innerHTML=list.map(c=>'<option value="'+esc(c.meterNumber)+'">Line '+(Number(c.ctChannel)+1)+" - "+esc(c.meterNumber)+" ("+esc(c.customerName)+")</option>").join("");
if(prev&&list.some(c=>c.meterNumber===prev))sel.value=prev;
updateCalView();
}
function setModalMsg(id,msg,cls){
const box=$(id);if(!box)return;
if(!msg){box.className="cal-status hidden";box.textContent="";return}
box.className="cal-status"+(cls?" "+cls:"");box.textContent=msg;
}
function setCalStatus(msg,cls){setModalMsg("calStatus",msg,cls)}
function updateCalView(){
const sel=$("calMeter");if(!sel)return;
const list=lastTelemetry.length?lastTelemetry:cachedCustomers;
if(sel.options.length===0&&list.length){syncCalSelect();return}
const meter=sel.value,t=lastTelemetry.find(x=>x.meterNumber===meter),c=cachedCustomers.find(x=>x.meterNumber===meter)||t;
const mt=$("calModalTitle");if(mt)mt.textContent=c?("Calibrate: "+c.meterNumber):"Calibrate Current Sensors";
if(!c){$("calLivePole").textContent="--";$("calLiveMeter").textContent="--";$("calLiveDiff").textContent="--";$("calLiveScale").textContent="--";$("calLiveOnline").textContent="--";$("calLiveVrms").textContent="--";return}
$("calLivePole").textContent=t&&t.poleAdcValid?(Number(t.poleAmps).toFixed(2)+" A"):"N/A";
$("calLiveScale").textContent=Number(c.ampsPerVolt||30).toFixed(1)+" A/V";
$("calLiveMeter").textContent=t?(Number(t.meterAmps).toFixed(2)+" A"):"--";
$("calLiveOnline").textContent=t?(t.meterOnline?"House Online":"House Offline"):"--";
$("calLiveDiff").textContent=t?(Number(t.diffAmps).toFixed(2)+" A"):"--";
$("calLiveVrms").textContent=t&&t.poleVrms!==undefined?(Number(t.poleVrms).toFixed(4)+" V"):"--";
}
on("calMeter","change",()=>{setCalStatus("","");updateCalView()});
on("btnCalUsePole","click",()=>{
const t=lastTelemetry.find(x=>x.meterNumber===val("calMeter"));
if(!t||!t.poleAdcValid||Number(t.poleAmps)<0.1){showToast("Pole reading is too low or unavailable. Apply a load first.",true);return}
setVal("calKnownAmps",Number(t.poleAmps).toFixed(2));
});
document.querySelectorAll(".cal-preset-btn").forEach(btn=>{btn.addEventListener("click",()=>{setVal("calExactScale",btn.getAttribute("data-cal"))})});

async function pollCalStatus(jobId){
const deadline=Date.now()+6500;
while(Date.now()<deadline){
await new Promise(r=>setTimeout(r,260));
const st=await api("/api/calibrate/status?id="+encodeURIComponent(jobId));
if(st.state==="pending")continue;
if(st.state==="ok")return st;
throw new Error(st.error||"Customer meter calibration failed.");
}
throw new Error("Timed out waiting for customer meter RF reply.");
}
async function calibrateSide(target,mode,value){
const meter=val("calMeter");if(!meter)throw new Error("Select a customer meter first.");
const res=await postJson("/api/calibrate",{target:target,mode:mode,meterNumber:meter,value:value});
if(target==="meter"&&res.pending)return await pollCalStatus(res.jobId);
return res;
}
function calBtnsBusy(busy){["btnCalPole","btnCalMeter","btnCalBoth","btnSetPoleCal","btnSetMeterCal"].forEach(id=>{if($(id))$(id).disabled=busy})}
async function handleCalAction(fn){
calBtnsBusy(true);
try{await fn()}catch(err){setCalStatus(err.message,"err");showToast(err.message,true)}finally{calBtnsBusy(false)}
}
async function confirmCalLoad(title,label,fn){
const m=val("calMeter"),a=Number(val("calKnownAmps"));
if(!m){const err="Select a customer meter first.";setCalStatus(err,"err");showToast(err,true);return}
if(!isFinite(a)||a<0.1){const err="Enter the clamp meter reading (at least 0.1 A).";setCalStatus(err,"err");showToast(err,true);return}
if(!await askConfirm(title,"Calibrate "+label+" for "+m+" using "+a.toFixed(2)+" A?"))return;
await handleCalAction(()=>fn(a));
}
async function confirmCalScale(title,label,fn){
const m=val("calMeter"),c=Number(val("calExactScale"));
if(!m){const err="Select a customer meter first.";setCalStatus(err,"err");showToast(err,true);return}
if(!isFinite(c)||c<1||c>1000){const err="Scale must be between 1 and 1000 A/V.";setCalStatus(err,"err");showToast(err,true);return}
if(!await askConfirm(title,"Set "+label+" scale for "+m+" to "+c.toFixed(1)+" A/V?"))return;
await handleCalAction(()=>fn(c));
}
on("btnCalPole","click",()=>confirmCalLoad("Calibrate Pole?","pole current sensor",async a=>{
setCalStatus("Calibrating pole current sensor...","");
const r=await calibrateSide("pole","load",a);
setCalStatus("Pole saved: "+Number(r.newCal).toFixed(2)+" A/V (measured "+Number(r.vrms).toFixed(4)+" V).","ok");
showToast("Pole current sensor calibrated.",false);loadCustomers();refreshStatus();
}));
on("btnCalMeter","click",()=>confirmCalLoad("Calibrate House (RF)?","house current sensor over RF",async a=>{
setCalStatus("Sending RF calibration to "+val("calMeter")+"...","");
const r=await calibrateSide("meter","load",a);
setCalStatus("House ("+r.meterNumber+") saved: "+Number(r.newCal).toFixed(2)+" A/V (measured "+Number(r.vrms).toFixed(4)+" V).","ok");
showToast("House current sensor calibrated over RF.",false);refreshStatus();
}));
on("btnCalBoth","click",()=>confirmCalLoad("Calibrate Both Sensors?","both pole and house current sensors",async a=>{
setCalStatus("Step 1/2: Calibrating pole current sensor...","");
const pr=await calibrateSide("pole","load",a);
setCalStatus("Step 2/2: Sending RF calibration to "+val("calMeter")+"...","");
const mr=await calibrateSide("meter","load",a);
setCalStatus("Both calibrated! Pole: "+Number(pr.newCal).toFixed(2)+" A/V | House: "+Number(mr.newCal).toFixed(2)+" A/V.","ok");
showToast("Pole and house sensors calibrated together.",false);loadCustomers();refreshStatus();
}));
on("btnSetPoleCal","click",()=>confirmCalScale("Set Pole Scale?","pole current sensor",async c=>{
const r=await calibrateSide("pole","set",c);
setCalStatus("Pole scale set to "+Number(r.newCal).toFixed(1)+" A/V.","ok");
showToast("Pole scale updated.",false);loadCustomers();refreshStatus();
}));
on("btnSetMeterCal","click",()=>confirmCalScale("Send Scale to House (RF)?","house current sensor",async c=>{
setCalStatus("Sending "+c.toFixed(1)+" A/V to "+val("calMeter")+" over RF...","");
const r=await calibrateSide("meter","set",c);
setCalStatus("House ("+r.meterNumber+") scale set to "+Number(r.newCal).toFixed(1)+" A/V.","ok");
showToast("House scale sent over RF.",false);refreshStatus();
}));

on("customerForm","submit",async e=>{
e.preventDefault();
const meter=val("custMeter").trim(),isEdit=$("custFormTitle").textContent.indexOf("Edit:")===0;
if(!await askConfirm(isEdit?"Save Customer Changes?":"Add Customer?",isEdit?("Are you sure you want to save changes for "+meter+"?"):("Are you sure you want to add customer "+meter+"?")))return;
try{
await postJson("/api/customers",{ctChannel:Number(val("custChannel")),accountNumber:val("custAccount").trim(),meterNumber:meter,customerName:val("custName").trim(),address:val("custAddress").trim(),consumerType:val("custType").trim(),ampsPerVolt:Number(val("custCal")),thresholdA:Number(val("custThresh")),enabled:$("custEnabled").checked});
closeModal("custModal");showToast("Customer saved.",false);loadCustomers();refreshStatus();
}catch(err){showToast(err.message,true)}
});

async function loadSettings(){
try{
const s=await api("/api/settings");
setVal("setPoleId",s.poleId||"");setVal("setSimNum",s.poleSimNumber||"");setVal("setHotline",s.duHotline||"");setVal("setChannel",s.hc12Channel||1);
setVal("setThresh",s.defaultThresholdA||0.5);setVal("setDur",s.durationCycles||3);setVal("setCooldown",s.smsCooldownSec||300);
setVal("setMinLoad",s.minTamperLoadA||0.3);setVal("setNoise",s.noiseFloorA||0.08);
setVal("setPollInt",s.pollIntervalMs||2000);setVal("setPollTo",s.pollTimeoutMs||450);
setVal("setPollRet",s.pollMaxRetries!==undefined?s.pollMaxRetries:2);
setVal("setDefCal",s.defaultAmpsPerVolt||30);
setVal("setRfKey","");
if($("setRfKey"))$("setRfKey").placeholder=s.rfKeyCustom?"Custom RF key active (blank to keep)":"Factory RF key active (blank to keep)";
if(s.installedCtMask!==undefined)installedCtMask=Number(s.installedCtMask);
ctMaskDirty=false;renderAdcMatrix();syncChannelSelect();
}catch(err){showToast(err.message,true)}
}

on("settingsForm","submit",async e=>{
e.preventDefault();
const simNum=val("setSimNum").trim()?normPhone(val("setSimNum")):"";
if(simNum&&!/^\+?\d{7,15}$/.test(simNum)){showToast("Enter a valid cellular number or leave blank to auto-read from SIM.",true);return}
setVal("setSimNum",simNum);
const hotline=normPhone(val("setHotline"));
if(!/^\+?\d{10,15}$/.test(hotline)){showToast("Enter a valid mobile number (e.g. +639171234567 or 09171234567)",true);return}
setVal("setHotline",hotline);
if(!await askConfirm("Save Settings?","Are you sure you want to save these settings changes?"))return;
const payload={
poleId:val("setPoleId").trim(),poleSimNumber:simNum,duHotline:hotline,hc12Channel:Number(val("setChannel")),
defaultThresholdA:Number(val("setThresh")),noiseFloorA:Number(val("setNoise")),
installedCtMask:installedCtMask,gridFreqHz:60,defaultAmpsPerVolt:Number(val("setDefCal"))
};
try{
await postJson("/api/settings",payload);ctMaskDirty=false;
showToast("Settings saved.",false);refreshStatus();
}catch(err){showToast(err.message,true)}
});

on("btnOpenAdvSet","click",()=>{
setModalMsg("advSetStatus","","");
setVal("setRfKey","");
openModal("advSettingsModal");
setTimeout(()=>$("setCooldown").focus(),40);
});
on("advSettingsForm","submit",async e=>{
e.preventDefault();
setModalMsg("advSetStatus","","");
const rfKey=val("setRfKey").trim();
if(rfKey&&(!/^[\x21-\x7E]{8,32}$/.test(rfKey)||rfKey.indexOf(",")>=0||rfKey.indexOf("*")>=0)){
setModalMsg("advSetStatus","RF shared key must be 8 to 32 printable ASCII characters (no spaces, commas, or *).","err");
return;
}
if(!await askConfirm("Save Advanced Tuning?","Are you sure you want to save these RF and alert tuning changes?"))return;
const payload={
smsCooldownSec:Number(val("setCooldown")),durationCycles:Number(val("setDur")),
minTamperLoadA:Number(val("setMinLoad")),pollIntervalMs:Number(val("setPollInt")),
pollTimeoutMs:Number(val("setPollTo")),pollMaxRetries:Number(val("setPollRet"))
};
if(rfKey)payload.rfHmacKey=rfKey;
try{
await postJson("/api/settings",payload);
setVal("setRfKey","");
if(rfKey&&$("setRfKey"))$("setRfKey").placeholder="Custom RF key active (blank to keep)";
closeModal("advSettingsModal");showToast("Advanced tuning saved.",false);refreshStatus();
}catch(err){setModalMsg("advSetStatus",err.message,"err")}
});

function fmtMmSs(sec){const s=Math.max(0,Number(sec||0)),m=Math.floor(s/60),r=s%60;return m+"m "+String(r).padStart(2,"0")+"s"}
function updateSmsHint(){const pin=val("secWakePin").trim()||"123456";$("secSmsHint").innerHTML="Text <code>AP ON "+esc(pin)+"</code>, <code>AP OFF "+esc(pin)+"</code>, <code>SERVICE ON "+esc(pin)+"</code>, or <code>SERVICE OFF "+esc(pin)+"</code> from the alert number"}
function renderServiceUi(s){
svcModeActive=Boolean(s.serviceModeActive);
const rem=Number(s.serviceModeRemainingSec||0),covOpen=Boolean(s.enclosureCoverOpen),tamperOn=Boolean(s.tamperActive),armed=Boolean(s.enclosureTamperEnabled);
const ban=$("serviceBanner"),bTitle=$("svcBannerTitle"),bDesc=$("svcBannerDesc"),bBtn=$("btnSvcBannerAct");
if(ban&&bTitle&&bDesc&&bBtn){
if(svcModeActive){
ban.className="svc-banner";
bTitle.textContent="SERVICE MODE: "+fmtMmSs(rem)+" LEFT";
bDesc.textContent=covOpen?"Master cover is OPEN (buzzer & tamper SMS paused). Auto-rearms 10s after cover closes.":"Master cover tamper paused. Auto-rearms 10s after cover closes again or when timer ends.";
bBtn.textContent="End Service Mode";bBtn.className="btn btn-sm btn-secondary";
}else if(tamperOn){
ban.className="svc-banner is-tamper";
bTitle.textContent="MASTER COVER OPENED";
bDesc.textContent="Tamper buzzer & 4G security alert active. Doing authorized maintenance?";
bBtn.textContent="Start Service Mode (30m)";bBtn.className="btn btn-sm btn-primary";
}else{
ban.className="svc-banner hidden";
}
}
const badge=$("secSvcBadge"),sub=$("secSvcSub"),tog=$("btnToggleSvcMode"),dur=$("secSvcDur");
if(badge&&sub&&tog&&dur){
if(svcModeActive){
badge.textContent="ACTIVE - "+fmtMmSs(rem);badge.className="tag tag-warn";
sub.textContent=(covOpen?"Cover OPEN (alarm paused). ":"Cover closed - ready to open. ")+"Auto-rearms 10s after cover closes again or when the timer ends.";
tog.textContent="End Service Mode";tog.className="btn btn-danger btn-sm";dur.disabled=true;
}else{
badge.textContent=armed?"ARMED":"STANDBY";badge.className="tag "+(armed?"tag-ok":"tag-muted");
sub.textContent="Pauses Master cover-open buzzer & SMS while working inside the box. Auto-rearms 10s after cover closes or when the timer ends.";
tog.textContent="Start Service Mode";tog.className="btn btn-secondary btn-sm";dur.disabled=false;
}
}
}
function renderSecStatusFromPoll(s){
const wEl=$("secDefaultWarn");
if(!wEl)return;
wEl.classList.toggle("hidden",!s.usingDefaultCreds);
renderServiceUi(s);
}

function syncSecurityVisibility(){
const isWin=val("secApMode")==="window",wakeOn=$("secSmsWake").checked;
const srvAlwaysOn=savedSecState?savedSecState.apAlwaysOn:(val("secApMode")==="always");
$("secApWinWrap").classList.toggle("hidden",!isWin);
$("btnApExtend").classList.toggle("hidden",srvAlwaysOn);
$("secApWin").required=isWin;
$("secWakeWrap").classList.toggle("hidden",!wakeOn);
$("secWakePin").required=wakeOn;
}

const WEAK_PASSWORDS=new Set(["admin1234","gridguard123","password","password123","12345678","123456789","1234567890","qwerty123","admin123","00000000","11111111"]);
function checkStrongPassword(pwd,avoidId,label){
if(pwd.length<8||pwd.length>32||!/^[\x20-\x7E]+$/.test(pwd))return label+" must be 8 to 32 printable ASCII characters.";
if(!pwd.trim())return label+" cannot be only spaces.";
const low=pwd.toLowerCase(),av=String(avoidId||"").trim().toLowerCase();
if(av&&low===av)return label+" cannot match the "+(label.toLowerCase().indexOf("wi-fi")>=0?"network name.":"username.");
if(WEAK_PASSWORDS.has(low))return"Choose a stronger "+label.toLowerCase()+" (avoid common or default passwords).";
return"";
}

let currentAdminUser="admin",savedSecState=null;
function readSecurityFormState(){
return{
apAlwaysOn:val("secApMode")==="always",
apTimeoutMin:Number(val("secApWin")||15),
apSsid:val("secApSsid").trim(),
apHidden:$("secApHidden").checked,
smsSecurityAlerts:$("secSmsAlerts").checked,
factoryResetLocked:$("secResetLock").checked,
enclosureTamperEnabled:$("secBoxSw").checked,
smsWakeEnabled:$("secSmsWake").checked,
smsWakePin:val("secWakePin").trim()||"123456"
};
}
function isSecurityDirty(){
if(!savedSecState)return true;
const cur=readSecurityFormState();
return Object.keys(savedSecState).some(k=>cur[k]!==savedSecState[k]);
}
async function loadSecurity(){
try{
const s=await api("/api/security");
currentAdminUser=s.adminUser||"admin";
if($("apNewUser"))$("apNewUser").placeholder=currentAdminUser;
setVal("secApMode",s.apAlwaysOn?"always":"window");
setVal("secApWin",s.apTimeoutMin||15);
setVal("secApSsid",s.apSsid||"");
$("secApHidden").checked=Boolean(s.apHidden);
$("secSmsAlerts").checked=Boolean(s.smsSecurityAlerts);
$("secResetLock").checked=Boolean(s.factoryResetLocked);
$("secBoxSw").checked=Boolean(s.enclosureTamperEnabled);
$("secSmsWake").checked=Boolean(s.smsWakeEnabled);
setVal("secWakePin",s.smsWakePin||"123456");
setVal("secConfirmText","");
savedSecState=readSecurityFormState();
updateSmsHint();
syncSecurityVisibility();
renderSecStatusFromPoll(s);
}catch(err){showToast(err.message,true)}
}

on("secApMode","change",syncSecurityVisibility);
on("secSmsWake","change",syncSecurityVisibility);
on("secWakePin","input",updateSmsHint);

on("btnOpenWifiPass","click",()=>{
$("wifiPassForm").reset();setModalMsg("wpStatus","","");
openModal("wifiPassModal");setTimeout(()=>$("wpCurAp").focus(),40);
});
on("wifiPassForm","submit",async e=>{
e.preventDefault();
const curAp=val("wpCurAp"),newAp=val("wpNewAp"),cfmAp=val("wpCfmAp");
if(!curAp){setModalMsg("wpStatus","Enter the current Wi-Fi password.","err");$("wpCurAp").focus();return}
const ssidRef=savedSecState?savedSecState.apSsid:val("secApSsid").trim();
const wpErr=checkStrongPassword(newAp,ssidRef,"New Wi-Fi password");
if(wpErr){setModalMsg("wpStatus",wpErr,"err");$("wpNewAp").focus();return}
if(newAp!==cfmAp){setModalMsg("wpStatus","New Wi-Fi password and confirmation do not match.","err");$("wpCfmAp").focus();return}
if(newAp===curAp){setModalMsg("wpStatus","New Wi-Fi password must be different from the current Wi-Fi password.","err");$("wpNewAp").focus();return}
try{
await postJson("/api/security",{currentApPassword:curAp,apPassword:newAp,confirmApPassword:cfmAp});
$("wifiPassForm").reset();closeModal("wifiPassModal");
showToast("Wi-Fi password updated. Local Wi-Fi restarting.",false);
refreshStatus();
}catch(err){setModalMsg("wpStatus",err.message,"err")}
});

on("btnOpenAdminPass","click",()=>{
$("adminPassForm").reset();setModalMsg("apStatus","","");
$("apNewUser").placeholder=currentAdminUser;
openModal("adminPassModal");setTimeout(()=>$("apNewUser").focus(),40);
});
on("adminPassForm","submit",async e=>{
e.preventDefault();
const newUser=val("apNewUser").trim(),curAdm=val("apCurAdm"),newAdm=val("apNewAdm"),cfmAdm=val("apCfmAdm");
if(newUser&&/[\x00-\x1F\x7F]/.test(newUser)){setModalMsg("apStatus","Invalid characters in username.","err");$("apNewUser").focus();return}
if(!curAdm){setModalMsg("apStatus","Enter your current login password.","err");$("apCurAdm").focus();return}
if(!newUser&&!newAdm&&!cfmAdm){setModalMsg("apStatus","Enter a new username or new password.","err");$("apNewUser").focus();return}
if(newUser&&newUser===currentAdminUser&&!newAdm&&!cfmAdm){setModalMsg("apStatus","New username is the same as the current username.","err");$("apNewUser").focus();return}
if(newAdm||cfmAdm){
const admErr=checkStrongPassword(newAdm,newUser||currentAdminUser,"New login password");
if(admErr){setModalMsg("apStatus",admErr,"err");$("apNewAdm").focus();return}
if(newAdm!==cfmAdm){setModalMsg("apStatus","New login password and confirmation do not match.","err");$("apCfmAdm").focus();return}
if(newAdm===curAdm){setModalMsg("apStatus","New login password must be different from the current login password.","err");$("apNewAdm").focus();return}
}
const payload={currentPassword:curAdm};
if(newUser&&newUser!==currentAdminUser)payload.newAdminUser=newUser;
if(newAdm){payload.newAdminPassword=newAdm;payload.confirmAdminPassword=cfmAdm}
try{
await postJson("/api/security",payload);
$("adminPassForm").reset();
const sb=$("adminPassForm").querySelector('button[type="submit"]');if(sb)sb.disabled=true;
setModalMsg("apStatus","Login credentials updated. Signing out...","ok");
await fetch("/api/logout",{method:"POST",cache:"no-store",headers:{"X-Requested-With":"GridGuard"}}).catch(()=>{});
setTimeout(()=>window.location.replace("./login.html"),500);
}catch(err){setModalMsg("apStatus",err.message,"err")}
});

on("securityForm","submit",async e=>{
e.preventDefault();
if(savedSecState&&!isSecurityDirty()){showToast("No security changes to save.",false);return}
const cur=readSecurityFormState();
if(cur.apSsid.length<3||cur.apSsid.length>32||!/^[\x20-\x7E]+$/.test(cur.apSsid)){showToast("Wi-Fi name must be 3 to 32 printable ASCII characters.",true);$("secApSsid").focus();return}
if(!cur.apAlwaysOn&&(!isFinite(cur.apTimeoutMin)||cur.apTimeoutMin<5||cur.apTimeoutMin>120)){showToast("Wi-Fi auto-off timer must be 5 to 120 minutes.",true);$("secApWin").focus();return}
if(cur.smsWakeEnabled&&!/^\d{4,12}$/.test(cur.smsWakePin)){showToast("Remote Wi-Fi PIN must be 4 to 12 digits.",true);$("secWakePin").focus();return}
const confirmText=val("secConfirmText").trim();
if(confirmText!=="CONFIRM"){showToast("Type CONFIRM to save security changes.",true);$("secConfirmText").focus();return}
const payload=Object.assign({confirmText:confirmText},cur);
try{
const res=await postJson("/api/security",payload);
savedSecState=cur;
setVal("secConfirmText","");
syncSecurityVisibility();
showToast(res.apRestartScheduled?"Security settings saved. Local Wi-Fi restarting.":"Security settings saved.",false);
refreshStatus();
}catch(err){showToast(err.message,true)}
});

on("btnApExtend","click",async()=>{
try{await postJson("/api/security/ap",{action:"extend"});showToast("Wi-Fi auto-off timer extended.",false);refreshStatus()}
catch(err){showToast(err.message,true)}
});
on("btnApOff","click",async()=>{
if(!await askConfirm("Turn Off Local Wi-Fi?","Are you sure you want to turn off local Wi-Fi now? You can turn it back on using the pole's service button or by texting AP ON <PIN> from the alert number.",true))return;
try{await postJson("/api/security/ap",{action:"off"});showToast("Turning off local Wi-Fi.",false)}
catch(err){showToast(err.message,true)}
});
async function setServiceMode(start,durMin){
const body=start?{action:"start",durationMin:Number(durMin||30)}:{action:"stop"};
const res=await postJson("/api/security/service-mode",body);
showToast(start?("Service Mode active for "+Number(durMin||30)+" min. Cover tamper paused."):"Service Mode ended. Cover tamper protection re-armed.",false);
renderServiceUi(Object.assign({enclosureTamperEnabled:$("secBoxSw")?$("secBoxSw").checked:false},res));
refreshStatus();
if($("tab-logs")&&$("tab-logs").classList.contains("active"))loadLogs();
}
on("btnToggleSvcMode","click",async()=>{
try{
if(svcModeActive){
await setServiceMode(false);
}else{
const d=Number(val("secSvcDur")||30);
await setServiceMode(true,d);
}
}catch(err){showToast(err.message,true)}
});
on("btnSvcBannerAct","click",async()=>{
try{await setServiceMode(!svcModeActive,30)}
catch(err){showToast(err.message,true)}
});

async function doRescan(syncCts){
try{
const res=await postJson("/api/hardware/rescan",{syncCtMask:syncCts});
adsChipMask=Number(res.adsChipMask||0);biasOkMask=Number(res.biasOkMask||0);
if(syncCts&&res.installedCtMask!==undefined){installedCtMask=Number(res.installedCtMask);ctMaskDirty=false}
renderAdcMatrix();syncChannelSelect();refreshStatus();
showToast(syncCts?("Auto-selected "+res.installedCts+" current sensor line(s) across "+res.adsChips+" connected board(s)."):("Found "+res.adsChips+"/4 current sensor board(s) ("+res.hwChannels+" inputs)."),false);
}catch(err){showToast(err.message,true)}
}

on("btnRescanHw","click",()=>doRescan(false));
on("btnSyncCts","click",()=>doRescan(true));
on("btnSyncRtc","click",async()=>{try{const res=await postJson("/api/rtc/sync",{epoch:Math.floor(Date.now()/1000)});showToast("System clock synced: "+res.timestamp,false);refreshStatus()}catch(err){showToast(err.message,true)}});
on("btnTestSms","click",async()=>{try{await api("/api/gsm/test",{method:"POST"});showToast("Test text queued to the alert mobile number.",false)}catch(err){showToast(err.message,true)}});

function getMasterOtaTarget(){
const r=document.querySelector('input[name="otaTarget"]:checked');
return r?r.value:"firmware";
}
function syncMasterOtaTargetUi(){
const isFs=getMasterOtaTarget()==="littlefs";
if($("mOtaHint"))$("mOtaHint").classList.toggle("hidden",isFs);
if($("mOtaFsWarn"))$("mOtaFsWarn").classList.toggle("hidden",!isFs);
const f=$("mOtaFile")&&$("mOtaFile").files&&$("mOtaFile").files[0];
if($("mOtaFileMeta")){
$("mOtaFileMeta").textContent=f?(f.name+" ("+Math.max(1,Math.round(f.size/1024))+" KB)"):("Expected: .pio/build/receiver/"+(isFs?"littlefs.bin":"firmware.bin"));
}
}
function syncSlaveOtaSelect(){
const sel=$("sOtaMeter");if(!sel)return;
const list=lastTelemetry.length?lastTelemetry:cachedCustomers;
const prev=sel.value;
if(!list.length){sel.innerHTML='<option value="">No customer meters registered</option>';return}
sel.innerHTML=list.map(c=>'<option value="'+esc(c.meterNumber)+'">Line '+(Number(c.ctChannel)+1)+" - "+esc(c.meterNumber)+" ("+esc(c.customerName)+")"+(c.meterOnline===false?" [Offline]":" [Online]")+"</option>").join("");
if(prev&&list.some(c=>c.meterNumber===prev))sel.value=prev;
}
function uploadOtaBinary(url,file,password,onProgress){
if(typeof window.__ggMockOtaUpload==="function"){
return window.__ggMockOtaUpload(url,file,password,onProgress);
}
return new Promise((resolve,reject)=>{
const fd=new FormData();
fd.append("file",file,file.name);
const xhr=new XMLHttpRequest();
xhr.open("POST",url,true);
xhr.setRequestHeader("X-Requested-With","GridGuard");
xhr.setRequestHeader("X-Admin-Password",password);
xhr.upload.onprogress=e=>{if(e.lengthComputable&&onProgress)onProgress(Math.round((e.loaded/e.total)*100))};
xhr.onload=()=>{
let d={};try{d=JSON.parse(xhr.responseText||"{}")}catch(_){}
if(xhr.status===401){window.location.replace("./login.html");reject(new Error("Unauthorized"));return}
if(xhr.status>=200&&xhr.status<300&&d.ok){resolve(d);return}
if(xhr.status===429&&d.sessionRevoked){showToast(d.error||"Too many failed attempts. Signing out...",true);setTimeout(()=>window.location.replace("./login.html"),700)}
reject(new Error(d.error||("Update failed ("+xhr.status+")")));
};
xhr.onerror=()=>reject(new Error("Connection interrupted during upload."));
xhr.send(fd);
});
}
async function waitForMasterReconnect(){
const deadline=Date.now()+28000;
await new Promise(r=>setTimeout(r,2600));
while(Date.now()<deadline){
try{
const r=await fetch("/api/public/info",{cache:"no-store"});
if(r.ok){
setModalMsg("mOtaStatus","Master is back online! Reloading portal...","ok");
setTimeout(()=>window.location.reload(),700);
return;
}
}catch(_){}
await new Promise(r=>setTimeout(r,1200));
}
setModalMsg("mOtaStatus","Reboot complete. Reconnect to Master Wi-Fi and reload this page.","ok");
}
on("btnOpenMasterOta","click",async()=>{
$("masterOtaForm").reset();
setModalMsg("mOtaStatus","","");
if($("mOtaProgWrap"))$("mOtaProgWrap").classList.add("hidden");
if($("mOtaProgBar"))$("mOtaProgBar").style.width="0%";
if($("mOtaProgTxt"))$("mOtaProgTxt").textContent="0%";
if($("btnStartMasterOta"))$("btnStartMasterOta").disabled=false;
syncMasterOtaTargetUi();
if($("mOtaFw"))$("mOtaFw").textContent="v"+lastFwVersion;
if($("mOtaSlot"))$("mOtaSlot").textContent=lastOtaPartition;
if($("mOtaFree"))$("mOtaFree").textContent=lastFreeSketch?(Math.round(lastFreeSketch/1024)+" KB"):"1280 KB";
openModal("masterOtaModal");
try{
const info=await api("/api/ota/info");
if(info.fwVersion){lastFwVersion=info.fwVersion;$("mOtaFw").textContent="v"+info.fwVersion}
if(info.otaPartition){lastOtaPartition=info.otaPartition;$("mOtaSlot").textContent=info.otaPartition}
if(info.freeSketchSpace){lastFreeSketch=Number(info.freeSketchSpace);$("mOtaFree").textContent=Math.round(lastFreeSketch/1024)+" KB"}
}catch(_){}
});
document.querySelectorAll('input[name="otaTarget"]').forEach(r=>r.addEventListener("change",syncMasterOtaTargetUi));
on("mOtaFile","change",syncMasterOtaTargetUi);
on("btnOtaBackupLogs","click",()=>{const b=$("btnExportXlsx");if(b)b.click()});
on("masterOtaForm","submit",async e=>{
e.preventDefault();
setModalMsg("mOtaStatus","","");
const target=getMasterOtaTarget(),file=$("mOtaFile").files[0],pwd=val("mOtaPass");
if(!file){setModalMsg("mOtaStatus","Select a .bin file first.","err");return}
if(!file.name.toLowerCase().endsWith(".bin")){setModalMsg("mOtaStatus","File must end with .bin.","err");return}
if(!pwd){setModalMsg("mOtaStatus","Enter your current login password.","err");$("mOtaPass").focus();return}
const lbl=target==="littlefs"?"Web Portal UI (littlefs.bin)":"Master Firmware (firmware.bin)";
if(!await askConfirm("Install "+lbl+"?","Upload "+file.name+" ("+Math.max(1,Math.round(file.size/1024))+" KB) and reboot Master when complete?",target==="littlefs","Upload & Install"))return;
const btn=$("btnStartMasterOta");btn.disabled=true;
$("mOtaProgWrap").classList.remove("hidden");
$("mOtaProgBar").style.width="0%";$("mOtaProgTxt").textContent="0%";
setModalMsg("mOtaStatus","Uploading "+file.name+"... Keep power ON until reboot completes.","");
try{
const res=await uploadOtaBinary("/api/ota/upload?target="+encodeURIComponent(target),file,pwd,pct=>{
$("mOtaProgBar").style.width=pct+"%";$("mOtaProgTxt").textContent=pct+"%";
});
$("mOtaProgBar").style.width="100%";$("mOtaProgTxt").textContent="100%";
setModalMsg("mOtaStatus","Update verified! Master is rebooting into the new image...","ok");
showToast("Master OTA update installed. Rebooting...",false);
if(!res.sandboxMode)waitForMasterReconnect();
else{btn.disabled=false;refreshStatus()}
}catch(err){
setModalMsg("mOtaStatus",err.message,"err");
showToast(err.message,true);
btn.disabled=false;
}
});
on("btnOpenSlaveOta","click",()=>{
$("slaveOtaForm").reset();
setModalMsg("sOtaStatus","","");
if($("sOtaCreds"))$("sOtaCreds").classList.add("hidden");
if($("btnWakeSlaveOta"))$("btnWakeSlaveOta").disabled=false;
syncSlaveOtaSelect();
openModal("slaveOtaModal");
setTimeout(()=>$("sOtaPass").focus(),40);
});
async function pollSlaveOtaStatus(jobId){
const deadline=Date.now()+7000;
while(Date.now()<deadline){
await new Promise(r=>setTimeout(r,260));
const st=await api("/api/ota/slave-status?id="+encodeURIComponent(jobId));
if(st.state==="pending")continue;
if(st.state==="ok")return st;
throw new Error(st.error||"Slave OTA wake failed.");
}
throw new Error("Timed out waiting for Slave 433 MHz reply.");
}
on("slaveOtaForm","submit",async e=>{
e.preventDefault();
setModalMsg("sOtaStatus","","");
$("sOtaCreds").classList.add("hidden");
const meter=val("sOtaMeter"),winMin=Number(val("sOtaWin")||5),pwd=val("sOtaPass");
if(!meter){setModalMsg("sOtaStatus","Add a customer meter first.","err");return}
if(!pwd){setModalMsg("sOtaStatus","Enter your current login password.","err");$("sOtaPass").focus();return}
const btn=$("btnWakeSlaveOta");btn.disabled=true;
setModalMsg("sOtaStatus","Sending authenticated 433 MHz OTA wake to "+meter+"...","");
try{
const res=await api("/api/ota/slave-wake",{method:"POST",headers:{"Content-Type":"application/json","X-Admin-Password":pwd},body:JSON.stringify({meterNumber:meter,windowMin:winMin})});
const done=res.pending?await pollSlaveOtaStatus(res.jobId):res;
setModalMsg("sOtaStatus","Slave "+meter+" OTA Wi-Fi is now ON for "+(done.windowMin||winMin)+" minutes!","ok");
$("sOtaSsid").textContent=done.apSsid||("GridGuard-OTA-"+meter);
$("sOtaPin").textContent=done.apPass||"";
$("sOtaUrl").textContent=done.otaUrl||"192.168.4.1";
$("sOtaFwTag").textContent="v"+(done.slaveFw||"2.2.0");
$("sOtaFoot").textContent="Upload .pio/build/transmitter/firmware.bin (~3s). "+meter+" automatically turns Wi-Fi back OFF after updating or after "+(done.windowMin||winMin)+" min.";
$("sOtaCreds").classList.remove("hidden");
setVal("sOtaPass","");
showToast("Slave "+meter+" OTA Wi-Fi activated.",false);
}catch(err){
setModalMsg("sOtaStatus",err.message,"err");
showToast(err.message,true);
}finally{
btn.disabled=false;
}
});
document.querySelectorAll(".js-copy-ota").forEach(btn=>{
btn.addEventListener("click",async()=>{
const el=$(btn.getAttribute("data-copy-id"));if(!el)return;
const txt=el.textContent.trim();
try{await navigator.clipboard.writeText(txt)}catch(_){
const ta=document.createElement("textarea");ta.value=txt;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();
}
const orig=btn.textContent;btn.textContent="Copied!";setTimeout(()=>{btn.textContent=orig},1400);
});
});

async function loadLogs(){
try{
const rows=await api("/api/logs"),tbody=$("logsBody");
if(!rows||rows.length===0){tbody.innerHTML='<tr class="empty-row"><td colspan="8" class="muted center">No events recorded yet.</td></tr>';return}
tbody.innerHTML=rows.map(r=>{
const t=r.eventType==="CLEARED"?"OK":r.eventType;
return"<tr"+rowCls(t)+'><td class="mono">'+esc(r.timestamp)+"</td><td>"+stateTag(t)+"</td><td><code>"+esc(r.meterNumber)+"</code></td><td>"+esc(r.customerName)+custMetaHtml(r,true)+"</td>"+
'<td class="num" data-label="Pole (A)">'+Number(r.poleAmps).toFixed(2)+'</td><td class="num" data-label="House (A)">'+Number(r.meterAmps).toFixed(2)+"</td>"+
'<td class="num" data-label="Missing (A)">'+Number(r.diffAmps).toFixed(2)+'</td><td class="muted wrap-cell">'+esc(r.details||"")+"</td></tr>";
}).join("");
}catch(err){showToast(err.message,true)}
}

function parseCsv(txt){
const rows=[];let row=[],cur="",inQ=false;
for(let i=0;i<txt.length;i++){
const c=txt[i];
if(inQ){if(c==='"'&&txt[i+1]==='"'){cur+='"';i++}else if(c==='"')inQ=false;else cur+=c}
else if(c==='"')inQ=true;
else if(c===","){row.push(cur);cur=""}
else if(c==="\r")continue;
else if(c==="\n"){row.push(cur);if(row.length>1||row[0])rows.push(row);row=[];cur=""}
else cur+=c;
}
if(cur||row.length){row.push(cur);rows.push(row)}
return rows;
}
function xmlEsc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}
function crc32(b){let c=-1;for(let i=0;i<b.length;i++){c^=b[i];for(let k=0;k<8;k++)c=(c>>>1)^(0xedb88320&-(c&1))}return(c^-1)>>>0}

function zipStore(files){
const enc=new TextEncoder(),loc=[],cd=[];let off=0;
files.forEach(f=>{
const nb=enc.encode(f[0]),db=enc.encode(f[1]),crc=crc32(db);
const lh=new Uint8Array(30+nb.length),lv=new DataView(lh.buffer);
lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);
lv.setUint16(12,0x5421,true);lv.setUint32(14,crc,true);lv.setUint32(18,db.length,true);
lv.setUint32(22,db.length,true);lv.setUint16(26,nb.length,true);lh.set(nb,30);
const ch=new Uint8Array(46+nb.length),cv=new DataView(ch.buffer);
cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);
cv.setUint16(8,0x0800,true);cv.setUint16(14,0x5421,true);cv.setUint32(16,crc,true);
cv.setUint32(20,db.length,true);cv.setUint32(24,db.length,true);cv.setUint16(28,nb.length,true);
cv.setUint32(42,off,true);ch.set(nb,46);
loc.push(lh,db);cd.push(ch);off+=lh.length+db.length;
});
const cdSize=cd.reduce((a,x)=>a+x.length,0),eocd=new Uint8Array(22),ev=new DataView(eocd.buffer);
ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,cdSize,true);ev.setUint32(16,off,true);
return new Blob(loc.concat(cd,[eocd]),{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

function buildXlsxBlob(rows){
const hdr=["Time","Pole No.","Account #","Meter Number","Customer Name","Consumer Type","Address","Event","Pole (A)","House (A)","Missing (A)","Details"],wids=[21,12,16,15,24,16,34,17,11,11,11,42];
const normRows=rows.map(r=>r.length>=12?r.slice(0,12):[r[0]||"",r[1]||"","",r[2]||"",r[3]||"","","",r[4]||"",r[5]||"",r[6]||"",r[7]||"",r[8]||""]);
let sXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>';
for(let i=0;i<wids.length;i++)sXml+='<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+wids[i]+'" customWidth="1"/>';
sXml+="</cols><sheetData>";
[hdr].concat(normRows).forEach((row,ri)=>{
const rn=ri+1;sXml+='<row r="'+rn+'">';
for(let ci=0;ci<12;ci++){
const ref=String.fromCharCode(65+ci)+rn,raw=row[ci]!==undefined?String(row[ci]):"";
if(ri>0&&ci>=8&&ci<=10&&raw!==""&&isFinite(Number(raw)))sXml+='<c r="'+ref+'" s="2"><v>'+Number(raw)+"</v></c>";
else sXml+='<c r="'+ref+'" t="inlineStr" s="'+(ri===0?1:0)+'"><is><t>'+xmlEsc(raw)+"</t></is></c>";
}
sXml+="</row>";
});
sXml+="</sheetData></worksheet>";
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",rNs="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
return zipStore([
["[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
["_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rNs+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
["xl/workbook.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="'+ns+'" xmlns:r="'+rNs+'"><sheets><sheet name="Event Log" sheetId="1" r:id="rId1"/></sheets></workbook>'],
["xl/_rels/workbook.xml.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rNs+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rNs+'/styles" Target="styles.xml"/></Relationships>'],
["xl/styles.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.000"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Segoe UI"/></font><font><b/><sz val="11"/><name val="Segoe UI"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F2"/></patternFill></fill></fills><borders count="2"><border/><border><bottom style="thin"><color rgb="FF94A3B8"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'],
["xl/worksheets/sheet1.xml",sXml]
]);
}

on("btnExportXlsx","click",async()=>{
try{
const r=await fetch("/api/logs/download");
if(r.status===401){window.location.href="./login.html";return}
if(!r.ok)throw new Error("Export failed ("+r.status+")");
const rows=parseCsv(await r.text());
if(rows.length&&String(rows[0][0]).toLowerCase()==="timestamp")rows.shift();
const blob=buildXlsxBlob(rows),d=new Date(),p=n=>String(n).padStart(2,"0");
const fname="GridGuard_EventLog_"+d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+".xlsx";
const url=URL.createObjectURL(blob),a=document.createElement("a");
a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),1500);
showToast("Exported "+rows.length+" event(s) to "+fname,false);
}catch(err){showToast(err.message,true)}
});

on("btnRefreshLogs","click",loadLogs);
on("btnClearLogs","click",()=>{
$("clearLogsForm").reset();setModalMsg("clearLogStatus","","");
openModal("clearLogsModal");setTimeout(()=>$("clearLogPass").focus(),40);
});
on("clearLogsForm","submit",async e=>{
e.preventDefault();
const pwd=val("clearLogPass");
if(!pwd){setModalMsg("clearLogStatus","Enter your current login password.","err");$("clearLogPass").focus();return}
try{
await api("/api/logs",{method:"DELETE",headers:{"X-Admin-Password":pwd}});
$("clearLogsForm").reset();closeModal("clearLogsModal");
showToast("History cleared.",false);loadLogs();
}catch(err){setModalMsg("clearLogStatus",err.message,"err")}
});

function initTooltips(){
const tip=document.createElement("div");tip.id="eatTip";tip.setAttribute("role","tooltip");document.body.appendChild(tip);
let activeBtn=null,pinned=false;
const canHover=window.matchMedia&&window.matchMedia("(hover: hover)").matches;
const ico='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6.75"/><path d="M8 7.2v3.6" stroke-linecap="round"/><circle cx="8" cy="4.9" r=".85" fill="currentColor" stroke="none"/></svg>';
function addTip(key,txt){
const el=key[0]==="#"||key[0]==="."?document.querySelector(key):$(key);if(!el)return;
let host=el;
if(el.classList.contains("kpi-value"))host=el.parentElement.querySelector(".kpi-label")||el;
else if(el.id==="pillAlarm")host=null;
else if(el.closest(".diag-row"))host=el.closest(".diag-row").querySelector(".diag-label")||el;
else if(el.closest(".checkbox-field"))host=el.closest(".checkbox-field");
else if(el.closest(".field,.sec-auth-field"))host=el.closest(".field,.sec-auth-field").querySelector("span")||el;
const b=document.createElement("button");b.type="button";b.className="tip-btn";b.innerHTML=ico;
b.setAttribute("aria-label","More information");b.dataset.tip=txt;
if(host)host.appendChild(b);else el.parentElement.insertBefore(b,el);
}
function hideTip(){if(activeBtn)activeBtn.classList.remove("open");activeBtn=null;pinned=false;tip.classList.remove("show")}
function showTip(b,pin){
if(activeBtn&&activeBtn!==b)activeBtn.classList.remove("open");
activeBtn=b;pinned=Boolean(pin);b.classList.toggle("open",pinned);
tip.textContent=b.dataset.tip||"";tip.classList.add("show");
const r=b.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;
let left=r.left+r.width/2-tw/2;
left=Math.max(12,Math.min(window.innerWidth-tw-12,left));
const top=r.top-th-10>=8?r.top-th-8:Math.min(window.innerHeight-th-8,r.bottom+8);
tip.style.left=left+"px";tip.style.top=top+"px";
}
document.addEventListener("click",e=>{
const b=e.target.closest(".tip-btn");
if(!b){hideTip();return}
e.preventDefault();e.stopPropagation();
if(pinned&&activeBtn===b)hideTip();else showTip(b,true);
});
if(canHover){
document.addEventListener("mouseover",e=>{const b=e.target.closest(".tip-btn");if(b&&!pinned)showTip(b,false)});
document.addEventListener("mouseout",e=>{if(e.target.closest(".tip-btn")&&!pinned)hideTip()});
}
document.addEventListener("focusin",e=>{const b=e.target.closest(".tip-btn");if(b&&!pinned)showTip(b,false)});
document.addEventListener("focusout",e=>{if(e.target.closest(".tip-btn")&&!pinned)hideTip()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")hideTip()});
const mc=document.querySelector(".main-content");if(mc)mc.addEventListener("scroll",hideTip,{passive:true});
window.addEventListener("scroll",hideTip,{passive:true});
window.addEventListener("resize",hideTip);
[
["statOnline","Customer meter units currently online out of all active monitored meters."],
["statSimNum","Mobile number of the SIM card installed inside this pole unit (reads automatically from SIM when available, or set manually in Settings)."],
["statAlerts","Number of houses right now with suspected electricity theft or a disconnected meter sensor."],
["statRfCh","Active RF channel (1 to 100) used to communicate with customer meter units."],
["statSmsQ","Number of outgoing text alerts currently waiting in the send queue (normally 0)."],
["#tab-dashboard .panel-head h2","Compares electricity leaving the pole against electricity reaching each house meter to spot illegal tapping."],
["#tab-customers .panel-head h2","List of houses monitored by this pole. Click Cal to calibrate, Edit to update details, or Delete to remove a house."],
["custChannel","Which pole current sensor wire (1 to 16) is clamped to this customer's power line."],
["custType","Utility billing classification shown on the customer's billing notice (e.g. Residential, Low Voltage, Commercial)."],
["custAccount","Customer's utility billing account number printed on their monthly electric bill (included in alerts and reports)."],
["custMeter","Unique meter number printed on the customer's electric meter."],
["custName","Customer's full name shown on the screen, text alerts, and reports."],
["custAddress","Customer's block, lot, subdivision, or barangay address included in text alerts so linemen can locate the house immediately."],
["custCal","Current sensor size matching the clamp sensor installed on the line (use 30A, 50A, or 100A buttons)."],
["custThresh","How much missing electricity (in Amps) is allowed before flagging possible theft."],
["custEnabled","Turn off to temporarily stop checking and alerting for a disconnected or inactive customer."],
["calMeter","Pick which customer line you want to calibrate (or click Cal next to any row in the list)."],
["calKnownAmps","Measure the actual current with a handheld clamp meter while an appliance is running, or copy the Pole reading to match the house unit to it."],
["calExactScale","Directly set the current sensor scale in A/V (30, 50, or 100) for either the pole side or over RF to the house meter."],
["#settingsForm .settings-section:nth-of-type(1) .settings-title>span","Shows which current sensor inputs are connected. Click any slot to turn it on or off, or refresh connected hardware."],
["setDefCal","Standard current sensor size automatically filled in when adding a new customer."],
["setNoise","Small cutoff that ignores tiny background electrical readings when no appliances are on."],
["#settingsForm .settings-section:nth-of-type(2) .settings-title>span","Set the pole number, mobile number that receives alerts, and how sensitive theft detection should be."],
["setPoleId","Pole number included in every text alert and saved report."],
["setSimNum","Optional SIM number for this pole box. Leave blank to use the number stored on the SIM card automatically."],
["setHotline","Company mobile number that receives theft text alerts and can turn Wi-Fi on remotely by text."],
["setCooldown","Waiting time (in seconds) before sending another text alert for the same ongoing issue."],
["setThresh","Standard missing-electricity limit automatically suggested when adding a new customer."],
["setDur","How many checks in a row must show a problem before raising an alarm (helps prevent false alarms)."],
["setMinLoad","Minimum electricity flowing on the pole line needed to suspect tampering when a meter stops replying."],
["#settingsForm .settings-section:nth-of-type(3) .settings-title>span","Controls RF communication with customer meters and lets you match the pole's clock to your phone or PC."],
[".ota-section .settings-title>span","Update Master firmware or wake a sealed House Slave's temporary OTA Wi-Fi over 433 MHz without USB cables."],
["setChannel","RF channel (1 to 100) shared by this pole and all its customer meter units."],
["setPollInt","Pause time (in milliseconds) between each full round of checking all customers."],
["setPollTo","How long to wait for a meter to reply before trying again."],
["setPollRet","How many extra times to retry contacting a meter if it does not answer right away."],
["#tab-logs .panel-head h2","Saved history of theft alerts, tampering, offline meters, and login activity. Download as spreadsheet or clear with password."],
["secApMode","Always On keeps Wi-Fi available anytime; Auto-Off Timer turns Wi-Fi off automatically when finished."],
["secApWin","How many minutes Wi-Fi stays on before turning off automatically in Auto-Off Timer mode."],
["secApSsid","Wi-Fi network name you connect to when standing near the pole."],
["secApHidden","Hides the Wi-Fi name from public Wi-Fi lists so only staff who know the exact name can connect."],
["secSmsAlerts","Sends a text alert to the alert number if someone gets locked out, clears logs, changes the alert number, or opens the box."],
["secResetLock","Stops anyone from resetting the passwords using the physical button on the pole unit."],
["secBoxSw","Triggers an alarm and sends a text alert if the Master enclosure cover is opened. Use Timed Service Mode below during maintenance."],
["secSmsWake","Lets the alert mobile number run AP ON/OFF and SERVICE ON/OFF commands by text message with the PIN."],
["secWakePin","Secret 4 to 12 digit number included in authorized text commands (AP ON/OFF and SERVICE ON/OFF)."],
["secConfirmText","Type CONFIRM in capital letters to save changes to your security settings."]
].forEach(x=>addTip(x[0],x[1]));
}

initTooltips();
refreshStatus();
setInterval(refreshStatus,2000);
window.addEventListener("gg-sandbox-refresh",()=>{refreshStatus();if($("tab-logs")&&$("tab-logs").classList.contains("active"))loadLogs();if($("tab-settings")&&$("tab-settings").classList.contains("active"))loadSettings();if($("tab-customers")&&$("tab-customers").classList.contains("active"))loadCustomers()});
})();
