// Catalog and dispatcher: actual gameplay is in public/games/.
import { mountSportsGame } from './sports-games.js';
import { create120Loop, randFloat } from './game-kit/engine.js';
import { playTone, playChord, playLaserWipeSfx, playShieldShimmerSfx } from './game-kit/audio.js';
import { getHiDpi2d, bindCompactGameHud } from './game-kit/graphics.js';
export { isSoundMuted, toggleSoundMuted } from './game-kit/audio.js';
export { getHiDpi2d } from './game-kit/graphics.js';
import { mountBlockBlast } from './games/blockblast.js';
import { mountFlappy } from './games/flappy.js';
import { mount2048 } from './games/2048.js';
import { mountF1Reflex } from './games/f1.js';
import { mountStack } from './games/stack.js';
import { mountWordle } from './games/wordle.js';
import { mountSimon } from './games/simon.js';
import { mountGlassBridge } from './games/glass-bridge.js';

export { GAMES_CATALOG } from "./game-catalog.js";

function mountGameInternal(gameId, stageEl, ctx) {
  switch (gameId) {
    case 'glassbridge': return mountGlassBridge(stageEl, ctx);
    case 'blockblast': return mountBlockBlast(stageEl, ctx);
    case 'flappy': return mountFlappy(stageEl, ctx);
    case '2048': return mount2048(stageEl, ctx);
    case 'f1': return mountF1Reflex(stageEl, ctx);
    case 'stack': return mountStack(stageEl, ctx);
    case 'wordle': return mountWordle(stageEl, ctx);
    case 'simon': return mountSimon(stageEl, ctx);
    default: {
      const cleanup = mountSportsGame(gameId, stageEl, ctx, { create120Loop: (fn) => create120Loop(fn, stageEl), playTone, playChord, playLaserWipeSfx, playShieldShimmerSfx, randFloat, getHiDpi2d });
      return typeof cleanup === 'function' ? cleanup : () => {};
    }
  }
}

export function mountGame(gameId, stageEl, ctx) {
  const cleanup=mountGameInternal(gameId,stageEl,ctx);
  const disconnectHud=bindCompactGameHud(stageEl);
  const hint=stageEl.querySelector('.gm-hint');
  const canvas=stageEl.querySelector('canvas');
  if(hint&&canvas&&!canvas.getAttribute('aria-label'))canvas.setAttribute('aria-label',hint.textContent);
  return ()=>{disconnectHud();cleanup?.();};
}
