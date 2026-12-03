import './style.css';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';
import { LocalNotifications } from '@capacitor/local-notifications';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];

// Remember that this device has completed the initial Google sign-in.
// Drive API access tokens remain in memory only and are refreshed when Drive is used.
const rememberedLogin = localStorage.getItem('daykit-authenticated') === '1' || Boolean(localStorage.getItem('daykit-drive-email'));
if (rememberedLogin) {
  localStorage.setItem('daykit-authenticated', '1');
  document.getElementById('welcomeScreen')?.classList.add('hidden');
  document.body.classList.add('daykit-authenticated');
}

// DAYKIT_WELCOME_HANDLERS_V2: bind first-run actions before other app setup.
const welcomeGoogleButton = document.getElementById('googleStartBtn');
const welcomeOfflineButton = document.getElementById('offlineStartBtn');
welcomeGoogleButton?.addEventListener('click', async () => {
  if (welcomeGoogleButton.disabled) return;
  welcomeGoogleButton.disabled = true;
  const status = document.getElementById('welcomeStatus');
  if (status) status.textContent = 'Connecting securely to Google…';
  try {
    const token = await getDriveAccessToken();
    if (!token) throw new Error('Google did not return a Drive access token.');
    closeWelcome();
    setDriveStatus('Google account connected for this app session. Drive backup is ready.');
  } catch (err) {
    console.error('DAYKIT Google sign-in failed', err);
    if (status) status.textContent = 'Google sign-in failed: ' + (err?.message || 'Please try again.');
  } finally {
    welcomeGoogleButton.disabled = false;
  }
});

const DB='daykit-v1', STORE='records';
let data={docs:[],expenses:[],tasks:[],warranties:[],salaryCycles:[],income:[],birthdays:[],events:[],recycleBin:[]}, db;
let saveQueue=Promise.resolve();
const translations={
en:{tag:'Your everyday life, organized.',welcome:'WELCOME BACK',dashboard:'Your dashboard',offline:'Works offline',tasks:'Pending tasks',spend:"This month's spend",docs:'Saved documents',home:'Home',documents:'Documents',expenses:'Expenses',planner:'Planner',warranty:'Warranty',tools:'Tools',backup:'Backup',quick:'Quick actions',adddoc:'Add document',addexpense:'Add expense',addtask:'Add task',addwarranty:'Add warranty',recent:'Recent activity',nothing:'Nothing here yet. Add your first item.',privacy:'Your information stays on this device. Export a backup regularly.',upload:'Add file',docHint:'Files are saved on this device.',saveExpense:'Save expense',addTaskBtn:'Add task',saveWarranty:'Save warranty',currency:'Currency split',calculate:'Calculate',qr:'QR generator',makeQR:'Create QR',unit:'Unit converter',convert:'Convert to miles',backupHint:'Export your DAYKIT records and saved documents to a backup file. Keep it somewhere safe.',export:'Export backup',import:'Restore backup',restoreWarning:'Restoring replaces the current DAYKIT data on this device.',lifeInboxLabel:'LIFE INBOX · DAYKIT 3.0',lifeInboxTitle:'Your life, in one place.',lifeInboxSub:'Capture it once. Find it whenever you need it.',captureLabel:'OFFLINE SMART CAPTURE',captureTitle:'What’s on your mind?',capturePlaceholder:'Try: EB bill ₹1200 Dec 15',captureAdd:'Add',captureHint:'Examples: “Lunch ₹180” · “Pay credit card bill tomorrow” · “Team meeting Friday”',captureStatus:'Works on your device — no server or AI subscription needed.',todayGlance:'Today at a glance',openTasks:'Open tasks',toDo:'To do',upcoming:'Upcoming',next7:'Next 7 days',expiring:'Expiring',next30:'Next 30 days'},
ta:{tag:'உங்கள் அன்றாட வாழ்க்கை, ஒரே இடத்தில்.',welcome:'மீண்டும் வரவேற்கிறோம்',dashboard:'உங்கள் முகப்பு',offline:'இணையமின்றி இயங்கும்',tasks:'நிலுவைப் பணிகள்',spend:'இந்த மாதச் செலவு',docs:'சேமித்த ஆவணங்கள்',home:'முகப்பு',documents:'ஆவணங்கள்',expenses:'செலவுகள்',planner:'திட்டமிடல்',warranty:'உத்தரவாதம்',tools:'கருவிகள்',backup:'காப்புப்பிரதி',quick:'விரைவு செயல்கள்',adddoc:'ஆவணம் சேர்க்க',addexpense:'செலவு சேர்க்க',addtask:'பணி சேர்க்க',addwarranty:'உத்தரவாதம் சேர்க்க',recent:'சமீபத்திய செயல்கள்',nothing:'இன்னும் எதுவும் இல்லை. முதல் பதிவைச் சேர்க்கவும்.',privacy:'உங்கள் தகவல்கள் இந்தச் சாதனத்திலேயே இருக்கும். காப்புப்பிரதி எடுக்கவும்.',upload:'கோப்பு சேர்க்க',docHint:'கோப்புகள் இந்தச் சாதனத்தில் சேமிக்கப்படும்.',saveExpense:'செலவைச் சேமி',addTaskBtn:'பணியைச் சேர்',saveWarranty:'சேமி',currency:'செலவு பிரிப்பு',calculate:'கணக்கிடு',qr:'QR உருவாக்கி',makeQR:'QR உருவாக்கு',unit:'அலகு மாற்றி',convert:'மைல்களாக மாற்று',backupHint:'உங்கள் பதிவுகள் மற்றும் ஆவணங்களை காப்புப்பிரதியாக ஏற்றுமதி செய்யவும்.',export:'காப்புப்பிரதி ஏற்றுமதி',import:'காப்புப்பிரதியை மீட்டமை',restoreWarning:'மீட்டமைத்தால் தற்போதைய DAYKIT தகவல்கள் மாற்றப்படும்.',lifeInboxLabel:'LIFE INBOX · DAYKIT 3.0',lifeInboxTitle:'உங்கள் வாழ்க்கை, ஒரே இடத்தில்.',lifeInboxSub:'ஒருமுறை பதிவு செய்யுங்கள். தேவைப்படும் போது கண்டுபிடியுங்கள்.',captureLabel:'இணையமில்லா விரைவு பதிவு',captureTitle:'என்ன பதிவு செய்ய வேண்டும்?',capturePlaceholder:'உதாரணம்: EB bill ₹1200 Dec 15',captureAdd:'சேர்',captureHint:'உதாரணம்: “Lunch ₹180” · “நாளை கிரெடிட் கார்டு பில்” · “வெள்ளிக்கிழமை மீட்டிங்”',captureStatus:'உங்கள் சாதனத்திலேயே இயங்கும் — சர்வர் அல்லது AI சந்தா தேவையில்லை.',todayGlance:'இன்றைய நிலவரம்',openTasks:'முடிக்காத பணிகள்',toDo:'செய்ய வேண்டியது',upcoming:'வரவிருப்பவை',next7:'அடுத்த 7 நாட்கள்',expiring:'காலாவதியாகும்',next30:'அடுத்த 30 நாட்கள்'}};
let lang=localStorage.getItem('daykit-language')||'en';

