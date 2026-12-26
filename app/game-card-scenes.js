// Original, lightweight decorative mini-scenes. No canvas or gameplay loops in the hub.
const shape = (name, x, y, extra = '') => '<i class="' + name + '" style="--x:' + x + '%;--y:' + y + '%' + (extra ? ';' + extra : '') + '"></i>';
const many = (name, coords) => coords.map(([x,y,e])=>shape(name,x,y,e)).join('');
const tile = (n,x,y) => '<i class="sc-tile" style="--x:'+x+'%;--y:'+y+'%">'+n+'</i>';
const scenes = {
  blockblast: () => many('sc-square',[[48,69],[61,69],[74,69],[87,69],[61,84],[74,84],[87,84],[87,54]]) + shape('sc-falling',66,5),
  flappy: () => shape('sc-cloud',50,20)+shape('sc-cloud',84,40)+shape('sc-pipe',80,0)+shape('sc-pipe bottom',80,65)+shape('sc-bird',54,49),
  '2048': () => tile(2,52,32)+tile(4,70,32)+tile(8,88,32)+tile(16,52,60)+tile(32,70,60)+tile(64,88,60)+shape('sc-spark',78,44),
  f1: () => shape('sc-road',78,0)+shape('sc-stripe',61,0)+shape('sc-stripe second',88,0)+shape('sc-car',72,65)+many('sc-light',[[63,12,'--d:0s'],[73,12,'--d:.35s'],[83,12,'--d:.7s']]),
  stack: () => many('sc-slab',[[75,85],[74,74],[72,63],[75,52],[76,41]])+shape('sc-moving-slab',74,29)+shape('sc-spark',65,38),
  wordle: () => tile('M',53,36)+tile('E',67,36)+tile('O',81,36)+tile('W',95,36)+tile('L',60,65)+tile('A',74,65)+tile('Y',88,65),
  simon: () => many('sc-simon',[[62,32,'--c:#34d399;--d:0s'],[83,32,'--c:#fbbf24;--d:.5s'],[62,65,'--c:#60a5fa;--d:1s'],[83,65,'--c:#f87171;--d:1.5s']]),
  basket: () => shape('sc-court',82,74)+shape('sc-backboard',88,22)+shape('sc-hoop',80,42)+shape('sc-net',80,48)+shape('sc-basketball',48,72),
  penalty: () => shape('sc-goal',75,18)+shape('sc-keeper',76,44)+shape('sc-football kick',54,82)+shape('sc-pitch',76,83),
  golf: () => shape('sc-hill',72,75)+shape('sc-hill far',85,57)+shape('sc-flag',86,34)+shape('sc-hole',86,72)+shape('sc-golfball',51,72),
  hockey: () => shape('sc-rink',72,49)+shape('sc-mallet',81,26)+shape('sc-mallet blue',56,76)+shape('sc-puck',68,49),
  juggle: () => shape('sc-pitch',75,85)+shape('sc-football juggle',73,42)+shape('sc-boot',73,79)+shape('sc-spark',80,20),
  dodge: () => many('sc-meteor',[[52,5,'--d:0s'],[75,0,'--d:-1.2s'],[98,12,'--d:-2.2s']])+shape('sc-meowl-dodge',74,78)+many('sc-spark',[[52,46],[89,65],[68,18]]),
  tennis: () => shape('sc-tenniscourt',73,50)+shape('sc-tennisnet',73,50)+shape('sc-racket',53,72)+shape('sc-tennisball',71,34),
  archery: () => shape('sc-target',84,48)+shape('sc-arrow',46,48)+shape('sc-bow',51,46),
  skeet: () => shape('sc-hill far',80,79)+shape('sc-hill',65,90)+shape('sc-clay',55,58)+shape('sc-spark',84,22),
  hunter: () => shape('sc-hill far',81,68)+many('sc-tree',[[52,71],[94,62],[68,80]])+shape('sc-scope',78,43),
  pong: () => many('sc-brick',[[56,25],[74,25],[92,25],[65,43],[83,43]])+shape('sc-pongball',55,79)+shape('sc-paddle',73,91)+shape('sc-spark',87,17),
  boxing: () => shape('sc-ring',76,57)+shape('sc-glove',55,48)+shape('sc-glove other',92,54)+shape('sc-spark',74,44),
  glassbridge: () => many('sc-glass',[[66,78],[85,78],[68,59],[83,59],[71,43],[81,43],[73,30],[80,30]])+shape('sc-spark',79,33)
};
export function getGameCardScene(id) {
  return scenes[id] ? '<div aria-hidden="true" class="gcard-fx game-scene scene-'+id+'">'+scenes[id]()+'</div>' : '';
}
