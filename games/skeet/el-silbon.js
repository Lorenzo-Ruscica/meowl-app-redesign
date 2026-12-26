import { isSoundMuted } from '../../game-kit/audio.js';
import { createSilbonArt } from './el-silbon-art.js';

const WHISTLE_URL='./audio/el-silbon-whistle.mp3';
// Measured duration of the bundled MP3, used when muted/offline or metadata is unavailable.
export const SILBON_WHISTLE_SECONDS=3.004082;
const REVEAL_SECONDS=1.2;
const MAX_HP=24;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

export function createSilbonFight(g,stage,rand,onWin,onLose,onFire=()=>{}){
  const art=createSilbonArt(g);
  let mode='off',t=0,hp=MAX_HP,lives=3,px=170,aim={x:170,y:100},bossX=170,attacks=[],clock=0,shot=0,reload=0,flash=0,whistle=null,whistleTimer=0,invuln=0;
  let left=false,right=false,drag=null,inputType='mouse',motion=0,walking=0,throwPose=0,attackCount=0,movePhase=0;
  let introDuration=SILBON_WHISTLE_SECONDS,audioStarted=false,pausedAudio=false;
  const paused=()=>stage.dataset.paused==='1'||!stage.isConnected;
  function playWhistle(intro=false){
    if(isSoundMuted()||typeof Audio==='undefined')return;
    if(!whistle){
      whistle=new Audio(WHISTLE_URL);whistle.volume=.75;whistle.preload='auto';
    }
    try{
      whistle.currentTime=0;
      const promise=whistle.play();
      if(intro){
        audioStarted=true;
        promise?.catch(()=>{audioStarted=false;});
      }else promise?.catch(()=>{});
    }catch{audioStarted=false;}
  }
  function clearInput(){left=false;right=false;drag=null;motion=0;}
  const observer=typeof MutationObserver!=='undefined'?new MutationObserver(()=>{
    if(paused()){
      clearInput();pausedAudio=Boolean(whistle&&!whistle.paused&&!whistle.ended);
      whistle?.pause();
    }else if(pausedAudio&&mode!=='off'&&!isSoundMuted()){
      pausedAudio=false;whistle?.play()?.catch(()=>{});
    }
  }):null;
  observer?.observe(stage,{attributes:true,attributeFilter:['data-paused']});
  const stop=()=>{mode='off';attacks=[];clearInput();whistle?.pause();pausedAudio=false;};
  function title(alpha=1){
    g.save();g.globalAlpha=alpha;g.fillStyle='#ded9d1';g.font='600 25px "Space Grotesk",sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText('EL SILBÓN',170,209);g.restore();
  }
  const start=(pointerType='mouse')=>{
    mode='intro';t=0;hp=MAX_HP;lives=3;px=170;bossX=170;attacks=[];clock=1.4;reload=0;shot=0;flash=0;invuln=0;whistleTimer=1;throwPose=0;walking=0;attackCount=0;movePhase=0;
    clearInput();inputType=pointerType==='touch'||pointerType==='pen'?'touch':'mouse';audioStarted=false;introDuration=SILBON_WHISTLE_SECONDS;
    g.fillStyle='#000';g.fillRect(0,0,340,420);title();playWhistle(true);
  };
  function move(p){aim={x:p.x,y:p.y};}
  function fire(p){
    move(p);
    if(mode!=='fight'||paused()||reload>0)return false;
    reload=.34;shot=.13;onFire();
    const target=attacks.find(a=>!a.warning&&Math.hypot(a.x-p.x,a.y-p.y)<(a.bag?26:18));if(target){target.dead=true;return true;}
    if(Math.abs(p.x-bossX)<43&&p.y>50&&p.y<250){hp--;flash=.13;if(hp<=0){mode='victory';t=0;attacks=[];whistle?.pause();clearInput();}}
    return true;
  }
  function pointerDown(p,e={}){
    if(paused()||mode!=='fight')return;
    inputType=e.pointerType==='touch'||e.pointerType==='pen'?'touch':'mouse';
    if(inputType==='touch'){
      if(drag)return;
      drag={id:e.pointerId,x:p.x,y:p.y,base:px,moved:false};
    }else if(e.button===undefined||e.button===0)fire(p);
  }
  function pointerMove(p,e={}){
    if(paused()||mode!=='fight')return;
    if(e.pointerType==='touch'||e.pointerType==='pen'){
      if(!drag||drag.id!==e.pointerId)return;
      if(Math.hypot(p.x-drag.x,p.y-drag.y)>7)drag.moved=true;
      if(drag.moved){const dest=clamp(drag.base+p.x-drag.x,24,316);motion=clamp((dest-px)/6,-1,1);px=dest;}
    }else{inputType='mouse';move(p);}
  }
  function pointerUp(p,e={}){
    if(!drag||drag.id!==e.pointerId)return;
    const wasDrag=drag.moved||Math.hypot(p.x-drag.x,p.y-drag.y)>7;
    drag=null;
    if(!wasDrag)fire(p);
  }
  function keyDown(e){
    if(mode!=='fight'||paused())return;
    const code=e.code||String(e.key).toLowerCase();
    if(code==='KeyA'||code==='a'){left=true;inputType='mouse';e.preventDefault?.();}
    if(code==='KeyD'||code==='d'){right=true;inputType='mouse';e.preventDefault?.();}
  }
  function keyUp(e){
    const code=e.code||String(e.key).toLowerCase();
    if(code==='KeyA'||code==='a')left=false;if(code==='KeyD'||code==='d')right=false;
  }
  const phaseNumber=()=>hp>16?1:hp>8?2:3;
  function spawn(){
    const phase=phaseNumber(), pattern=attackCount++%3;
    const bag=pattern===1, warning=phase===3?.48:.65;
    const targets=phase===1||bag?[px]:pattern===0?[px-53,px,px+53]:[px-85,px+85];
    for(const target of targets)attacks.push({x:bossX,y:206,target:clamp(target,24,316),warning,warningMax:warning,bag,split:bag&&phase>1,vy:bag?142:190+phase*18,vx:0,rot:0,dead:false});
    throwPose=0;
  }
  function step(dt){
    if(mode==='off'||paused())return;
    t+=dt;
    if(mode==='intro'){
      const d=Number(whistle?.duration);if(Number.isFinite(d)&&d>0)introDuration=d;
      // Use the actual audio end when playback is available, otherwise the measured MP3 duration.
      const audioInProgress=audioStarted&&Number.isFinite(whistle?.currentTime)&&!whistle.ended&&!whistle.paused&&whistle.currentTime<introDuration-.025;
      if((audioStarted&&whistle?.ended)||(t>=introDuration&&(!audioInProgress||t>=introDuration+2))){mode='reveal';t=0;}
    }else if(mode==='reveal'){
      if(t>=REVEAL_SECONDS){mode='fight';t=0;whistleTimer=7;}
    }else if(mode==='fight'){
      const direction=Number(right)-Number(left);
      if(direction){px=clamp(px+direction*230*dt,24,316);motion=direction;}
      else if(!drag)motion*=Math.max(0,1-dt*10);
      walking+=dt*(Math.abs(motion)>.05?1:.15);
      movePhase+=dt*(.85+phaseNumber()*.16);bossX=170+Math.sin(movePhase)*77;clock-=dt;reload=Math.max(0,reload-dt);shot=Math.max(0,shot-dt);flash=Math.max(0,flash-dt);invuln=Math.max(0,invuln-dt);
      whistleTimer-=dt;if(whistleTimer<=0){playWhistle();whistleTimer=7+rand()*2;}
      if(clock<=0){spawn();clock=[0,1.35,1.05,.82][phaseNumber()];}
      throwPose=0;
      const fragments=[];
      for(const a of attacks){
        if(a.dead)continue;
        if(a.warning>0){a.warning-=dt;throwPose=Math.max(throwPose,clamp(1-a.warning/(a.warningMax||.58),0,1));if(a.warning<=0)a.vx=(a.target-a.x)*a.vy/180;continue;}
        a.x+=a.vx*dt;a.y+=a.vy*dt;a.rot+=dt*5;
        if(a.split&&a.y>=292){a.dead=true;for(const dx of [-92,0,92])fragments.push({x:a.x,y:a.y,target:clamp(a.x+dx*.5,24,316),warning:0,bag:false,vy:245,vx:dx,rot:a.rot,dead:false});continue;}
        if(a.y>=365&&a.y<=405&&Math.abs(a.x-px)<(a.bag?32:22)&&invuln<=0){a.dead=true;lives--;invuln=.9;if(lives<=0){mode='defeat';t=0;attacks=[];whistle?.pause();clearInput();break;}}
      }
      attacks=attacks.filter(a=>!a.dead&&a.y<450);if(mode==='fight')attacks.push(...fragments);
    }else if(t>2){const win=mode==='victory';stop();win?onWin():onLose();}
  }

  const drawAttack=a=>{
    g.save();
    if(a.warning>0){
      const p=1-a.warning/(a.warningMax||.58);g.strokeStyle='rgba(236,141,134,'+(.35+p*.5)+')';g.lineWidth=1.5;g.setLineDash([4,5]);g.beginPath();g.moveTo(a.x,a.y);g.lineTo(a.target,387);g.stroke();g.setLineDash([]);g.fillStyle='#ff777733';g.beginPath();g.ellipse(a.target,392,a.bag?31:20,9,0,0,Math.PI*2);g.fill();g.strokeStyle='#ee9589';g.stroke();
    }else{
      g.translate(a.x,a.y);g.rotate(a.rot);
      if(a.bag){
        g.fillStyle='#776451';g.beginPath();g.ellipse(0,2,15,20,0,0,Math.PI*2);g.fill();g.strokeStyle='#c2a887';g.lineWidth=1.4;g.stroke();g.fillStyle='#a18d6f';g.fillRect(-6,-18,12,8);g.strokeStyle='#33272a';g.beginPath();g.moveTo(-9,-12);g.lineTo(9,-12);g.stroke();
        g.strokeStyle='#d5bc86';for(let i=0;i<5;i++){g.beginPath();g.moveTo(-8+i*3,0);g.lineTo(-7+i*3,3);g.stroke();}
      }else{
        g.strokeStyle='#ddd3bc';g.lineCap='round';g.lineWidth=6;g.beginPath();g.moveTo(-12,0);g.lineTo(12,0);g.stroke();g.fillStyle='#e7e2ca';for(const x of [-12,12])for(const y of [-3,3]){g.beginPath();g.arc(x,y,4.5,0,Math.PI*2);g.fill();}
      }
    }g.restore();
  };
  function draw(){
    if(mode==='off')return;
    if(mode==='intro'){g.fillStyle='#000';g.fillRect(0,0,340,420);title();return;}
    art.room(t);
    art.silbon(bossX,192,t,{hurt:flash>0,throwing:throwPose,walk:mode==='fight'?1:0});
    for(const a of attacks)drawAttack(a);
    art.player(px,382,walking,aim,{motion,shot,reload,invuln});
    g.textAlign='center';g.font='700 11px "Space Grotesk",sans-serif';g.fillStyle='#e2d7cd';g.fillText('EL SILBÓN · FASE '+phaseNumber()+'/3',170,18);
    g.fillStyle='#131b2b';g.beginPath();g.roundRect(51,25,238,8,4);g.fill();
    if(hp>0){g.fillStyle='#d88e82';g.beginPath();g.roundRect(52,26,236*Math.max(0,hp/MAX_HP),6,3);g.fill();}
    for(let i=0;i<3;i++){g.fillStyle=i<lives?'#e1a18b':'#41424c';g.beginPath();g.arc(20+i*13,18,4,0,Math.PI*2);g.fill();}
    g.fillStyle='#cbd1d9';g.font='600 10px "Space Grotesk",sans-serif';
    g.fillText(inputType==='touch'?'TRASCINA PER MUOVERTI  ·  TOCCA PER SPARARE':'A / D  ·  MIRA E CLICCA',170,414);
    if(mode==='fight'&&aim.y<365){g.strokeStyle='#dce2ed';g.lineWidth=1.2;g.beginPath();g.arc(aim.x,aim.y,10,0,Math.PI*2);g.stroke();g.beginPath();g.moveTo(aim.x-4,aim.y);g.lineTo(aim.x+4,aim.y);g.moveTo(aim.x,aim.y-4);g.lineTo(aim.x,aim.y+4);g.stroke();}
    if(mode==='reveal'){const a=1-clamp(t/REVEAL_SECONDS,0,1);g.fillStyle='rgba(0,0,0,'+a+')';g.fillRect(0,0,340,420);title(a);}
    if(mode==='victory'||mode==='defeat'){g.fillStyle='#090c15cf';g.fillRect(0,0,340,420);g.fillStyle=mode==='victory'?'#f8db93':'#d6a49c';g.font='800 24px "Space Grotesk",sans-serif';g.fillText(mode==='victory'?'EL SILBON SCONFITTO':'IL FISCHIO SI SPEGNE',170,205);g.font='700 14px "Space Grotesk",sans-serif';g.fillText(mode==='victory'?'+25 punti · run completata':'Partita terminata',170,233);}
  }
  return {start,stop,move,fire,step,draw,pointerDown,pointerMove,pointerUp,keyDown,keyUp,clearInput,get active(){return mode!=='off';},get phase(){return mode;},get playerX(){return px;},dispose(){stop();observer?.disconnect();}};
}