function openDB(){return new Promise((res,rej)=>{let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function save(){
  const snapshot=JSON.parse(JSON.stringify(data));
  saveQueue=saveQueue.catch(()=>{}).then(()=>new Promise((res,rej)=>{
    const tx=db.transaction(STORE,'readwrite');
    tx.objectStore(STORE).put(snapshot,'all');
    tx.oncomplete=()=>{scheduleAutoSync();window.DAYKITrenderCalendar?.();res()};tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('Database save aborted'));
  }));
  return saveQueue;
}
function load(){return new Promise((res,rej)=>{let r=db.transaction(STORE).objectStore(STORE).get('all');r.onsuccess=()=>{if(r.result&&typeof r.result==='object')data={...data,...r.result};res()};r.onerror=()=>rej(r.error)})}
function id(){return crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random())}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function money(n){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n||0)}
function dateNow(){return new Date().toISOString().slice(0,10)}
function showPage(p){
  const viewMap={finance:'finance',expenses:'finance',money:'finance',bills:'bills',reports:'reports',premium:'finance'};
  const plannerRoutes=['calendar','birthdays'];
  const target=viewMap[p]?'premium':plannerRoutes.includes(p)?'planner':p;
  $$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+target));
  const activeTab=p==='tools'?'more':p==='premium'?'finance':target==='premium'?'finance':target;
  $$('.tab').forEach(x=>x.classList.toggle('active',x.dataset.page===activeTab));
  if(target==='premium'&&window.DAYKITswitchPremiumView)window.DAYKITswitchPremiumView(viewMap[p]||'finance');
  if(['finance','expenses','money','bills','reports','premium','calendar','birthdays'].includes(p))window.scrollTo({top:0,behavior:'smooth'});
  if(plannerRoutes.includes(p)){const section=document.getElementById(p==='calendar'?'page-calendar':'page-birthdays');section?.scrollIntoView({behavior:'smooth',block:'start'});window.DAYKITrenderCalendar?.()}
}
function list(sel,arr,fn){let el=$(sel);el.className='list'+(arr.length?'':' empty');el.innerHTML=arr.length?arr.map(fn).join(''):'Nothing saved yet.'}
function render(){
  $('#taskCount').textContent=data.tasks.filter(x=>!x.done).length;
  let m=new Date().toISOString().slice(0,7);
  $('#spendCount').textContent=money(data.expenses.filter(x=>x.date?.startsWith(m)).reduce((a,x)=>a+Number(x.amount),0));
  $('#docCount').textContent=data.warranties.length;
  list('#docList',data.docs,x=>`<div class="item"><div><b>${esc(x.name)}</b><small>${esc(x.type)} · ${new Date(x.created).toLocaleDateString()}</small></div><button class="delete" data-del="docs" data-id="${esc(x.id)}">Delete</button></div>`);
  list('#expenseList',data.expenses.slice().reverse(),x=>`<div class="item"><div><b>${esc(x.title)} · ${money(x.amount)}</b><small>${esc(x.category)} · ${esc(x.date)}</small></div><button class="delete" data-del="expenses" data-id="${esc(x.id)}">Delete</button></div>`);
  list('#taskList',data.tasks.slice().reverse(),x=>`<div class="item"><div><label><input type="checkbox" data-done="${esc(x.id)}" ${x.done?'checked':''}> <span style="${x.done?'text-decoration:line-through;opacity:.6':''}">${esc(x.title)}</span></label><small>${esc(x.date||'No due date')}</small></div><button class="delete" data-del="tasks" data-id="${esc(x.id)}">Delete</button></div>`);
  list('#warrantyList',data.warranties.slice().reverse(),x=>`<div class="item"><div><b>${esc(x.title)}</b><small>Expiry: ${esc(x.date)} · ${esc(x.notes)}</small></div><button class="delete" data-del="warranties" data-id="${esc(x.id)}">Delete</button></div>`);
  let recent=[...data.expenses.map(x=>({label:'Expense: '+x.title,date:x.date})),...data.tasks.map(x=>({label:'Task: '+x.title,date:x.date})),...data.warranties.map(x=>({label:'Warranty: '+x.title,date:x.date})),...data.events.map(x=>({label:'Event: '+x.title,date:x.date}))].slice(-5).reverse();
  $('#recentList').className='list'+(recent.length?'':' empty');
  $('#recentList').innerHTML=recent.length?recent.map(x=>`<div class="item"><div>${esc(x.label)}<small>${esc(x.date||'')}</small></div></div>`).join(''):translations[lang].nothing;
  renderHomeOverview();
  renderInsights();
  renderMoney();
  renderBirthdays();
  renderRecycleBin();
}

function renderInsights(){
  const today = dateNow();
  const now = new Date();
  const monthKey = today.slice(0,7);
  const prevDate = new Date(now.getFullYear(), now.getMonth()-1, 1);
  const prevKey = prevDate.getFullYear() + '-' + String(prevDate.getMonth()+1).padStart(2,'0');
  const monthSpend = data.expenses.filter(x=>x.date?.startsWith(monthKey)).reduce((s,x)=>s+Number(x.amount||0),0);
  const prevSpend = data.expenses.filter(x=>x.date?.startsWith(prevKey)).reduce((s,x)=>s+Number(x.amount||0),0);
  const openTasks = data.tasks.filter(x=>!x.done && x.date && x.date<=today).length;
  const soon = new Date(now.getFullYear(),now.getMonth(),now.getDate()+30).toISOString().slice(0,10);
  const expiring = data.warranties.filter(x=>x.date && x.date>=today && x.date<=soon).length;
  const budget = Math.max(0,Number(localStorage.getItem('daykit-monthly-budget')||0));
  const budgetInput = $('#monthlyBudget');
  if (budgetInput && document.activeElement!==budgetInput) budgetInput.value = budget || '';
  const insight = $('#lifePulseText');
  if (insight) {
    const trend = prevSpend>0 ? (monthSpend>prevSpend ? 'up ' + Math.round((monthSpend-prevSpend)/prevSpend*100) + '% vs last month' : 'down ' + Math.round((prevSpend-monthSpend)/prevSpend*100) + '% vs last month') : 'no previous-month comparison yet';
    const alerts=[];
    if(openTasks) alerts.push(openTasks+' task(s) due today or overdue');
    if(expiring) alerts.push(expiring+' warranty item(s) expire within 30 days');
    insight.textContent = (alerts.length ? alerts.join(' · ') : 'You are all caught up on due tasks and upcoming warranties') + '. Spending this month: ' + money(monthSpend) + ' (' + trend + ').';
  }
  const meter = $('#budgetMeter');
  const budgetLabel = $('#budgetLabel');
  if (meter && budgetLabel) {
    const pct = budget>0 ? Math.min(100,monthSpend/budget*100) : 0;
    meter.style.width = pct + '%';
    budgetLabel.textContent = budget>0 ? money(monthSpend) + ' of ' + money(budget) + ' (' + Math.round(pct) + '%)' : 'Set a monthly budget to track your spending.';
  }
}
$('#monthlyBudget')?.addEventListener('change',e=>{localStorage.setItem('daykit-monthly-budget',String(Math.max(0,Number(e.target.value)||0)));renderInsights()});

