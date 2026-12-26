// A tab-scoped online lease, renewed only while a game is open.
// The client stops well before the database's 45-second expiry.
export function createGameLease(runtime, services, onLost) {
  let token=null, owner=null, timer=null, deadline=0, monotonicDeadline=0, renewing=false, generation=0, releasing=Promise.resolve();
  const online=()=>globalThis.navigator?.onLine!==false;
  const nowMono=()=>performance.now();
  function clear(){clearTimeout(timer);timer=null;deadline=monotonicDeadline=0;}
  async function rpc(action,id){
    try{
      let req=runtime.supabase.rpc('meowl_game_lease',{p_action:action,p_token:id});
      if(typeof req.abortSignal==='function'&&typeof AbortSignal.timeout==='function')req=req.abortSignal(AbortSignal.timeout(4500));
      const {data,error}=await req;
      return !error && data===true;
    }catch{return false;}
  }
  function valid(){
    if(!runtime.USE_SUPABASE)return true;
    return !!token&&online()&&owner===runtime.state?.profile?.id&&Date.now()<deadline&&nowMono()<monotonicDeadline;
  }
  function lose(){
    if(!token)return;
    const old=token;token=null;owner=null;generation++;clear();
    releasing=rpc('release',old);
    onLost();
  }
  function schedule(start,mono){
    deadline=start+32000;monotonicDeadline=mono+32000;
    clearTimeout(timer);timer=setTimeout(renew,10000);
  }
  async function renew(){
    if(!token||renewing)return;
    if(!valid()){lose();return;}
    const current=token,g= generation,start=Date.now(),mono=nowMono();renewing=true;
    const ok=await rpc('renew',current);renewing=false;
    if(g!==generation||current!==token)return;
    if(!ok||!valid()){lose();return;}
    schedule(start,mono);
  }
  async function acquire(){
    if(!runtime.USE_SUPABASE)return true;
    await releasing;
    if(!online()||!runtime.state?.profile?.id){services.showToast('Connettiti a Internet per giocare con il tuo account.');return false;}
    if(token&&valid())return true;
    if(token)lose();
    const id=globalThis.crypto.randomUUID(),uid=runtime.state.profile.id,g=++generation,start=Date.now(),mono=nowMono();
    const ok=await rpc('acquire',id);
    if(!ok||g!==generation||uid!==runtime.state?.profile?.id||!online()||Date.now()-start>30000){
      if(ok)void rpc('release',id);
      services.showToast('Partita già aperta su un altro dispositivo o connessione non disponibile. Riprova tra poco.');
      return false;
    }
    token=id;owner=uid;schedule(start,mono);return true;
  }
  function release(){
    const old=token;token=null;owner=null;generation++;clear();
    if(old)releasing=rpc('release',old);
  }
  // Loss of connection closes or suspends the local game; a sleeping tab
  // checks its deadline before allowing another simulation frame.
  function guard(){
    if(!runtime.USE_SUPABASE)return true;
    if(valid())return true;
    if(token)queueMicrotask(lose);
    return false;
  }
  globalThis.window?.addEventListener('offline',lose);
  globalThis.document?.addEventListener('visibilitychange',()=>{
    if(!token||document.visibilityState!=='visible')return;
    if(!valid())lose();else void renew();
  });
  return {acquire,release,guard,valid};
}
