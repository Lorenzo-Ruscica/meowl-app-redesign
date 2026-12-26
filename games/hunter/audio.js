import { isSoundMuted } from '../../game-kit/audio.js';
export function createHunterAudio(stage,playTone,readWeather) {
  // Crisp rifle + slow-mo + breath + heartbeat + bolt-action Web Audio SFX
  let htAudio = null;
  let noiseBuf = null;
  const getAudio = () => {
    if(isSoundMuted()||stage.dataset.paused==='1'||!stage.isConnected)return null;
    try {
      if (!htAudio) htAudio = new (window.AudioContext || window.webkitAudioContext)();
      if (htAudio.state === 'suspended') htAudio.resume();
      return htAudio;
    } catch { return null; }
  };
  const getNoiseBuffer = (ac) => {
    if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
    const len = Math.floor(ac.sampleRate * 0.45);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  };
  let ambient=null,ambientTimer=null;
  const startAmbient=()=>{
    if(ambient || isSoundMuted())return;
    const ac=getAudio();if(!ac)return;
    try{
      const buf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate), data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      const src=ac.createBufferSource(), low=ac.createBiquadFilter(), rain=ac.createBiquadFilter(), windGain=ac.createGain(), rainGain=ac.createGain();
      src.buffer=buf;src.loop=true;low.type='lowpass';low.frequency.value=290;rain.type='bandpass';rain.frequency.value=3200;rain.Q.value=.55;
      src.connect(low);low.connect(windGain);windGain.connect(ac.destination);src.connect(rain);rain.connect(rainGain);rainGain.connect(ac.destination);
      windGain.gain.value=0;rainGain.gain.value=0;src.start();
      ambient=src;
      const update=()=>{
        const {over,wind,weather}=readWeather();
        const silent=isSoundMuted()||!stage.isConnected||stage.dataset.paused==='1'||document.hidden||over;
        const now=ac.currentTime;
        windGain.gain.setTargetAtTime(silent?0:(.045+Math.abs(wind)*.009)*(1+.23*Math.sin(now*1.1)),now,.18);
        rainGain.gain.setTargetAtTime(silent||weather!=='rain'?0:.11,now,.18);
      };
      update();ambientTimer=setInterval(update,240);
    }catch{}
  };
  const playRifleShot = () => {
    const ac = getAudio();
    if (!ac) { playTone(140, 0.16, 'triangle', 0.09); return; }
    try {
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = getNoiseBuffer(ac);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, now);
      bp.frequency.exponentialRampToValueAtTime(340, now + 0.28);
      bp.Q.value = 0.75;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.31, now);
      g.gain.exponentialRampToValueAtTime(.065,now+.035);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      src.connect(bp); bp.connect(g); g.connect(ac.destination);
      src.start(now); src.stop(now + 0.36);

      const osc = ac.createOscillator();
      const og = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      og.gain.setValueAtTime(0.2, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(og); og.connect(ac.destination);
      osc.start(now); osc.stop(now + 0.19);
    } catch {}
  };
  const playBreathSfx = (inhale) => {
    const ac = getAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = getNoiseBuffer(ac);
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(inhale ? 480 : 620, now);
      bp.frequency.exponentialRampToValueAtTime(inhale ? 920 : 280, now + 0.24);
      bp.Q.value = 1.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(bp); bp.connect(g); g.connect(ac.destination);
      src.start(now); src.stop(now + 0.3);
    } catch {}
  };
  const playHeartbeat = () => {
    const ac = getAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const thump = (t, freq, amp) => {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(34, t + 0.1);
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + 0.12);
      };
      thump(now, 74, 0.085);
      thump(now + 0.14, 60, 0.055);
    } catch {}
  };
  const playSlowMoDrop = () => {
    playTone(125, 0.36, 'sine', 0.075);
    setTimeout(() => playTone(76, 0.46, 'sine', 0.065), 75);
  };
  const playBoltReload = () => {
    playTone(540, 0.04, 'triangle', 0.04);
    setTimeout(() => playTone(360, 0.055, 'triangle', 0.048), 95);
    setTimeout(() => playTone(660, 0.05, 'triangle', 0.042), 210);
  };

  function stopAmbient(){clearInterval(ambientTimer);try{ambient?.stop();}catch{}}
  function closeAudio(){if(htAudio){try{htAudio.close();}catch{} htAudio=null;}}
  return {startAmbient,playRifleShot,playBreathSfx,playHeartbeat,playSlowMoDrop,playBoltReload,stopAmbient,closeAudio};
}