function add(arr,obj){data[arr].push({id:id(),updatedAt:new Date().toISOString(),...obj});save().then(render).then(()=>{if(['birthdays','tasks','warranties'].includes(arr))scheduleBirthdayNotifications()}).catch(e=>alert('Could not save record: '+e.message))}

function captureLocalDate(value){
  const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const text=String(value||"").toLowerCase();
  if(/\bday after tomorrow\b/.test(text)){today.setDate(today.getDate()+2);return iso(today)}
  if(/\btomorrow\b/.test(text)){today.setDate(today.getDate()+1);return iso(today)}
  if(/\btoday\b/.test(text))return iso(today);
  const weekdays=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const weekdayMatch=text.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if(weekdayMatch){const target=weekdays.indexOf(weekdayMatch[1]);let delta=(target-today.getDay()+7)%7;if(delta===0)delta=7;today.setDate(today.getDate()+delta);return iso(today)}
  const months=["january","february","march","april","may","june","july","august","september","october","november","december"];
  const monthPattern="jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  let m=text.match(new RegExp("\\b("+monthPattern+")\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b"));
  if(!m)m=text.match(new RegExp("\\b(\\d{1,2})\\s+("+monthPattern+")(?:\\s+(\\d{4}))?\\b"));
  if(m){
    const monthName=/^\\d/.test(m[1])?m[2]:m[1];const day=Number(/^\\d/.test(m[1])?m[1]:m[2]);
    const key=monthName.slice(0,3);const month=months.findIndex(x=>x.slice(0,3)===key);
    if(month>=0&&day>=1&&day<=31){let year=Number(m[3]||m[4]||now.getFullYear());let d=new Date(year,month,day);if(!m[3]&&!m[4]&&d<today)d=new Date(year+1,month,day);if(d.getMonth()===month&&d.getDate()===day)return iso(d)}
  }
  return "";
}
function parseSmartCapture(raw){
  const text=String(raw||"").trim();if(!text)return null;
  const date=captureLocalDate(text)||dateNow();
  const amountMatch=text.match(/₹\s*([\d,]+(?:\.\d{1,2})?)|\b(?:rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const amount=amountMatch?Number((amountMatch[1]||amountMatch[2]).replace(/,/g,"")):0;
  const lower=text.toLowerCase();
  const clean=text.replace(/₹\s*[\d,]+(?:\.\d{1,2})?|\b(?:rs\.?|inr)\s*[\d,]+(?:\.\d{1,2})?/ig,"").replace(/\b(today|tomorrow|day after tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/ig,"").replace(/[·,.-]+$/,"").trim()||text;
  if(/\b(eb|electricity|water|gas|credit card|emi|bill|recharge|rent due)\b/.test(lower)){
    return {type:"bill",collection:"tasks",record:{title:"Pay "+clean+(amount?" · "+money(amount):""),date,done:false,captureType:"bill",amount:amount||undefined},date,label:"Bill reminder"};
  }
  if(/\b(warranty|warranty expires|expiry|expires)\b/.test(lower)){
    return {type:"warranty",collection:"warranties",record:{title:clean.replace(/\b(warranty|expires|expiry)\b/ig,"").trim()||clean,date,notes:"Added with Smart Capture"},date,label:"Warranty reminder"};
  }
  if(/\b(meeting|appointment|birthday|interview|event|call with)\b/.test(lower)){
    return {type:"event",collection:"events",record:{title:clean,date,time:"",type:"personal"},date,label:"Calendar event"};
  }
  if(amountMatch||/\b(expense|spent|paid|lunch|breakfast|dinner|fuel|groceries|shopping)\b/.test(lower)){
    let category="Other";
    if(/food|lunch|breakfast|dinner|coffee|restaurant/.test(lower))category="Food";
    else if(/fuel|petrol|bus|train|taxi|travel/.test(lower))category="Travel";
    else if(/grocery|groceries/.test(lower))category="Groceries";
    else if(/shopping|bought/.test(lower))category="Shopping";
    else if(/medicine|doctor|hospital|health/.test(lower))category="Health";
    else if(/bill|electricity|water|gas/.test(lower))category="Bills & Utilities";
    return {type:"expense",collection:"expenses",record:{title:clean,amount:amount||0,category,date},date,label:"Expense"};
  }
  return {type:"task",collection:"tasks",record:{title:clean,date,done:false,captureType:"task"},date,label:"Task"};
}
function renderHomeOverview(){
  const today=dateNow();const end=new Date();end.setDate(end.getDate()+7);const weekEnd=end.getFullYear()+"-"+String(end.getMonth()+1).padStart(2,"0")+"-"+String(end.getDate()).padStart(2,"0");
  const soon=new Date();soon.setDate(soon.getDate()+30);const monthEnd=soon.getFullYear()+"-"+String(soon.getMonth()+1).padStart(2,"0")+"-"+String(soon.getDate()).padStart(2,"0");
  const open=(data.tasks||[]).filter(x=>!x.done);
  const upcomingTasks=open.filter(x=>x.date&&x.date>=today&&x.date<=weekEnd);
  const upcomingEvents=(data.events||[]).filter(x=>x.date&&x.date>=today&&x.date<=weekEnd);
  const expiring=(data.warranties||[]).filter(x=>x.date&&x.date>=today&&x.date<=monthEnd);
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=String(value)};
  set("homeOverviewDate",new Date().toLocaleDateString(undefined,{day:"numeric",month:"short"}));
  set("homeOpenTasks",open.length);set("homeUpcoming",upcomingTasks.length+upcomingEvents.length);set("homeExpiring",expiring.length);
  const agenda=document.getElementById("homeAgenda");if(!agenda)return;
  const items=[...upcomingTasks.map(x=>({title:x.title,date:x.date,kind:x.captureType==="bill"?"Bill":"Task"})),...upcomingEvents.map(x=>({title:x.title,date:x.date,kind:"Event"})),...expiring.map(x=>({title:x.title,date:x.date,kind:"Warranty"}))].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
  agenda.innerHTML=items.map(x=>'<div class="agenda-line"><span>'+esc(x.kind)+': '+esc(x.title)+'</span><small>'+esc(x.date)+'</small></div>').join("");
}
document.getElementById("smartCaptureForm")?.addEventListener("submit",e=>{
  e.preventDefault();const input=document.getElementById("smartCaptureInput");const status=document.getElementById("smartCaptureStatus");const parsed=parseSmartCapture(input?.value||"");
  if(!parsed){if(status)status.textContent="Type something to save.";return}
  add(parsed.collection,parsed.record);
  if(status){status.className="capture-status is-success";const label=lang==="ta"?({ "Bill reminder":"பில் நினைவூட்டல்","Warranty reminder":"உத்தரவாத நினைவூட்டல்","Calendar event":"நிகழ்வு","Expense":"செலவு","Task":"பணி"}[parsed.label]||parsed.label):parsed.label;status.textContent=lang==="ta"?"சாதனத்தில் சேமிக்கப்பட்டது: "+label+" · "+parsed.date+".":"Saved offline as "+label+" · "+parsed.date+"."}
  if(input)input.value="";
});


const EXPENSE_CATEGORIES=["Food","Groceries","Transport","Rent","Bills & Utilities","Shopping","Health","Education","Entertainment","Travel","Other"];
const INCOME_TYPES=["Refund","Gift","Interest","Bonus","Cashback","Loan Returned","Other"];
function localDateString(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")}
function dateFromString(s){const p=String(s||"").split("-").map(Number);return p.length===3?new Date(p[0],p[1]-1,p[2]):new Date(NaN)}
function moneyDate(s){return s?dateFromString(s).toLocaleDateString(undefined,{day:"2-digit",month:"short",year:"numeric"}):"—"}
function sortedCycles(){return (data.salaryCycles||[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))}
function cycleEnd(cycles,i){return i<cycles.length-1?localDateString(new Date(dateFromString(cycles[i+1].date).getTime()-86400000)):""}
function cycleForDate(date,cycles){for(let i=0;i<cycles.length;i++){const end=cycleEnd(cycles,i);if(date>=cycles[i].date&&(!end||date<=end))return cycles[i]}return null}
function cycleTotals(c,cycles){const i=cycles.findIndex(x=>x.id===c.id),end=cycleEnd(cycles,i)||localDateString(new Date());const expenses=data.expenses.filter(x=>x.date>=c.date&&x.date<=end);const income=(data.income||[]).filter(x=>x.date>=c.date&&x.date<=end);const spent=expenses.reduce((s,x)=>s+Number(x.amount||0),0),other=income.reduce((s,x)=>s+Number(x.amount||0),0),salary=Number(c.amount||0);return {end,expenses,income,spent,other,salary,available:salary+other,balance:salary+other-spent,days:Math.max(1,Math.floor((dateFromString(end)-dateFromString(c.date))/86400000)+1)}}
function renderMoney(){
  if(!$("#moneyCycleSelect"))return;
  const cycles=sortedCycles(),select=$("#moneyCycleSelect"),previous=select.value;
  select.innerHTML=cycles.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name||"Salary cycle")+' · '+moneyDate(c.date)+'</option>').join("");
  if(cycles.some(c=>c.id===previous))select.value=previous;else if(cycles.length)select.value=cycles[cycles.length-1].id;
  $("#salaryCycleList").innerHTML=cycles.length?cycles.slice().reverse().map(c=>{const i=cycles.findIndex(x=>x.id===c.id),t=cycleTotals(c,cycles),end=cycleEnd(cycles,i);return '<div class="money-row"><div><b>'+esc(c.name||"Salary")+' · '+money(c.amount)+'</b><small>'+moneyDate(c.date)+' → '+(end?moneyDate(end):"Ongoing")+'</small></div><button class="delete" data-cycle-del="'+esc(c.id)+'">Delete</button></div>'}).join(""):'<p class="muted">Add your first salary credit to start tracking.</p>';
  const selected=cycles.find(c=>c.id===select.value),summary=$("#moneySummary");
  if(!selected){summary.innerHTML='<p class="muted">Add a salary credit to see your salary-cycle summary.</p>';$("#moneyDailySummary").innerHTML="";$("#moneyCategorySummary").innerHTML="";return}
  const t=cycleTotals(selected,cycles),spentPct=t.available>0?Math.round(t.spent/t.available*100):0;
  summary.innerHTML='<div class="money-metrics"><div><small>Salary received</small><b>'+money(t.salary)+'</b></div><div><small>Other income</small><b>'+money(t.other)+'</b></div><div><small>Total available</small><b>'+money(t.available)+'</b></div><div><small>Total spent</small><b>'+money(t.spent)+'</b></div><div><small>Balance left</small><b>'+money(t.balance)+'</b></div><div><small>Used</small><b>'+spentPct+'%</b></div></div><p class="muted">Cycle: '+moneyDate(selected.date)+' to '+(cycleEnd(cycles,cycles.findIndex(x=>x.id===selected.id))?moneyDate(t.end):"today (ongoing)")+' · Average spend/day: '+money(t.spent/Math.max(1,Math.min(t.days,Math.floor((dateFromString(localDateString(new Date()))-dateFromString(selected.date))/86400000)+1)))+'</p>';
  const byDate={};t.expenses.forEach(x=>{byDate[x.date]=byDate[x.date]||{spent:0,income:0,count:0};byDate[x.date].spent+=Number(x.amount||0);byDate[x.date].count++});t.income.forEach(x=>{byDate[x.date]=byDate[x.date]||{spent:0,income:0,count:0};byDate[x.date].income+=Number(x.amount||0)});
  $("#moneyDailySummary").innerHTML=Object.keys(byDate).sort().reverse().map(d=>'<div class="money-row"><div><b>'+moneyDate(d)+'</b><small>'+byDate[d].count+' expense entries · Income '+money(byDate[d].income)+'</small></div><b>'+money(byDate[d].spent)+'</b></div>').join("")||'<p class="muted">No transactions in this salary cycle yet.</p>';
  const cats={};t.expenses.forEach(x=>cats[x.category]=(cats[x.category]||0)+Number(x.amount||0));
  $("#moneyCategorySummary").innerHTML=Object.keys(cats).sort((a,b)=>cats[b]-cats[a]).map(k=>'<div class="money-row"><span>'+esc(k)+'</span><b>'+money(cats[k])+' <small>('+Math.round(cats[k]/Math.max(1,t.spent)*100)+'%)</small></b></div>').join("")||'<p class="muted">Category totals will appear when you add expenses.</p>';
  $("#moneyExpenseList").innerHTML=t.expenses.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="money-row"><div><b>'+esc(x.title)+'</b><small>'+moneyDate(x.date)+' · '+esc(x.category)+'</small></div><b>'+money(x.amount)+'</b></div>').join("")||'<p class="muted">No expenses in this cycle.</p>';
  $("#moneyIncomeList").innerHTML=t.income.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>'<div class="money-row"><div><b>'+esc(x.title)+'</b><small>'+moneyDate(x.date)+' · '+esc(x.type)+'</small></div><b>+'+money(x.amount)+'</b></div>').join("")||'<p class="muted">No other income in this cycle.</p>';
}
$("#salaryForm")?.addEventListener("submit",e=>{e.preventDefault();const date=$("#salaryDate").value,amount=Number($("#salaryAmount").value),cycles=sortedCycles();if(!date||!(amount>0))return;if(cycles.some(c=>c.date===date)){alert("A salary credit is already recorded for this date.");return}data.salaryCycles.push({id:id(),updatedAt:new Date().toISOString(),name:$("#salaryName").value.trim()||("Salary "+(cycles.length+1)),date,amount});data.salaryCycles.sort((a,b)=>a.date.localeCompare(b.date));save().then(render).catch(err=>alert("Could not save salary: "+err.message));e.target.reset();$("#salaryDate").value=dateNow()});
$("#moneyExpenseForm")?.addEventListener("submit",e=>{e.preventDefault();const title=$("#moneyExpenseTitle").value.trim(),amount=Number($("#moneyExpenseAmount").value),date=$("#moneyExpenseDate").value;if(!title||!(amount>0)||!date)return;add("expenses",{title,amount,category:$("#moneyExpenseCategory").value,date});e.target.reset();$("#moneyExpenseDate").value=dateNow()});
$("#moneyIncomeForm")?.addEventListener("submit",e=>{e.preventDefault();const title=$("#moneyIncomeTitle").value.trim(),amount=Number($("#moneyIncomeAmount").value),date=$("#moneyIncomeDate").value;if(!title||!(amount>0)||!date)return;add("income",{title,amount,type:$("#moneyIncomeType").value,date});e.target.reset();$("#moneyIncomeDate").value=dateNow()});
$("#moneyCycleSelect")?.addEventListener("change",renderMoney);
document.addEventListener("click",e=>{const b=e.target.closest("[data-cycle-del]");if(b&&confirm("Delete this salary cycle? Expenses and income will remain saved, but their cycle assignment may change.")){data.salaryCycles=data.salaryCycles.filter(c=>c.id!==b.dataset.cycleDel);save().then(render).catch(err=>alert("Could not delete salary cycle: "+err.message))}});


