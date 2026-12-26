import { create120Loop, randFloat } from '../game-kit/engine.js';
import { playTone, playChord, playGlassBreakSfx } from '../game-kit/audio.js';

// Crystal Crossing — original memory challenge, no elimination imagery.
export function mountGlassBridge(stage, ctx) {
  stage.innerHTML=`
  <div class="gm-topbar"><span>Punti: <strong id="gb-score">0</strong></span><span class="gm-pill" id="gb-level">Percorso 1</span><span>Record: <strong id="gb-best">${ctx.bestScore||0}</strong></span></div>
  <div class="gb-world" id="gb-world">
    <div class="gb-orbit"></div><div class="gb-heading"><span>CRYSTAL CROSSING</span><strong id="gb-message" aria-live="polite">Memorizza il percorso</strong></div>
    <div class="gb-bridge" id="gb-bridge" aria-label="Percorso di cristallo"></div>
    <div class="gb-meowl" id="gb-meowl" hidden aria-hidden="true"><img src="./images/avatars/meowl.jpg" alt="" draggable="false"></div>
    <div class="gb-progress"><span id="gb-health">◆ ◆ ◆</span><span id="gb-count">0/5</span></div>
  </div>
  <button type="button" class="pg-action gb-start" id="gb-start">Inizia</button>
  <p class="gm-hint">Osserva i pannelli luminosi, poi ricorda il percorso. Tocca la lastra scelta. Su PC anche A / D o ← / →. Tre errori terminano la partita.</p>`;
  const $=s=>stage.querySelector(s), bridge=$('#gb-bridge'),msg=$('#gb-message'),scoreEl=$('#gb-score'),levelEl=$('#gb-level'),bestEl=$('#gb-best'),health=$('#gb-health'),count=$('#gb-count'),start=$('#gb-start'),world=$('#gb-world'),actor=$('#gb-meowl');
  let score=0,level=1,lives=3,path=[],step=0,phase='ready',clock=0,flash=-1,wrong=-1,wrongSide=-1,completed=false,lucky=false;
  // Process the near-to-far jumps from the same paused-aware clock as gameplay.
  const JUMP=.76, LAND=.34, INTRO=.65, EXIT=.76;
  let broken=0, motion='intro', motionTime=0, from=null, to=null;
  const place=(point,hop=0,scale=1,tilt=0,opacity=1)=>{
    actor.style.transform=`translate3d(${point.x}px,${point.y-hop}px,0) translate(-50%,-100%) rotate(${tilt}deg) scale(${scale})`;
    actor.style.opacity=String(opacity);
  };
  const pointFor=(row,side)=>{
    const root=world.getBoundingClientRect(), panel=bridge.querySelector(`[data-gb-row="${row}"][data-gb-side="${side}"]`);
    if(panel){const b=panel.getBoundingClientRect();return {x:b.left+b.width/2-root.left-(world.clientLeft||0),y:b.top+b.height*.64-root.top-(world.clientTop||0)};}
    const b=bridge.getBoundingClientRect();
    return {x:b.left+b.width*(side===0?.25:.75)-root.left,y:b.bottom-(row+.5)*b.height/Math.max(1,path.length)-root.top};
  };
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const beginJump=()=>{
    motion='jump';motionTime=0;to=pointFor(broken,1-path[broken]);
  };
  const length=()=>Math.min(10,4+level);
  const update=()=>{scoreEl.textContent=score;levelEl.textContent=`Percorso ${level}`;health.innerHTML=Array.from({length:3},(_,i)=>`<i class="gb-life ${i<lives?'':'spent'}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2 21 9 12 22 3 9Z"/><path d="M3 9h18M12 2l-4 7 4 13 4-13Z"/></svg></i>`).join('');health.setAttribute('aria-label',lives+' vite rimaste');count.textContent=`${step}/${path.length||length()}`;start.hidden=phase!=='ready'&&phase!=='over';start.textContent=phase==='over'?'Rigioca':'Inizia';};
  const render=()=>{
    bridge.innerHTML=Array.from({length:path.length||length()},(_,i)=>{
      const shattered=lucky&&i<broken;
      const state=side=>shattered&&path[i]!==side?(phase==='shatter'&&i===broken-1?'gb-void gb-shattering':'gb-void'):shattered&&path[i]===side?'safe'+(i===step&&phase==='choose'?' active':''):i<step&&path[i]===side?'safe':phase==='preview'&&i===flash&&path[i]===side?'lit':phase==='wrong'&&i===wrong&&side===wrongSide?'crack':i===step&&phase==='choose'?'active':'';
      return `<div class="gb-row" style="--row:${i}">${[0,1].map(side=>`<button type="button" class="gb-panel ${state(side)}" data-gb-row="${i}" data-gb-side="${side}" aria-label="Lastra ${i+1}, ${side===0?"sinistra":"destra"}" ${i===step&&phase==="choose"&&(!lucky||path[i]===side)?"":"disabled"}>${shattered&&phase==='shatter'&&i===broken-1&&path[i]!==side?'<i></i><i></i><i></i><i></i><i></i><i></i>':''}</button>`).join("")}</div>`;
    }).reverse().join('');update();
  };
  const newPath=()=>{
    path=Array.from({length:length()},()=>randFloat()<.5?0:1);
    step=0;broken=0;lucky=randFloat()<.10;phase=lucky?'shatter':'preview';clock=.4;flash=-1;wrong=-1;
    motion='intro';motionTime=0;actor.hidden=!lucky;
    msg.textContent=lucky?'Meowl rompe i vetri fragili!':'Memorizza le luci';render();
    if(lucky){const first=pointFor(0,1-path[0]);const opposite=pointFor(0,path[0]);from={x:(first.x+opposite.x)/2,y:first.y+22};to=first;place(from,0,.92,0,1);}
  };
  const shatterStep=dt=>{
    motionTime+=dt;
    const depth=1-Math.min(broken,path.length-1)*.025;
    if(motion==='intro'){
      place(from,0,.92+.08*Math.min(1,motionTime/INTRO));
      if(motionTime>=INTRO)beginJump();
    }else if(motion==='jump'){
      const t=Math.min(1,motionTime/JUMP),ease=t*t*(3-2*t);
      place(mix(from,to,ease),Math.sin(t*Math.PI)*44,depth,Math.sin(t*Math.PI*2)*8);
      if(t>=1){
        from=to;broken++;motion='land';motionTime=0;
        playGlassBreakSfx();render();
        place(from,0,depth*.88);
      }
    }else if(motion==='land'){
      const t=Math.min(1,motionTime/LAND);
      place(from,Math.sin(t*Math.PI)*7,depth*(.88+.12*t));
      if(t>=1){
        if(broken<path.length)beginJump();
        else{motion='exit';motionTime=0;to=pointFor(path.length-1,path[path.length-1]);}
      }
    }else if(motion==='exit'){
      const t=Math.min(1,motionTime/EXIT);
      place(mix(from,to,t),Math.sin(t*Math.PI)*33,depth,0,Math.min(1,(1-t)*5));
      if(t>=1){actor.hidden=true;phase='choose';msg.textContent='Percorso fortunato!';render();playChord([523,659,784],.17,.045);}
    }
  };
  const reset=()=>{score=0;level=1;lives=3;completed=false;newPath();};
  const choose=side=>{
    if(phase!=='choose'||!stage.isConnected||stage.dataset.paused==='1')return;
    if(lucky&&path[step]!==side)return;
    if(path[step]===side){step++;score+=10;ctx.onScore(score);if(score>Number(bestEl.textContent))bestEl.textContent=score;playTone(420+step*55,.09,'sine',.04);if(step===path.length){phase='clear';clock=1.1;msg.textContent='Percorso completato!';playChord([523,659,784],.18,.06);}else msg.textContent='Scegli il prossimo pannello';}
    else{lives--;wrong=step;wrongSide=side;phase='wrong';clock=.7;msg.textContent=lives?'Cristallo fragile! Riprova':'Energia esaurita';playTone(150,.12,'triangle',.05);}
    render();
  };
  const key=e=>{if(e.repeat||!stage.isConnected||stage.dataset.paused==='1'||e.target?.closest?.('input,textarea,select'))return;if(e.code==='ArrowLeft'||e.code==='KeyA'){e.preventDefault();choose(0);}else if(e.code==='ArrowRight'||e.code==='KeyD'){e.preventDefault();choose(1);}};
  const onPanel=e=>{const panel=e.target.closest?.('[data-gb-side]');if(panel&&Number(panel.dataset.gbRow)===step)choose(Number(panel.dataset.gbSide));};
  bridge.addEventListener('click',onPanel);
  start.addEventListener('click',reset);window.addEventListener('keydown',key);render();
  const loop=create120Loop(dt=>{
    if(phase==='shatter'){shatterStep(dt);return;}
    if(!['preview','wrong','clear'].includes(phase))return;clock-=dt;if(clock>0)return;
    if(phase==='preview'){flash++;if(flash>=path.length){phase='choose';flash=-1;msg.textContent='Ora ricorda il percorso';}else{clock=Math.max(.31,.77-level*.055);playTone(330+flash*20,.06,'sine',.026);}}
    else if(phase==='clear'){level++;newPath();return;}
    else if(lives===0){phase='over';msg.textContent=`Risultato: ${score} pt`;if(!completed){completed=true;ctx.onScore(score);ctx.onGameComplete?.();}}
    else{phase='choose';msg.textContent='Riprova il pannello';}
    render();
  },stage);
  return()=>{loop();bridge.removeEventListener('click',onPanel);start.removeEventListener('click',reset);window.removeEventListener('keydown',key);};
}
