import { GAME_IDS } from '../game-catalog.js';
// Per-account local cache + per-key cloud upsert; never sync credentials or permission grants.
const TABLE='user_settings', PREFIX='meowl_settings_cache_v1:', OWNER='meowl_settings_last_owner_v1';
const readLocal=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const writeLocal=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch{return false;}};
const bool=v=>v==='0'||v==='1';
export function createSettingsSync(runtime,services) {
  const defs={
    accent:[runtime.ACCENT_PREF_KEY,'crimson',v=>runtime.ACCENT_THEMES.some(t=>t.id===v)],
    liquid:[runtime.LIQUID_PREF_KEY,'0'],static:[runtime.STATIC_COLORS_PREF_KEY,'0'],
    christmas:[runtime.CHRISTMAS_PREF_KEY,'0'],new_year:[runtime.NEWYEAR_PREF_KEY,'0'],xmas_minimal:[runtime.XMAS_MINIMAL_PREF_KEY,'0'],
    battery:[runtime.BATTERY_PREF_KEY,'0'],sound_muted:['meowl_sfx_muted_v1','0'],
    cheers:[runtime.GAME_CHEERS_PREF_KEY,'0'],reduce_fx:[runtime.QOL_PREFS.reduceFx.key,'0'],
    confirm_exit:[runtime.QOL_PREFS.confirmExit.key,'0'],haptics:[runtime.QOL_PREFS.haptics.key,'1'],
    favorite_game:[runtime.FAV_GAME_KEY,'',v=>v===''||GAME_IDS.has(v)],
    pong_speed:['meowl_pong_speed2x_v1','0'],
    push_noon:[null,null],push_urgent:[null,null]
  };
  const logical=Object.fromEntries(Object.entries(defs).filter(([,d])=>d[0]).map(([k,d])=>[d[0],k]));
  const valid=(k,v)=>!!defs[k]&&(defs[k][2]||bool)(v);
  const defaults=()=>Object.fromEntries(Object.entries(defs).filter(([,d])=>d[1]!==null).map(([k,d])=>[k,d[1]]));
  let owner=null, queue=Promise.resolve(),timer=null, applying=false,seq=0;
  function read(id){
    try{const parsed=JSON.parse(readLocal(PREFIX+id)||'null');if(parsed?.values&&parsed?.pending)return parsed;}catch{}
    return {values:{},pending:{}};
  }
  function save(id,s){return writeLocal(PREFIX+id,JSON.stringify(s));}
  function apply(values){
    applying=true;
    try{
      for(const [k,v] of Object.entries(values))if(valid(k,v)&&defs[k][0])writeLocal(defs[k][0],v);
      services.applySyncedSettings?.();
      if(values.push_noon!==undefined||values.push_urgent!==undefined)services.applySyncedPushSlots?.(values);
    }finally{applying=false;}
  }
  const timed=q=>typeof q.abortSignal==='function'&&typeof AbortSignal.timeout==='function'?q.abortSignal(AbortSignal.timeout(4500)):q;
  async function fetchRows(id){
    const {data,error}=await timed(runtime.supabase.from(TABLE).select('pref_key,pref_value').eq('user_id',id));
    if(error)throw error;
    return Object.fromEntries((data||[]).filter(r=>valid(r.pref_key,r.pref_value)).map(r=>[r.pref_key,r.pref_value]));
  }
  const rows=(id,obj)=>Object.entries(obj).map(([pref_key,pref_value])=>({user_id:id,pref_key,pref_value}));
  async function sync(id){
    if(id!==owner||globalThis.navigator?.onLine===false)return false;
    try{
      const current=read(id), sent={...current.pending};
      const queued=Object.fromEntries(Object.entries(sent).map(([k,v])=>[k,v.value]));
      if(Object.keys(queued).length){
        const {error}=await timed(runtime.supabase.from(TABLE).upsert(rows(id,queued),{onConflict:'user_id,pref_key'}));
        if(error)return false;
        const latest=read(id);
        for(const [k,p] of Object.entries(sent))if(latest.pending[k]?.stamp===p.stamp)delete latest.pending[k];
        save(id,latest);
      }
      let remote=await fetchRows(id);
      if(id!==owner)return false;
      const local=read(id);
      // First device imports existing preferences only for absent keys; races never overwrite cloud.
      const seed=Object.fromEntries(Object.entries(local.values).filter(([k,v])=>valid(k,v)&&!(k in remote)&&!local.pending[k]));
      if(Object.keys(seed).length){
        const {error}=await timed(runtime.supabase.from(TABLE).upsert(rows(id,seed),{onConflict:'user_id,pref_key',ignoreDuplicates:true}));
        if(error)return false;
        remote=await fetchRows(id);
      }
      if(id!==owner)return false;
      const latest=read(id),before=JSON.stringify(latest.values);
      for(const [k,v] of Object.entries(remote))if(!latest.pending[k])latest.values[k]=v;
      if(latest.values.christmas==='1'&&latest.values.new_year==='1'&&!latest.pending.christmas&&!latest.pending.new_year){latest.values.christmas='0';latest.pending.christmas={value:'0',stamp:Date.now()+':'+(++seq)};schedule();}
      save(id,latest);
      if(before!==JSON.stringify(latest.values))apply(latest.values);
      return true;
    }catch{return false;}
  }
  function refreshSettings(){
    const id=owner;if(!id||!runtime.USE_SUPABASE)return Promise.resolve(false);
    const job=queue.then(()=>sync(id));queue=job.catch(()=>false);return job;
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(()=>void refreshSettings(),150);}
  function attachSettingsAccount(id){
    if(!runtime.USE_SUPABASE)return;
    owner=id;
    const cache=read(id),previous=readLocal(OWNER);
    const values=defaults();
    if(!previous||previous===id){
      for(const [k,d] of Object.entries(defs))if(d[0]){const v=readLocal(d[0]);if(valid(k,v))values[k]=v;}
    }
    cache.values={...values,...cache.values};if(cache.values.favorite_game==='bowling'){cache.values.favorite_game='';delete cache.pending.favorite_game;}save(id,cache);writeLocal(OWNER,id);apply(cache.values);
    return refreshSettings();
  }
  function detachSettingsAccount(){owner=null;clearTimeout(timer);}
  function recordSetting(storageKey){
    const k=logical[storageKey],v=readLocal(storageKey);
    if(k&&valid(k,v))setSetting(k,v);
  }
  function setSetting(k,v){
    if(!valid(k,v))return false;
    const changes={[k]:v};
    if(v==='1'&&(k==='christmas'||k==='new_year'))changes[k==='christmas'?'new_year':'christmas']='0';
    for(const [key,value] of Object.entries(changes))if(defs[key][0])writeLocal(defs[key][0],value);
    if(!owner||applying||!runtime.USE_SUPABASE)return true;
    const cache=read(owner),stamp=Date.now()+':'+(++seq);
    for(const [key,value] of Object.entries(changes)){cache.values[key]=value;cache.pending[key]={value,stamp};}
    if(!save(owner,cache)){services.showToast('Impossibile salvare le impostazioni sul dispositivo.');return false;}
    schedule();return true;
  }
  // Existing reminder values are seeded only if the account has never set them.
  function seedSetting(k,v){
    if(!owner||!valid(k,v))return;
    const cache=read(owner);if(k in cache.values)return;
    cache.values[k]=v;save(owner,cache);schedule();
  }
  function getSetting(k){return owner?read(owner).values[k]:undefined;}
  return {attachSettingsAccount,detachSettingsAccount,refreshSettings,recordSetting,setSetting,seedSetting,getSetting};
}