/* Birthday calendar and on-device annual reminders */
function birthdayNextDate(b){
  const parts=String(b.date||'').split('-').map(Number);if(parts.length!==3)return null;
  const today=new Date();today.setHours(0,0,0,0);
  let year=today.getFullYear(),month=parts[1]-1,day=parts[2];
  const make=y=>{const last=new Date(y,month+1,0).getDate();return new Date(y,month,Math.min(day,last),9,0,0,0)};
  let next=make(year);if(next<today)next=make(year+1);return next;
}
function renderBirthdays(){
  const listEl=$('#birthdayList');if(!listEl)return;
  const items=(data.birthdays||[]).map(b=>({b,next:birthdayNextDate(b)})).filter(x=>x.next).sort((a,b)=>a.next-b.next);
  listEl.innerHTML=items.length?items.map(({b,next})=>{const parts=b.date.split('-'),age=new Date().getFullYear()-Number(parts[0])-(new Date().getMonth()<Number(parts[1])-1|| (new Date().getMonth()===Number(parts[1])-1&&new Date().getDate()<Number(parts[2]))?1:0);return '<div class="item"><div><b>🎂 '+esc(b.name)+'</b><small>'+String(parts[2]).padStart(2,'0')+'/'+String(parts[1]).padStart(2,'0')+' · '+next.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})+' · '+(age>=0?age+' years old':'')+'</small></div><button class="delete" data-birthday-del="'+esc(b.id)+'">Delete</button></div>'}).join(''):'<p class="muted">Add birthdays to see upcoming celebrations.</p>';
  const todayItems=items.filter(x=>x.next.toDateString()===new Date().toDateString());
  const summary=$('#birthdaySummary');if(summary)summary.textContent=todayItems.length?todayItems.map(x=>x.b.name).join(', ')+' birthday today!':items.length?items.slice(0,3).map(x=>x.b.name+' · '+x.next.toLocaleDateString(undefined,{day:'numeric',month:'short'})).join('  |  '):'No birthdays added yet.';
}
async function scheduleBirthdayNotifications(){
  if(!Capacitor.isNativePlatform())return;
  try{
    const stored=JSON.parse(localStorage.getItem('daykit-birthday-notification-ids')||'[]');
    if(stored.length)await LocalNotifications.cancel({notifications:stored.map(id=>({id}))});
    if(!(data.birthdays||[]).length&&!(data.tasks||[]).some(x=>!x.done&&x.date)&&!(data.warranties||[]).some(x=>x.date)){localStorage.setItem('daykit-birthday-notification-ids','[]');const status=$('#birthdayStatus');if(status)status.textContent='Add a birthday or a dated task / warranty to enable reminders.';return}
    let permission=await LocalNotifications.checkPermissions();
    if(permission.display!=='granted')permission=await LocalNotifications.requestPermissions();
    if(permission.display!=='granted'){$('#birthdayStatus').textContent='Notifications are disabled. Allow DAYKIT notifications in Android settings.';return}
    const makeId=(prefix,value)=>{let n=prefix;for(const ch of String(value))n=(n*31+ch.charCodeAt(0))%2000000000;return Math.max(1,n)};
    const notifications=[];
    for(const b of data.birthdays||[]){const parts=String(b.date||'').split('-').map(Number);if(parts.length===3)notifications.push({id:makeId(11,b.id),title:'🎂 Birthday reminder',body:'Today is '+b.name+"'s birthday!",schedule:{on:{month:parts[1],day:parts[2],hour:9,minute:0}},extra:{birthdayId:b.id}})}
    const now=new Date();
    for(const t of data.tasks||[]){if(t.done||!t.date)continue;let at=dateFromString(t.date);at.setHours(9,0,0,0);if(at<=now&&at.toDateString()===now.toDateString())at=new Date(Date.now()+60000);if(at>now)notifications.push({id:makeId(22,t.id),title:'DAYKIT task reminder',body:'Task due today: '+t.title,schedule:{at},extra:{taskId:t.id}})}
    for(const w of data.warranties||[]){if(!w.date)continue;let at=dateFromString(w.date);at.setHours(9,0,0,0);if(at<=now&&at.toDateString()===now.toDateString())at=new Date(Date.now()+60000);if(at>now)notifications.push({id:makeId(33,w.id),title:'DAYKIT warranty reminder',body:'Warranty expires today: '+w.title,schedule:{at},extra:{warrantyId:w.id}})}
    if(notifications.length)await LocalNotifications.schedule({notifications});
    localStorage.setItem('daykit-birthday-notification-ids',JSON.stringify(notifications.map(n=>n.id)));
    const status=$('#birthdayStatus');if(status)status.textContent=notifications.length?notifications.length+' birthday, task and warranty reminder(s) scheduled.':'No future reminders to schedule.';
  }catch(err){console.error('Birthday notification scheduling failed',err);const status=$('#birthdayStatus');if(status)status.textContent='Could not schedule reminders: '+(err.message||'Check notification permissions.')}
}
$('#birthdayForm')?.addEventListener('submit',e=>{e.preventDefault();const name=$('#birthdayName').value.trim(),date=$('#birthdayDate').value;if(!name||!date)return;add('birthdays',{name,date});e.target.reset();});
document.addEventListener('click',e=>{const b=e.target.closest('[data-birthday-del]');if(b&&confirm('Move this birthday to Recycle Bin?')){const record=data.birthdays.find(x=>x.id===b.dataset.birthdayDel);if(record){data.recycleBin.push({id:id(),collection:'birthdays',record,deletedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});data.birthdays=data.birthdays.filter(x=>x.id!==record.id);save().then(render).then(scheduleBirthdayNotifications)}}});
function renderRecycleBin(){
  const el=$('#recycleBinList');if(!el)return;
  const visible=data.recycleBin.filter(x=>!x.permanent);el.innerHTML=visible.length?visible.slice().reverse().map(x=>'<div class="item"><div><b>'+esc(x.record?.name||x.record?.title||x.record?.name||'Deleted item')+'</b><small>'+esc(x.collection)+' · Deleted '+new Date(x.deletedAt).toLocaleDateString()+'</small></div><div><button class="delete" data-restore="'+esc(x.id)+'">Restore</button> <button class="delete" data-purge="'+esc(x.id)+'">Delete forever</button></div></div>').join(''):'<p class="muted">Recycle Bin is empty.</p>';
}
document.addEventListener('click',e=>{
 const restore=e.target.closest('[data-restore]');if(restore){const item=data.recycleBin.find(x=>x.id===restore.dataset.restore);if(item){if(!Array.isArray(data[item.collection]))data[item.collection]=[];data[item.collection].push({...item.record,updatedAt:new Date().toISOString()});data.recycleBin=data.recycleBin.filter(x=>x.id!==item.id);save().then(render).then(scheduleBirthdayNotifications)}}
 const purge=e.target.closest('[data-purge]');if(purge&&confirm('Permanently delete this item?')){const item=data.recycleBin.find(x=>x.id===purge.dataset.purge);if(item){item.permanent=true;item.updatedAt=new Date().toISOString()}save().then(render)}
});
/* App lock: locally salted PBKDF2 PIN verifier */
async function pinDigest(pin,salt){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt.match(/.{1,2}/g).map(x=>parseInt(x,16))),iterations:120000,hash:'SHA-256'},material,256);
 return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function randomSalt(){return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function verifyPin(pin){const saved=JSON.parse(localStorage.getItem('daykit-pin-lock')||'null');return !!saved&&await pinDigest(pin,saved.salt)===saved.hash}
function lockApp(){const overlay=$('#lockScreen');if(overlay){overlay.classList.remove('hidden');$('#unlockPin')?.focus()}}
$('#pinSetupForm')?.addEventListener('submit',async e=>{e.preventDefault();const pin=$('#newPin').value;if(!/^\d{4,8}$/.test(pin)){alert('Choose a PIN with 4 to 8 digits.');return}const salt=randomSalt();localStorage.setItem('daykit-pin-lock',JSON.stringify({salt,hash:await pinDigest(pin,salt)}));e.target.reset();$('#pinStatus').textContent='App lock enabled. Use Lock now to secure DAYKIT.'});
$('#lockNowBtn')?.addEventListener('click',lockApp);
$('#unlockForm')?.addEventListener('submit',async e=>{e.preventDefault();const pin=$('#unlockPin').value;if(await verifyPin(pin)){ $('#lockScreen').classList.add('hidden');$('#unlockPin').value='';$('#lockError').textContent='';}else{$('#lockError').textContent='Incorrect PIN. Try again.';$('#unlockPin').value=''}});
/* Merge-by-record-ID sync: newest updated record wins; delete tombstones prevent resurrection. */
function recordTime(x){return Date.parse(x?.updatedAt||x?.deletedAt||x?.created||x?.date||0)||0}
function mergeCloudData(local,remote){
 const keys=['docs','expenses','tasks','warranties','salaryCycles','income','birthdays'];
 const merged={};for(const key of keys){const map=new Map();for(const x of [...(remote[key]||[]),...(local[key]||[])]){if(!x?.id)continue;const old=map.get(x.id);if(!old||recordTime(x)>=recordTime(old))map.set(x.id,x)}merged[key]=[...map.values()]}
 const tombstones=new Map();for(const x of [...(remote.recycleBin||[]),...(local.recycleBin||[])]){const key=x.collection+':'+x.record?.id,old=tombstones.get(key);if(!old||recordTime(x)>=recordTime(old))tombstones.set(key,x)}
 merged.recycleBin=[...tombstones.values()];
 for(const tomb of merged.recycleBin){const key=tomb.collection,arr=merged[key];if(!Array.isArray(arr))continue;const active=arr.find(x=>x.id===tomb.record?.id);if(active&&recordTime(tomb)>=recordTime(active))merged[key]=arr.filter(x=>x.id!==active.id)}
 return merged;
}
let autoSyncTimer=null,isSyncing=false;
function scheduleAutoSync(){if(!sessionDriveToken||!$('#autoDriveSync')?.checked||isSyncing)return;clearTimeout(autoSyncTimer);autoSyncTimer=setTimeout(()=>syncDrive({silent:true}),2500)}
async function syncDrive({silent=false}={}){
 if(isSyncing)return;isSyncing=true;const status=$('#driveStatus');if(status&&!silent)status.textContent='Syncing and safely merging device data…';
 try{
  const token=await getDriveAccessToken(),remote=await findDriveBackup(token);let cloud={};
  if(remote){const response=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(remote.id)+'?alt=media',{headers:{Authorization:'Bearer '+token}});if(!response.ok)throw new Error('Could not read cloud data ('+response.status+').');cloud=validateBackup(await response.json())}
  const merged=mergeCloudData(data,cloud);const previous=data;data=merged;
  try{await save();const payload={app:'DAYKIT',version:2,exported:new Date().toISOString(),data:JSON.parse(JSON.stringify(data))};await writeDriveBackup(token,remote?.id,JSON.stringify(payload));render();await scheduleBirthdayNotifications();localStorage.setItem('daykit-last-sync',new Date().toISOString());if(status)status.textContent='Sync complete. This device and Google Drive are merged.'}
  catch(err){data=previous;throw err}
 }catch(err){console.error('DAYKIT sync failed',err);if(status&&!silent)status.textContent='Sync failed: '+(err.message||'Please retry.')}
 finally{isSyncing=false}
}
$('#syncNowBtn')?.addEventListener('click',()=>syncDrive());
$('#autoDriveSync')?.addEventListener('change',e=>{localStorage.setItem('daykit-auto-sync',e.target.checked?'1':'0');if(e.target.checked&&sessionDriveToken)syncDrive()});

