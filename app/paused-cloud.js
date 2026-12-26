import { CLOUD_GAME_IDS } from '../game-catalog.js';
// Device cache and optimistic concurrency for the three serializable arcade games.
export const CLOUD_GAMES = new Set(CLOUD_GAME_IDS);
const TABLE = 'paused_game_runs';
const FIELDS = 'game_id,revision,state,score,paused_at';
const token = () => globalThis.crypto.randomUUID();
const fromRow = r => ({ state:r.state, score:Number(r.score), pausedAt:Date.parse(r.paused_at), revision:r.revision });
const same = (a,b) => a && b && a.score === b.score && JSON.stringify(a.state) === JSON.stringify(b.state);

export function createPausedCloud(runtime, services) {
  let queue = Promise.resolve(), owner = null, migrationAsked = false;
  const key = id => id ? runtime.PAUSED_RUNS_KEY + ':' + id : runtime.PAUSED_RUNS_KEY;
  const read = id => {
    try { const v=JSON.parse(localStorage.getItem(key(id)) || '{}'); return v && !Array.isArray(v) && typeof v === 'object' ? v : {}; }
    catch { return {}; }
  };
  const write = (id, map) => {
    try { localStorage.setItem(key(id),JSON.stringify(map)); return true; }
    catch { services.showToast('Impossibile salvare sul dispositivo: spazio esaurito.'); return false; }
  };
  const patch = (id, game, value) => {
    const map=read(id); if(value) map[game]=value; else delete map[game]; return write(id,map);
  };
  const cloud = () => Boolean(runtime.USE_SUPABASE && owner && runtime.supabase);
  const load = () => read(runtime.USE_SUPABASE ? owner || '__signed_out__' : null);
  const save = map => write(runtime.USE_SUPABASE ? owner || '__signed_out__' : null,map);
  const notify = () => {services.renderGamesGrid?.();services.renderRecentGames?.();};
  const invalidate = game => {
    const s=runtime.pausedSessions.get(game);
    if(s){try{s.cleanup?.();s.hostEl?.remove();}catch{}runtime.pausedSessions.delete(game);}
  };
  const online = () => globalThis.navigator?.onLine !== false;
  const timed = q => typeof q.abortSignal === 'function' && typeof AbortSignal.timeout === 'function' ? q.abortSignal(AbortSignal.timeout(5000)) : q;
  const select = id => runtime.supabase.from(TABLE).select(FIELDS).eq('user_id',id);
  function enqueue(fn) {
    const id=owner;
    const job=queue.then(()=>id && id===owner ? fn(id) : false);
    queue=job.catch(()=>false);
    return job.catch(()=>false);
  }
  async function push(id, game, local, remote) {
    if(id!==owner) return false;
    const actual=remote?.revision || null;
    if(local.op==='delete') {
      if(actual && (actual===local.base || actual===local.alternate)) {
        const {data,error}=await timed(runtime.supabase.from(TABLE).delete().eq('user_id',id).eq('game_id',game).eq('revision',actual).select('revision'));
        if(error || !data?.length) return false;
      }
      if(id!==owner || read(id)[game]?.opId!==local.opId) return false;
      patch(id,game,actual && actual!==local.base && actual!==local.alternate ? fromRow(remote) : null);
      return true;
    }
    if(actual !== (local.base || null)) {
      if(actual===local.opId || same(local,remote && fromRow(remote))) {
        if(id===owner && read(id)[game]?.opId===local.opId) return patch(id,game,fromRow(remote));
      } else if(id===owner && read(id)[game]?.opId===local.opId) {
        patch(id,game,{...local,conflict:remote ? fromRow(remote) : {consumed:true}});
      }
      return false;
    }
    const row={user_id:id,game_id:game,revision:local.opId,state:local.state,score:local.score,paused_at:new Date(local.pausedAt).toISOString()};
    const base=runtime.supabase.from(TABLE);
    const query=actual ? base.update(row).eq('user_id',id).eq('game_id',game).eq('revision',actual) : base.insert(row);
    const {data,error}=await timed(query.select(FIELDS));
    if(error || !data?.length || id!==owner) return false;
    const latest=read(id)[game];
    if(latest?.opId===local.opId) return patch(id,game,fromRow(data[0]));
    else if(latest?.base===(local.base||null) && latest.op) patch(id,game,{...latest,base:local.opId});
    return true;
  }
  async function syncNow(id, only) {
    let q=select(id);if(only)q=q.eq('game_id',only);
    const {data,error}=await timed(q);
    if(error || id!==owner) return false;
    const rows=new Map((data||[]).map(r=>[r.game_id,r]));
    let success=true;
    for(const game of CLOUD_GAMES) {
      if(only && only!==game)continue;
      if(runtime.activeGameId===game)continue;
      const local=read(id)[game],remote=rows.get(game);
      if(local?.op) {
        if(!await push(id,game,local,remote))success=false;
      } else if(remote) {
        if(local?.revision!==remote.revision){invalidate(game);patch(id,game,fromRow(remote));}
      } else if(local?.revision) {
        // Another device consumed or deleted this snapshot.
        invalidate(game);patch(id,game,null);
      }
    }
    if(id===owner)notify();
    return success;
  }
  const refresh = (game=null) => cloud() ? (online() ? enqueue(id=>syncNow(id,game)) : Promise.resolve(false)) : Promise.resolve(true);
  async function attach(id, username) {
    if(owner!==id){owner=id;migrationAsked=false;}
    if(!migrationAsked) {
      migrationAsked=true;
      const legacy=read(null), scoped=read(id);
      const games=Object.keys(legacy).filter(g=>CLOUD_GAMES.has(g)&&legacy[g]?.state&&!scoped[g]);
      if(games.length && window.confirm('Ci sono '+games.length+' partite salvate su questo dispositivo. Appartengono a @'+username+'? Conferma per associarle al tuo account; altrimenti resteranno intatte.')) {
        for(const game of games) {
          const s=legacy[game];
          scoped[game]={state:s.state,score:Math.max(0,Number(s.score)||0),pausedAt:Number(s.pausedAt)||Date.now(),op:'save',opId:token(),base:null};
        }
        // Keep the original until the account-scoped copy has been persisted.
        if(write(id,scoped)){for(const g of games)delete legacy[g];write(null,legacy);}
      }
    }
    notify();
    return refresh();
  }
  function detach(){owner=null;migrationAsked=false;}
  function store(game,snapshot) {
    if(!cloud()) {const m=load();m[game]=snapshot;return save(m);}
    const old=load()[game];
    return patch(owner,game,{...snapshot,op:'save',opId:token(),base:old?.revision||old?.base||null, ...(old?.conflict?{conflict:old.conflict}:{})});
  }
  function discard(game) {
    const old=load()[game];if(!old)return;
    if(old.op==='delete'){void refresh(game);return;}
    if(!cloud() || !CLOUD_GAMES.has(game)){const m=load();delete m[game];save(m);return;}
    const base=old.revision||old.base||old.opId||null;
    // Keep an offline tombstone, preventing a consumed snapshot from resurrecting.
    patch(owner,game,base ? {op:'delete',opId:token(),base,alternate:old.opId} : null);
    void refresh(game);
  }
  async function resolve(game) {
    if(!cloud()||!CLOUD_GAMES.has(game))return true;
    const id=owner;
    await refresh(game);
    if(owner!==id)return false;
    const s=load()[game];
    if(!s?.conflict)return true;
    const r=s.conflict;
    const description=r.consumed ? 'Il salvataggio cloud è già stato ripreso o eliminato su un altro dispositivo.' : 'Cloud: '+r.score+' pt · '+new Date(r.pausedAt).toLocaleString('it-IT');
    const choice=window.prompt('Due stati da riconciliare. Locale: '+s.score+' pt · '+new Date(s.pausedAt).toLocaleString('it-IT')+'\n'+description+'\nScrivi LOCALE per mantenere questo dispositivo, oppure CLOUD per mantenere lo stato online. Annulla per non cambiare nulla.','');
    if(!choice)return false;
    if(choice.trim().toUpperCase()==='CLOUD'){invalidate(game);return patch(owner,game,r.consumed?null:r);}
    if(choice.trim().toUpperCase()!=='LOCALE')return false;
    const {conflict,...rest}=s;
    if(!patch(owner,game,{...rest,op:'save',opId:token(),base:r.revision||null}))return false;
    await refresh(game);return !load()[game]?.conflict;
  }
  // Online resumes atomically consume exactly the revision being opened.
  async function claim(game,expected) {
    if(!cloud()||!CLOUD_GAMES.has(game))return true;
    return enqueue(async id=>{
      const s=read(id)[game];
      if(!s?.state || s.conflict || s.op==='delete' || (s.revision||s.opId)!==expected)return false;
      if(s.op==='save') { // offline-only or upload not confirmed: preserve the local snapshot
        return patch(id,game,{...s,op:'delete',opId:token(),base:s.base||s.opId,alternate:s.opId,claimed:true});
      }
      try {
        if(!online())throw Error('offline');
        const {data,error}=await timed(runtime.supabase.from(TABLE).delete().eq('user_id',id).eq('game_id',game).eq('revision',s.revision).select('revision'));
        if(id!==owner)return false;
        if(!error && data?.length){return patch(id,game,null);}
        if(!error){await syncNow(id,game);return false;}
      } catch {}
      // Offline: keep the revision as a tombstone; reconcile when back online.
      if(id!==owner)return false;
      if(!patch(id,game,{...s,op:'delete',opId:token(),base:s.revision,claimed:true}))return false;
      services.showToast('Ripresa offline: sincronizzazione al ritorno della rete.');
      return true;
    });
  }
  return {load,save,attach,detach,refresh,store,discard,resolve,claim};
}
