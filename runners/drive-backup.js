addEventListener('cacheBackupData', (resolve, reject, args) => {
  try {
    const d=args||{};
    if(d.token)CapacitorKV.set('daykit_backup_token',d.token);
    if(d.payload)CapacitorKV.set('daykit_backup_payload',d.payload);
    if(d.frequency)CapacitorKV.set('daykit_backup_frequency',d.frequency);
    if(d.network)CapacitorKV.set('daykit_backup_network',d.network);
    CapacitorKV.set('daykit_backup_charging',d.charging?'1':'0');
    resolve({saved:true});
  } catch(e) { reject(e); }
});
addEventListener('daykitBackupTick', async (resolve, reject) => {
  try {
    const token=CapacitorKV.get('daykit_backup_token')?.value;
    const payload=CapacitorKV.get('daykit_backup_payload')?.value;
    const frequency=CapacitorKV.get('daykit_backup_frequency')?.value||'daily';
    const network=CapacitorKV.get('daykit_backup_network')?.value||'any';
    const charging=CapacitorKV.get('daykit_backup_charging')?.value==='1';
    if(!token||!payload||frequency==='manual'){resolve({skipped:'not configured'});return}
    const last=Number(CapacitorKV.get('daykit_backup_last')?.value||0);
    const interval=frequency==='6h'?6:frequency==='12h'?12:24;
    if(Date.now()-last<interval*3600000){resolve({skipped:'not due'});return}
    const net=await CapacitorDevice.getNetworkStatus();
    if(!net.connected||(network==='wifi'&&net.connectionType!=='wifi')){resolve({skipped:'network preference'});return}
    if(charging){const battery=await CapacitorDevice.getBatteryStatus();if(!battery.isCharging){resolve({skipped:'waiting for charge'});return}}
    const name='DAYKIT-Premium-Background.json';
    const q=encodeURIComponent("name = '"+name+"' and 'appDataFolder' in parents and trashed = false");
    const list=await fetch('https://www.googleapis.com/drive/v3/files?q='+q+'&spaces=appDataFolder&pageSize=1&fields=files(id)',{method:'GET',headers:{Authorization:'Bearer '+token}});
    if(!list.ok)throw new Error('Google token expired or Drive lookup failed: '+list.status);
    const found=(await list.json()).files?.[0];
    let fileId=found?.id;
    if(!fileId){const create=await fetch('https://www.googleapis.com/drive/v3/files',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name,parents:['appDataFolder'],mimeType:'application/json'})});if(!create.ok)throw new Error('Drive file create failed: '+create.status);fileId=(await create.json()).id}
    const upload=await fetch('https://www.googleapis.com/upload/drive/v3/files/'+fileId+'?uploadType=media',{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:payload});
    if(!upload.ok)throw new Error('Drive upload failed: '+upload.status);
    CapacitorKV.set('daykit_backup_last',String(Date.now()));
    CapacitorKV.set('daykit_backup_error','');
    resolve({uploaded:true,at:Date.now()});
  } catch(e) {
    CapacitorKV.set('daykit_backup_error',String(e?.message||e));
    reject(e);
  }
});