function setBackupStatus(message){const el=$('#backupStatus');if(el)el.textContent=message}

$('#tabs').addEventListener('click',e=>{let b=e.target.closest('[data-page]');if(b)showPage(b.dataset.page)});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-go]');
  if(!b)return;
  const destination = b.dataset.go === 'backup' ? 'tools' : b.dataset.go;
  showPage(destination);
  if (b.dataset.go === 'backup') setTimeout(() => document.getElementById('page-backup')?.scrollIntoView({behavior:'smooth',block:'start'}), 120);
  if(b.dataset.premiumView&&window.DAYKITswitchPremiumView)window.DAYKITswitchPremiumView(b.dataset.premiumView);
  const focus=b.dataset.focus;
  if(focus)setTimeout(()=>{const el=document.getElementById(focus);if(el&&el.type!=='file')el.focus();else if(el?.type==='file')el.click()},220);
  const quick=$('#quickAdd');if(quick)quick.open=false;
});
$('#expenseDate').value=dateNow();if($('#salaryDate'))$('#salaryDate').value=dateNow();if($('#moneyExpenseDate'))$('#moneyExpenseDate').value=dateNow();if($('#moneyIncomeDate'))$('#moneyIncomeDate').value=dateNow();$('#taskDate').value=dateNow();$('#warrantyDate').value=dateNow();
$('#today').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
$('#expenseForm').onsubmit=e=>{e.preventDefault();add('expenses',{title:$('#expenseTitle').value,amount:Number($('#expenseAmount').value),category:$('#expenseCategory').value,date:$('#expenseDate').value});e.target.reset();$('#expenseDate').value=dateNow()};
$('#taskForm').onsubmit=e=>{e.preventDefault();add('tasks',{title:$('#taskTitle').value,date:$('#taskDate').value,done:false});e.target.reset();$('#taskDate').value=dateNow()};
$('#warrantyForm').onsubmit=e=>{e.preventDefault();add('warranties',{title:$('#warrantyTitle').value,date:$('#warrantyDate').value,notes:$('#warrantyNotes').value});e.target.reset();$('#warrantyDate').value=dateNow()};
$('#eventForm')?.addEventListener('submit',e=>{e.preventDefault();const title=$('#eventTitle').value.trim(),date=$('#eventDate').value;if(!title||!date)return;add('events',{title,date,time:$('#eventTime').value,type:$('#eventType').value});e.target.reset();$('#eventDate').value=dateNow()});
$('#docFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>15*1024*1024){alert('Please choose a file smaller than 15 MB.');e.target.value='';return}
  try{const dataUrl=await new Promise((r,j)=>{let fr=new FileReader();fr.onload=()=>r(fr.result);fr.onerror=()=>j(fr.error);fr.readAsDataURL(f)});add('docs',{name:f.name,type:f.type||'File',created:new Date().toISOString(),data:dataUrl})}
  catch(err){alert('Could not read this file: '+err.message)}
  e.target.value='';
};
document.addEventListener('click',e=>{let b=e.target.closest('[data-del]');if(b&&confirm('Move this item to Recycle Bin?')){const collection=b.dataset.del;const record=data[collection].find(x=>x.id===b.dataset.id);if(record){data.recycleBin.push({id:id(),collection,record,deletedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});data[collection]=data[collection].filter(x=>x.id!==b.dataset.id);save().then(render).then(scheduleBirthdayNotifications).catch(err=>alert('Delete failed: '+err.message))}}});
document.addEventListener('change',e=>{if(e.target.dataset.done){let x=data.tasks.find(x=>x.id===e.target.dataset.done);if(x){x.done=e.target.checked;x.updatedAt=new Date().toISOString()}save().then(render).then(scheduleBirthdayNotifications).catch(err=>alert('Update failed: '+err.message))}});
$('#splitBtn').onclick=()=>{let a=Number($('#bill').value),p=Number($('#people').value);$('#splitResult').textContent=a>0&&p>0?'Each person pays '+money(a/p):'Enter a valid bill and number of people.'};
$('#unitBtn').onclick=()=>$('#unitResult').textContent=Number($('#km').value)>=0?(Number($('#km').value)*.621371).toFixed(2)+' miles':'Enter kilometres';
$('#qrBtn').onclick=()=>{let t=$('#qrText').value.trim();if(!t)return;$('#qrResult').textContent='Offline QR generation will be added in a later release.'};

