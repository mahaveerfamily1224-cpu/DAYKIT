const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
function moveEmbedded(id,parent,title){
 const el=$('#'+id);if(!el||!parent)return null;
 el.classList.remove('page','premium-view','active');
 el.classList.add('embedded-page');
 if(title){const h=document.createElement('h2');h.textContent=title;el.prepend(h)}
 parent.append(el);return el;
}
function applyDaykitLayout(){
 if(document.documentElement.dataset.daykitLayout==='v2')return;
 const tabs=$('#tabs'),finance=$('#pv-finance'),planner=$('#page-planner'),tools=$('#page-tools'),header=$('.topbar');
 if(!tabs||!finance||!planner||!tools||!header)return false;
 document.documentElement.dataset.daykitLayout='v2';
 tabs.innerHTML=[
  ['home','⌂','Home'],['finance','◈','Finance'],['planner','✓','Planner'],['warranty','▣','Warranty'],['more','•••','More']
 ].map(([page,icon,label])=>'<button class="tab '+(page==='home'?'active':'')+'" data-page="'+page+'"><span class="nav-icon">'+icon+'</span><span>'+label+'</span></button>').join('');
 const search=$('.premium-search'),results=$('#searchResults');
 if(search&&results){
  const panel=document.createElement('section');panel.id='globalSearchPanel';panel.className='global-search-panel';panel.hidden=true;
  const close=document.createElement('button');close.type='button';close.className='ghost';close.id='globalSearchClose';close.textContent='Close';close.setAttribute('aria-label','Close search');
  const row=document.createElement('div');row.className='section-head';row.append(search,close);panel.append(row,results);header.after(panel);
  close.addEventListener('click',()=>{panel.hidden=true;$('#universalSearch').value='';results.innerHTML=''});
  $('#globalSearchBtn')?.setAttribute('aria-expanded','false');
  $('#globalSearchBtn')?.addEventListener('click',()=>$('#globalSearchBtn').setAttribute('aria-expanded',String(!panel.hidden)));
 }
 const premiumNav=$('#premiumNav');
 if(premiumNav){premiumNav.querySelectorAll('[data-premium-view="vault"],[data-premium-view="security"],[data-premium-view="storage"],[data-premium-view="settings"]').forEach(x=>x.remove())}
 $('#pv-vault')?.classList.add('hidden');
 $('#pv-security')?.classList.add('hidden');
 const exp=$('#page-expenses'),money=$('#page-money');
 if(exp){exp.classList.remove('page');exp.classList.add('embedded-page','finance-legacy-panel');finance.append(exp)}
 if(money){money.classList.remove('page');money.classList.add('embedded-page','finance-legacy-panel');finance.append(money)}
 const reports=$('#pv-reports'),bills=$('#pv-bills');
 if(reports)reports.classList.add('finance-legacy-panel');
 if(bills) bills.classList.add('finance-legacy-panel');
 const birthday=moveEmbedded('page-birthdays',planner,'Birthdays');
 const calendar=moveEmbedded('page-calendar',planner,'Calendar & events');
 const backup=$('#page-backup');if(backup){backup.classList.remove('page','active');backup.classList.add('embedded-page')}
 const storage=$('#pv-storage');if(storage){storage.classList.remove('premium-view','active');storage.classList.add('embedded-page')}
 const settings=$('#pv-settings');if(settings){settings.classList.remove('premium-view','active');settings.classList.add('embedded-page')}
 const pinCard=$('#pinSetupForm')?.closest('.toolcard');
 const bioCard=$('#appBioBtn')?.closest('.premium-card');
 tools.innerHTML='<div class="tools-intro"><p class="eyebrow">YOUR DAYKIT CONTROL CENTRE</p><h2>Tools & settings</h2><p class="muted">Backup, sync, storage and app preferences — all in one place.</p><button class="primary" id="toolsGoogleConnect" type="button">Connect Google account</button><p class="muted" id="toolsAccountStatus">Google account is optional. Local use works offline.</p></div><section class="tools-panel feature-guide"><h2>DAYKIT feature guide</h2><p>Quick instructions for every available feature.</p><details><summary>Home & Smart Capture</summary><p>Enter a note such as “Lunch ₹180”, “Pay EB bill tomorrow” or “Team meeting Friday”, then tap Add. DAYKIT creates an expense, task, bill reminder or event based on the words you enter. Check the Home overview for due tasks, upcoming events and warranty alerts.</p></details><details><summary>Finance</summary><p>Add expenses with amount, category and date. Record salary cycles and other income. Create budgets, savings goals, subscriptions and recurring bills in the Finance area. Use Reports to review this month’s spending and export CSV or print a PDF.</p></details><details><summary>Planner & Calendar</summary><p>Add tasks with due dates, mark them complete, and add events with date and time. Use Birthdays for yearly birthday reminders. Calendar combines tasks, events, birthdays, bills and warranty expiry dates.</p></details><details><summary>Warranty</summary><p>Add a product name, expiry date and notes. DAYKIT shows upcoming expiry alerts. Keep the invoice separately in your own backup if needed.</p></details><details><summary>Search</summary><p>Tap the search icon in the top bar and type a name, amount, category or date. Tap a result to open its related section. Search covers saved finance, planner, birthday, bill and warranty records.</p></details><details><summary>Backup & Google Drive Sync</summary><p>Use Export backup to save a DAYKIT JSON backup. Restore replaces the current local records, so export first. Google Drive sync is optional: connect Google, then tap Sync now. Automatic sync runs after changes while the app is open and connected; background sync after fully closing the app is not guaranteed.</p></details><details><summary>Storage Manager</summary><p>Shows the device-reported storage estimate, quota and saved item counts. It is informational; it does not clean Android storage or delete files. Export a backup before clearing app data or uninstalling.</p></details><details><summary>App Lock, Theme & Language</summary><p>Set a 4–8 digit app PIN in Tools. Use the top-bar theme button to cycle System, Light and Dark. Use the language button to switch English and Tamil.</p></details><details><summary>Quick Add & Recycle Bin</summary><p>Tap the + button to jump to a new expense, task, bill or warranty form. Deleted records move to Recycle Bin, where you can restore them or permanently remove them.</p></details></section>';
 const addPanel=(title,node)=>{if(!node)return;const wrap=document.createElement('section');wrap.className='tools-panel';const h=document.createElement('h2');h.textContent=title;wrap.append(h,node);tools.append(wrap)};
 addPanel('Backup & Google Drive sync',backup);
 addPanel('Storage manager',storage);
 addPanel('Backup preferences',settings);
 addPanel('App lock',pinCard);
 addPanel('Biometric unlock',bioCard);
 $('#toolsGoogleConnect')?.addEventListener('click',()=>$('#googleStartBtn')?.click());
 const doc=$('#page-docs');if(doc)doc.classList.add('hidden');

 const statLabel=$('#docCount')?.previousElementSibling;if(statLabel)statLabel.textContent='Warranty records';
 const quick=$('.tiles');
 if(quick){
  const first=quick.querySelector('[data-go="docs"]');
  if(first){first.dataset.go='finance';first.innerHTML='<b>◈</b><span>Finance overview</span>'}
 }
 $$('.quick-add-menu [data-go="docs"]').forEach(x=>x.remove());
 $$('.quick-add-menu [data-go="bills"]').forEach(x=>{x.dataset.go='bills';x.querySelector('span').textContent='Add bill'});
 const quickMenu=$('.quick-add-menu');
 if(quickMenu&&!quickMenu.querySelector('[data-go="warranty"]'))quickMenu.insertAdjacentHTML('beforeend','<button type="button" data-go="warranty" data-focus="warrantyTitle">▣ <span>Add warranty</span></button>');
 const searchInput=$('#universalSearch');if(searchInput)searchInput.placeholder='Search expenses, tasks, bills, events, warranties…';
 return true;
}
const observer=new MutationObserver(()=>{if(applyDaykitLayout())observer.disconnect()});
if(!applyDaykitLayout())observer.observe(document.body,{childList:true,subtree:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const panel=$('#globalSearchPanel');if(panel&&!panel.hidden){panel.hidden=true;$('#universalSearch').value='';$('#searchResults').innerHTML=''}}});
