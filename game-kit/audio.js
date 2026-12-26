// ---- Smooth Warm Web Audio Synth (Low-pass filtered marimba/glass chimes) ----
let audioCtx = null;
let soundMuted = localStorage.getItem('meowl_sfx_muted_v1') === '1';

export function isSoundMuted() { return soundMuted; }
export function setSoundMuted(value) {
  soundMuted = Boolean(value);
  try { localStorage.setItem('meowl_sfx_muted_v1', soundMuted ? '1' : '0'); } catch {}
  return soundMuted;
}
export function toggleSoundMuted() {return setSoundMuted(!soundMuted);}

export function playTone(freq = 440, dur = 0.12, type = 'sine', vol = 0.065) {
  if (soundMuted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    // Always keep waveforms smooth & warm (replace harsh sawtooth with mellow triangle)
    osc.type = type === 'sawtooth' || type === 'square' ? 'triangle' : type;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + Math.max(0.05, dur));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + Math.max(0.06, dur) + 0.02);
  } catch {}
}

export function playChord(freqs, dur = 0.22, vol = 0.045) {
  freqs.forEach((f, idx) => {
    setTimeout(() => playTone(f, dur, 'sine', vol), idx * 42);
  });
}

function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function playLaserWipeSfx() {
  if (soundMuted) return;
  try {
    const ac = ensureAudioCtx();
    const now = ac.currentTime;

    // 1. Primary sci-fi laser beam sweep through resonant bandpass
    const beam = ac.createOscillator();
    const bp = ac.createBiquadFilter();
    const beamGain = ac.createGain();
    beam.type = 'sawtooth';
    beam.frequency.setValueAtTime(2100, now);
    beam.frequency.exponentialRampToValueAtTime(220, now + 0.42);
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(5.5, now);
    bp.frequency.setValueAtTime(2800, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.42);
    beamGain.gain.setValueAtTime(0.0001, now);
    beamGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    beamGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.45);
    beam.connect(bp); bp.connect(beamGain); beamGain.connect(ac.destination);
    beam.start(now); beam.stop(now + 0.48);

    // 2. High harmonic zap layer
    const zap = ac.createOscillator();
    const zapGain = ac.createGain();
    zap.type = 'triangle';
    zap.frequency.setValueAtTime(3400, now);
    zap.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    zapGain.gain.setValueAtTime(0.0001, now);
    zapGain.gain.linearRampToValueAtTime(0.075, now + 0.01);
    zapGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.30);
    zap.connect(zapGain); zapGain.connect(ac.destination);
    zap.start(now); zap.stop(now + 0.32);

    // 3. Punchy sub-bass pulse
    const sub = ac.createOscillator();
    const subGain = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.24);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.26);
    sub.connect(subGain); subGain.connect(ac.destination);
    sub.start(now); sub.stop(now + 0.28);
  } catch {}
}

export function playShieldShimmerSfx() {
  if (soundMuted) return;
  try {
    const ac = ensureAudioCtx();
    const now = ac.currentTime;

    const shelf = ac.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.setValueAtTime(2200, now);
    shelf.gain.setValueAtTime(4, now);
    shelf.connect(ac.destination);

    // Soft warm aura swell (A4 + E5)
    [440, 659.25].forEach((freq) => {
      const aura = ac.createOscillator();
      const ag = ac.createGain();
      aura.type = 'sine';
      aura.frequency.setValueAtTime(freq, now);
      ag.gain.setValueAtTime(0.0001, now);
      ag.gain.linearRampToValueAtTime(0.04, now + 0.08);
      ag.gain.exponentialRampToValueAtTime(0.0006, now + 0.56);
      aura.connect(ag); ag.connect(shelf);
      aura.start(now); aura.stop(now + 0.58);
    });

    // Staggered sparkling crystalline chimes
    const chimes = [880, 1174.66, 1567.98, 2093, 2637.02];
    chimes.forEach((freq, idx) => {
      const t0 = now + idx * 0.042;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.068 - idx * 0.008, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.44);
      osc.connect(g); g.connect(shelf);
      osc.start(t0); osc.stop(t0 + 0.46);
    });
  } catch {}
}

// Dry modern UI-style impact; no sustained notes or reverberation.
export function playPongClick(freq=720, length=.038, volume=.05) {
  if(soundMuted)return;
  try {
    const ac=ensureAudioCtx(), now=ac.currentTime;
    const osc=ac.createOscillator(), gain=ac.createGain(), filter=ac.createBiquadFilter();
    osc.type='triangle';osc.frequency.setValueAtTime(freq,now);
    osc.frequency.exponentialRampToValueAtTime(freq*.6,now+length);
    filter.type='lowpass';filter.frequency.setValueAtTime(4600,now);
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(volume,now+.002);
    gain.gain.exponentialRampToValueAtTime(.0001,now+length);
    osc.connect(filter);filter.connect(gain);gain.connect(ac.destination);osc.start(now);osc.stop(now+length+.004);
  }catch{}
}

// Short, dry glass crack followed by a scatter of bright resonant fragments.
export function playGlassBreakSfx() {
  if(soundMuted)return;
  try {
    const ac=ensureAudioCtx(),now=ac.currentTime;
    const buffer=ac.createBuffer(1,Math.ceil(ac.sampleRate*.34),ac.sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){
      const t=i/ac.sampleRate;
      const envelope=Math.exp(-t*45)+.28*Math.exp(-Math.abs(t-.075)*42)+.12*Math.exp(-Math.abs(t-.16)*34);
      data[i]=(Math.random()*2-1)*envelope;
    }
    const noise=ac.createBufferSource(),hp=ac.createBiquadFilter(),gain=ac.createGain();
    noise.buffer=buffer;hp.type='highpass';hp.frequency.value=2300;gain.gain.value=.18;
    noise.connect(hp);hp.connect(gain);gain.connect(ac.destination);noise.start(now);
    [2450,3630,4820,6170].forEach((freq,i)=>{
      const osc=ac.createOscillator(),g=ac.createGain(),at=now+i*.027;
      osc.type='sine';osc.frequency.setValueAtTime(freq,at);g.gain.setValueAtTime(.035/(1+i*.35),at);
      g.gain.exponentialRampToValueAtTime(.0001,at+.19);
      osc.connect(g);g.connect(ac.destination);osc.start(at);osc.stop(at+.20);
    });
  }catch{}
}