function validateBackup(obj){
  if(!obj||obj.app!=='DAYKIT'||!obj.data||typeof obj.data!=='object')throw new Error('This is not a valid DAYKIT backup.');
  for(const key of ['docs','expenses','tasks','warranties'])if(!Array.isArray(obj.data[key]))throw new Error('Backup is missing '+key+'.');
  for(const key of ['salaryCycles','income','birthdays','events','recycleBin'])if(obj.data[key]!==undefined&&!Array.isArray(obj.data[key]))throw new Error('Backup contains invalid '+key+'.');
  for(const doc of obj.data.docs)if(!doc||typeof doc!=='object'||typeof doc.name!=='string')throw new Error('Backup contains an invalid document record.');
  return {docs:obj.data.docs,expenses:obj.data.expenses,tasks:obj.data.tasks,warranties:obj.data.warranties,salaryCycles:obj.data.salaryCycles||[],income:obj.data.income||[],birthdays:obj.data.birthdays||[],events:obj.data.events||[],recycleBin:obj.data.recycleBin||[]};
}
$('#exportBtn').onclick=async()=>{
  const btn=$('#exportBtn');btn.disabled=true;setBackupStatus('Preparing backup…');
  try{
    await save(); // wait for all queued writes to finish before exporting
    const payload={app:'DAYKIT',version:1,exported:new Date().toISOString(),data:JSON.parse(JSON.stringify(data))};
    const json=JSON.stringify(payload,null,2);
    const filename='DAYKIT-backup-'+dateNow()+'.json';
    if(Capacitor.isNativePlatform()){
      const written=await Filesystem.writeFile({path:filename,data:json,directory:Directory.Cache,encoding:'utf8'});
      await Share.share({title:'DAYKIT backup',text:'DAYKIT backup file',files:[written.uri],dialogTitle:'Save or share your DAYKIT backup'});
      setBackupStatus('Backup file prepared. Choose a destination in the sharing panel.');
    }else{
      const blob=new Blob([json],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1500);
      setBackupStatus('Backup download started.');
    }
  }catch(err){
    console.error('DAYKIT export failed',err);
    setBackupStatus('Backup failed: '+(err.message||'Unknown error'));
    alert('Could not export backup. '+(err.message||'Please try again.'));
  }finally{btn.disabled=false}
};
$('#importFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const obj=JSON.parse(await f.text());
    const restored=validateBackup(obj);
    if(!confirm('Replace current DAYKIT data with this backup?'))return;
    const previous=data;
    data=restored;
    try{await save();render();alert('Backup restored successfully.')}
    catch(err){data=previous;throw err}
  }catch(err){alert('Restore failed: '+(err.message||'Invalid backup file.'))}
  finally{e.target.value=''}
};

