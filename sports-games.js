import { mountBasket } from './games/basket.js';
import { mountPenalty } from './games/penalty.js';
import { mountGolf } from './games/golf.js';
import { mountHockey } from './games/air-hockey.js';
import { mountJuggle } from './games/juggle.js';
import { mountMeteorDodge } from './games/meteor-dodge.js';
import { mountTennis } from './games/tennis.js';
import { mountArchery } from './games/archery.js';
import { mountSkeet } from './games/skeet.js';
import { mountHunter } from './games/hunter.js';
import { mountPong } from './games/pong.js';
import { mountBoxing } from './games/boxing.js';

export { drawPowerupBadge, getHiDpi2d, getCanvasPoint } from './game-kit/graphics.js';

export { SPORTS_CATALOG } from "./game-catalog.js";

export function mountSportsGame(gameId, stageEl, ctx, helpers) {
  switch (gameId) {
    case 'basket': return mountBasket(stageEl, ctx, helpers);
    case 'penalty': return mountPenalty(stageEl, ctx, helpers);
    case 'golf': return mountGolf(stageEl, ctx, helpers);
    case 'hockey': return mountHockey(stageEl, ctx, helpers);
    case 'juggle': return mountJuggle(stageEl, ctx, helpers);
    case 'dodge': return mountMeteorDodge(stageEl, ctx, helpers);
    case 'tennis': return mountTennis(stageEl, ctx, helpers);
    case 'archery': return mountArchery(stageEl, ctx, helpers);
    case 'skeet': return mountSkeet(stageEl, ctx, helpers);
    case 'hunter': return mountHunter(stageEl, ctx, helpers);
    case 'pong': return mountPong(stageEl, ctx, helpers);
    case 'boxing': return mountBoxing(stageEl, ctx, helpers);
    default: return null;
  }
}
