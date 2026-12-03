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
  ['home','⌂','Home'],['finance','◈','Finance'],['planner','✓','Planner'],['warranty','▣','Warranty'],['tools','⚙','Tools']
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
 tools.innerHTML='<div class="tools-intro"><p class="eyebrow">YOUR DAYKIT CONTROL CENTRE</p><h2>Tools & settings</h2><p class="muted">Backup, sync, storage and app preferences — all in one place.</p><button class="primary" id="toolsGoogleConnect" type="button">Connect Google account</button><p class="muted" id="toolsAccountStatus">Google sign-in is optional. DAYKIT works offline.</p></div>';
 const addPanel=(title,node)=>{if(!node)return;const wrap=document.createElement('section');wrap.className='tools-panel';const h=document.createElement('h2');h.textContent=title;wrap.append(h,node);tools.append(wrap)};
 addPanel('Backup & Google Drive sync',backup);
 addPanel('Storage manager',storage);
 addPanel('Backup preferences',settings);
 addPanel('App lock',pinCard);
 addPanel('Biometric unlock',bioCard);
 $('#toolsGoogleConnect')?.addEventListener('click',()=>$('#googleStartBtn')?.click());
 const doc=$('#page-docs');if(doc)doc.classList.add('hidden');
 const more=$('#page-more');if(more)more.classList.add('hidden');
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
 const welcome=$('#welcomeScreen');welcome?.classList.add('hidden');
 const searchInput=$('#universalSearch');if(searchInput)searchInput.placeholder='Search expenses, tasks, bills, events, warranties…';
 return true;
}
const observer=new MutationObserver(()=>{if(applyDaykitLayout())observer.disconnect()});
if(!applyDaykitLayout())observer.observe(document.body,{childList:true,subtree:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const panel=$('#globalSearchPanel');if(panel&&!panel.hidden){panel.hidden=true;$('#universalSearch').value='';$('#searchResults').innerHTML=''}}});