const GOOGLE_WEB_CLIENT_ID = '76599550996-libksquv27ljaseu2h6ur11j92m53srf.apps.googleusercontent.com';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const DRIVE_BACKUP_NAME = 'DAYKIT-backup.json';
let driveInitialized = false;
let sessionDriveToken = null;

async function getDriveAccessToken() {
  if (sessionDriveToken) return sessionDriveToken;
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Google Drive backup is currently available in the Android app only.');
  }
  try {
    if (!window.DAYKITGoogleInitPromise) {
      window.DAYKITGoogleInitPromise = GoogleSignIn.initialize({ clientId: GOOGLE_WEB_CLIENT_ID, scopes: [DRIVE_SCOPE] })
        .catch(error => { window.DAYKITGoogleInitPromise = null; throw error; });
    }
    await window.DAYKITGoogleInitPromise;
    driveInitialized = true;
  } catch (error) {
    throw new Error('Google setup failed: ' + (error?.message || String(error)));
  }
  let result;
  try {
    result = await GoogleSignIn.signIn();
  } catch (error) {
    throw new Error('Google account selection failed: ' + (error?.message || String(error)));
  }
  if (!result || !result.accessToken) {
    throw new Error('Google did not return a Drive access token. Check the Android OAuth client and try again.');
  }
  if (result.email) localStorage.setItem('daykit-drive-email', result.email);
  sessionDriveToken = result.accessToken;
  window.DAYKITDriveAccessToken = sessionDriveToken;
  if(localStorage.getItem('daykit-auto-sync')==='1')setTimeout(()=>syncDrive({silent:true}),300);
  updateDriveAccount();
  updateWelcomeAccount();
  return sessionDriveToken;
}

function updateWelcomeAccount() {
  const email = localStorage.getItem('daykit-drive-email');
  const el = $('#welcomeAccount');
  if (el) el.textContent = email ? 'Previously connected: ' + email : 'Sign in to enable Google Drive backup, or continue offline.';
}
function closeWelcome() {
  const screen = $('#welcomeScreen');
  if (screen) screen.classList.add('hidden');
  localStorage.setItem('daykit-authenticated', '1');
  document.body.classList.add('daykit-authenticated');
}
function updateDriveAccount() {
  const email = localStorage.getItem('daykit-drive-email');
  const el = $('#driveAccount');
  if (el) el.textContent = email ? 'Last connected Google account: ' + email : 'Not connected. Connect when you want to back up.';
}

async function driveRequest(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: 'Bearer ' + token, ...(options.headers || {}) }
  });
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json()).error?.message || ''; } catch (_) {}
    throw new Error(detail || ('Google Drive request failed (' + response.status + ').'));
  }
  if (response.status === 204) return null;
  return response.json();
}

async function findDriveBackup(token) {
  const q = encodeURIComponent("name = '" + DRIVE_BACKUP_NAME + "' and 'appDataFolder' in parents and trashed = false");
  const result = await driveRequest(token,
    'https://www.googleapis.com/drive/v3/files?q=' + q + '&spaces=appDataFolder&orderBy=modifiedTime desc&pageSize=1&fields=files(id,name,modifiedTime,size)');
  return result.files?.[0] || null;
}

async function writeDriveBackup(token, fileId, json) {
  if (fileId) {
    return driveRequest(token,
      'https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(fileId) + '?uploadType=media',
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
  }
  const metadata = await driveRequest(token, 'https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: DRIVE_BACKUP_NAME, parents: ['appDataFolder'], mimeType: 'application/json' })
  });
  return driveRequest(token,
    'https://www.googleapis.com/upload/drive/v3/files/' + encodeURIComponent(metadata.id) + '?uploadType=media',
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json });
}

$('#driveBackupBtn').onclick = async () => {
  const btn = $('#driveBackupBtn');
  btn.disabled = true;
  setDriveStatus('Connecting to Google…');
  try {
    const token = await getDriveAccessToken();
    await save();
    const payload = { app: 'DAYKIT', version: 1, exported: new Date().toISOString(), data: JSON.parse(JSON.stringify(data)) };
    const existing = await findDriveBackup(token);
    if (existing && !confirm('A DAYKIT backup already exists in this Google account. Replace it with the data on this device?')) {
      setDriveStatus('Backup cancelled. Your existing Drive backup was not changed.');
      return;
    }
    await writeDriveBackup(token, existing?.id, JSON.stringify(payload));
    setDriveStatus('Google Drive backup completed: ' + new Date().toLocaleString() + '.');
  } catch (err) {
    console.error('DAYKIT Drive backup failed', err);
    setDriveStatus('Drive backup failed: ' + (err.message || 'Unknown error'));
    alert('Google Drive backup failed. ' + (err.message || 'Please try again.'));
  } finally { btn.disabled = false; }
};

$('#driveRestoreBtn').onclick = async () => {
  const btn = $('#driveRestoreBtn');
  btn.disabled = true;
  setDriveStatus('Connecting to Google…');
  try {
    const token = await getDriveAccessToken();
    const remote = await findDriveBackup(token);
    if (!remote) {
      setDriveStatus('No DAYKIT backup was found in this Google account.');
      return;
    }
    if (!confirm('Restore the DAYKIT backup from Google Drive? This replaces the records currently on this device.')) {
      setDriveStatus('Restore cancelled. Your local data was not changed.');
      return;
    }
    const response = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(remote.id) + '?alt=media', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!response.ok) throw new Error('Could not download the Drive backup (' + response.status + ').');
    const obj = await response.json();
    const restored = validateBackup(obj);
    const previous = data;
    data = restored;
    try {
      await save();
      render();
      setDriveStatus('Drive backup restored successfully. Last modified: ' + new Date(remote.modifiedTime).toLocaleString() + '.');
      alert('Google Drive backup restored successfully.');
    } catch (err) {
      data = previous;
      throw err;
    }
  } catch (err) {
    console.error('DAYKIT Drive restore failed', err);
    setDriveStatus('Drive restore failed: ' + (err.message || 'Unknown error'));
    alert('Google Drive restore failed. ' + (err.message || 'Please try again.'));
  } finally { btn.disabled = false; }
};

function setDriveStatus(message) {
  const el = $('#driveStatus');
  if (el) el.textContent = message;
}

// Welcome actions are bound at module startup above.


function applyDaykitTheme(preference=localStorage.getItem('daykit-theme')||'system'){
  if(preference==='system'){delete document.documentElement.dataset.theme}
  else document.documentElement.dataset.theme=preference;
  const button=$('#themeBtn');
  if(button){button.textContent=preference==='system'?'◐':preference==='dark'?'☀':'☾';button.title='Theme: '+preference+' (tap to change'}
}
let themePreference=localStorage.getItem('daykit-theme')||'system';
applyDaykitTheme(themePreference);
$('#themeBtn').onclick=()=>{
  themePreference=themePreference==='system'?'light':themePreference==='light'?'dark':'system';
  localStorage.setItem('daykit-theme',themePreference);applyDaykitTheme(themePreference);
};
$('#globalSearchBtn')?.addEventListener('click',()=>{const panel=$('#globalSearchPanel');if(!panel)return;panel.hidden=!panel.hidden;if(!panel.hidden)setTimeout(()=>$('#universalSearch')?.focus(),80)});

function applyLanguage(){
  document.documentElement.lang=lang;
  $$('[data-i18n]').forEach(el=>{const key=el.dataset.i18n;if(translations[lang][key])el.textContent=translations[lang][key]});
  $$('[data-i18n-placeholder]').forEach(el=>{const key=el.dataset.i18nPlaceholder;if(translations[lang][key])el.placeholder=translations[lang][key]});
  const button=$('#langBtn');if(button)button.textContent=lang==='en'?'தமிழ்':'English';
  render();
}
applyLanguage();
$('#langBtn').onclick=()=>{lang=lang==='en'?'ta':'en';localStorage.setItem('daykit-language',lang);applyLanguage()};

(async()=>{
  updateDriveAccount();
  updateWelcomeAccount();
  const autoToggle=$('#autoDriveSync');if(autoToggle)autoToggle.checked=localStorage.getItem('daykit-auto-sync')==='1';
  try{db=await openDB();await load();render();await scheduleBirthdayNotifications();if(localStorage.getItem('daykit-pin-lock'))lockApp()}
  catch(e){console.error(e);alert('Local database is unavailable. Please check device storage permissions and try again.')}
})();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker registration failed',err)));
