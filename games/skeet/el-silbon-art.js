// Art only: independent canvas primitives so gameplay and controls stay untouched.
const TAU=Math.PI*2;
function poly(g,points,fill,stroke,width=1){
  g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath();g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
function line(g,points,color,width=1){
  g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.stroke();
}
function oval(g,x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill();}
function grad(g,x,y,x2,y2,stops){const p=g.createLinearGradient(x,y,x2,y2);for(const [a,b] of stops)p.addColorStop(a,b);return p;}

export function createSilbonArt(g){
  const sky=grad(g,0,0,0,333,[[0,'#090d22'],[.42,'#252044'],[.75,'#794356'],[.88,'#9b6158'],[1,'#202935']]);
  const ground=grad(g,0,290,0,420,[[0,'#19232c'],[1,'#090e19']]);
  const moonGlow=g.createRadialGradient(253,95,9,253,95,70);moonGlow.addColorStop(0,'#ecd3a64b');moonGlow.addColorStop(1,'#d3a6a600');
  const fog=grad(g,0,242,0,345,[[0,'#bab5ba00'],[.55,'#a9a7c12b'],[1,'#a9a7c100']]);
  const stars=Array.from({length:42},(_,i)=>({x:(i*97.13)%340,y:14+(i*47.7)%168,r:.4+(i%3)*.25}));
  function palm(x,y,h,t,shade){
    g.save();g.translate(x,y);const bend=Math.sin(t*.6+x)*3;
    line(g,[[0,0],[1,-h*.5],[bend,-h]],shade,Math.max(1.7,h*.038));
    for(let i=0;i<8;i++){
      const a=i/8*TAU;const ex=bend+Math.cos(a)*h*.33, ey=-h+Math.sin(a)*h*.19;
      g.strokeStyle=shade;g.lineWidth=1.5;g.beginPath();g.moveTo(bend,-h);g.quadraticCurveTo((ex+bend)/2,-h-9,ex,ey);g.stroke();
      for(let j=2;j<=5;j++){let f=j/5,xx=bend+(ex-bend)*f,yy=-h+(ey+h)*f-4*Math.sin(f*Math.PI);line(g,[[xx,yy],[xx+Math.cos(a+.9)*h*.10*(1-f*.6),yy+Math.sin(a+.9)*h*.1]],shade,.9);line(g,[[xx,yy],[xx+Math.cos(a-.9)*h*.10*(1-f*.6),yy+Math.sin(a-.9)*h*.1]],shade,.9);}
    }g.restore();
  }
  function room(t){
    g.fillStyle=sky;g.fillRect(0,0,340,420);
    for(const s of stars)oval(g,s.x,s.y,s.r,s.r,'#d1d2e555');
    g.fillStyle=moonGlow;g.fillRect(176,25,154,150);oval(g,253,95,24,24,'#dbc5a1');oval(g,262,87,20,20,'#a2919b44');
    // Layered drifting cloud banks, distant ridges and sparse tropical silhouettes.
    for(let i=0;i<5;i++){const x=((i*103+t*4)%480)-70;oval(g,x,98+i%3*32,71,13,'#1c1b3755');oval(g,x+32,105+i%3*32,60,10,'#191a3355');}
    for(let k=0;k<2;k++){
      g.fillStyle=k?'#202934':'#2e2a41';g.beginPath();g.moveTo(0,332);for(let x=0;x<=340;x+=10)g.lineTo(x,223+k*30+Math.sin(x*.021+k*1.8)*14+Math.sin(x*.052)*6);g.lineTo(340,332);g.fill();
    }
    for(const [x,h] of [[11,88],[56,64],[108,82],[241,86],[301,104],[336,62]])palm(x,290,h,t,'#111a28');
    g.fillStyle=ground;g.fillRect(0,292,340,128);
    // Moonlit dusty ground with shallow perspective and moving fog.
    g.strokeStyle='#9fa1bc12';g.lineWidth=1;for(let i=0;i<8;i++){const y=301+i*i*2.35;g.beginPath();g.moveTo(0,y);g.lineTo(340,y);g.stroke();}
    for(let i=0;i<8;i++){const x=i*56-25;line(g,[[170+(x-170)*.23,294],[x,420]],'#8496ab10');}
    g.fillStyle=fog;g.fillRect(0,242,340,106);
    for(let i=0;i<4;i++){const x=((t*10+i*128)%520)-95;oval(g,x,302+i%2*13,91,9,'#b4b1ce12');}
    for(let i=0;i<24;i++){const x=(i*67.3)%340,y=310+(i*31.7)%103;line(g,[[x,y],[x-3,y-5],[x+1,y]],'#35434e88',1);}
    // Edge vignette; the central playfield stays readable.
    const v=g.createRadialGradient(170,215,95,170,215,250);v.addColorStop(0,'#0000');v.addColorStop(1,'#03061291');g.fillStyle=v;g.fillRect(0,0,340,420);
  }

  function silbon(x,y,t,{hurt=false,throwing=0,walk=1}={}){
    g.save();g.translate(x,y);
    const gait=Math.sin(t*5)*6*walk,bob=Math.sin(t*5)*1.5,lean=Math.sin(t*1.7)*2;
    oval(g,0,51,49,7,'#05061165');g.translate(lean,bob);
    // Large burlap shoulder sack: asymmetric panels, sewn repairs and strong rim light.
    g.fillStyle=grad(g,-77,-90,-15,20,[[0,'#95806a'],[.52,'#605246'],[1,'#35313a']]);
    g.beginPath();g.moveTo(-14,-109);g.bezierCurveTo(-52,-120,-82,-80,-83,-37);g.bezierCurveTo(-91,10,-54,28,-27,4);g.bezierCurveTo(1,-16,3,-74,-14,-109);g.fill();
    g.strokeStyle='#c9a67c77';g.lineWidth=1.2;g.stroke();
    poly(g,[[-68,-47],[-46,-54],[-34,-31],[-63,-24]],'#83735f','#352f35');
    for(let i=0;i<6;i++)line(g,[[-67+i*5,-47-i*.9],[-64+i*5,-43-i*.9]],'#b9ab8c',.85);
    for(let i=0;i<6;i++)line(g,[[-65+i*5,-25-i*.7],[-62+i*5,-29-i*.7]],'#a4937d',.85);
    line(g,[[-19,-104],[-34,-98],[-31,-82]],'#b5a080',5);line(g,[[-18,-106],[-34,-99]],'#5a4739',1.8);
    // Hunched, skeletal legs: long bones, torn trousers, uneven footfalls.
    for(const [side,off] of [[-1,gait],[1,-gait]]){
      const hip=side*10,knee=side*18+off,foot=side*17-off;
      line(g,[[hip,-21],[knee,7],[foot,44]],'#302d34',12);
      line(g,[[knee,5],[foot,44]],side<0?'#aaa494':'#797a78',7);
      line(g,[[knee-2,8],[foot-2,39]],'#d2c2aa',1.4);
      poly(g,[[hip-8,-30],[hip+9,-29],[knee+7,2],[knee+3,11],[knee-2,5],[knee-8,8]],'#514247','#262431',1.1);
      oval(g,foot,44,5,4,'#a29b8d');poly(g,[[foot-5,41],[foot+5,43],[foot+13,48],[foot+10,52],[foot-8,50]],'#77736c','#b4a58c77');
    }
    // Thin torso, ribs and draped damaged cloth.
    poly(g,[[-22,-92],[14,-96],[28,-74],[21,-43],[14,-22],[-13,-22],[-24,-53]],'#61605f','#b4a18b',1.2);
    poly(g,[[-20,-92],[-9,-88],[-11,-30],[-21,-42],[-26,-70]],'#35343b');
    poly(g,[[14,-89],[26,-76],[17,-48],[7,-38],[2,-60]],'#777775');
    line(g,[[0,-88],[-1,-46],[3,-31]],'#aaa99b',4);
    for(let i=0;i<6;i++){g.strokeStyle=i%2?'#9c978d':'#bbb3a0';g.lineWidth=2.8;g.beginPath();g.ellipse(0,-82+i*7,16-i*.8,4,0,0,Math.PI);g.stroke();line(g,[[5,-79+i*7],[13-i,-77+i*7]],'#3b393d',.9);}
    poly(g,[[-14,-36],[15,-37],[20,-25],[9,-19],[-5,-21],[-16,-25]],'#8d8980','#333239');
    line(g,[[-16,-96],[-8,-81],[-4,-55]],'#a6987b',4);
    // Long jointed arms; the raised forearm telegraphs the throw.
    const toss=Math.sin(Math.max(0,throwing)*Math.PI)*25,handY=-14-toss*1.9;
    for(const [side,arm] of [[-1,[-31+gait*.55,-9]],[1,[39+toss,handY]]]){
      const elbow=[side*27+(side>0?toss*.7:0),-47-toss*(side>0?.6:0)];
      oval(g,side*20,-84,8,11,'#aba79f');line(g,[[side*20,-82],elbow],side<0?'#95938c':'#bcb6a8',9);
      oval(g,elbow[0],elbow[1],5,5,'#686965');line(g,[elbow,arm],'#a9a69a',6.5);
      line(g,[[elbow[0]-2,elbow[1]+1],[arm[0]-2,arm[1]-1]],'#d4c6a9',1.3);
      oval(g,arm[0],arm[1],4,6,'#a49d90');for(let i=0;i<4;i++)line(g,[[arm[0]-3+i*2,arm[1]+2],[arm[0]-5+i*3,arm[1]+10]],'#bcb3a1',1.4);
    }
    // Angular face and hollow eyes beneath a wide worn-brim hat, dangling black hair.
    line(g,[[-4,-104],[0,-87]],'#a6a298',10);
    for(let i=0;i<7;i++){const xx=-18+i*6;line(g,[[xx,-123],[xx+Math.sin(t*2+i)*1.7,-99],[xx+Math.sin(t*1.8+i)*3,-82-i%3*6]],'#29262d',2.3);}
    const face=hurt?'#f0cec0':'#92918c';
    poly(g,[[-19,-130],[18,-130],[20,-118],[15,-98],[4,-88],[-6,-90],[-16,-103]],face,'#c4a58a',1);
    poly(g,[[-18,-126],[-5,-124],[-7,-109],[-14,-104],[-18,-116]],'#56545b');
    poly(g,[[18,-126],[4,-122],[5,-107],[13,-101],[18,-115]],'#67676b');
    poly(g,[[-15,-119],[-5,-121],[-1,-116],[-7,-112],[-14,-113]],'#211f28');
    poly(g,[[3,-116],[7,-121],[15,-120],[14,-113],[7,-112]],'#211f28');
    oval(g,-8,-116,1.8,1.3,'#e1d8c6');oval(g,9,-116,1.8,1.3,'#e1d8c6');
    poly(g,[[0,-114],[-4,-103],[4,-103]],'#38353d');line(g,[[-7,-98],[-1,-100],[7,-98]],'#373239',2);
    line(g,[[-8,-94],[-3,-92],[6,-94]],'#d1c4b0',.7);
    g.fillStyle=grad(g,-22,-152,20,-133,[[0,'#292632'],[.56,'#494044'],[1,'#292730']]);
    g.beginPath();g.moveTo(-23,-132);g.quadraticCurveTo(-25,-157,-10,-160);g.quadraticCurveTo(14,-166,22,-146);g.lineTo(25,-132);g.closePath();g.fill();
    g.strokeStyle='#bd967688';g.lineWidth=1.1;g.stroke();poly(g,[[-24,-137],[24,-137],[26,-131],[-25,-131]],'#211e28');
    oval(g,0,-130,47,7.5,'#37323a');line(g,[[-46,-130],[-30,-135],[0,-136],[32,-134],[46,-130]],'#ad8874',1.1);
    for(let i=0;i<5;i++)line(g,[[-4+i*3,-153],[-3+i*3,-149]],'#9b8a7a',.8);
    g.restore();
  }

  function player(x,y,t,aim,{motion=0,shot=0,reload=0,invuln=0}={}){
    g.save();g.translate(x,y);oval(g,0,21,21,5,'#03070d99');
    if(invuln>0&&Math.floor(invuln*12)%2)g.globalAlpha=.42;
    const stride=Math.sin(t*13)*6*motion,bob=Math.abs(Math.sin(t*13))*2*motion;
    g.translate(0,-bob);
    // Boots, fabric trousers, coat panels and a brimmed cap.
    for(const [side,offset] of [[-1,stride],[1,-stride]]){
      line(g,[[side*6,5],[side*7+offset*.55,13],[side*8+offset,20]],'#2f3947',8);
      line(g,[[side*8+offset,19],[side*8+offset+4,20]],'#131925',7);
    }
    poly(g,[[-12,-20],[10,-20],[16,-6],[11,8],[-11,8],[-15,-6]],'#56636a','#a7afa7',.8);
    poly(g,[[-11,-17],[-3,-13],[-4,6],[-12,5]],'#333f4d');poly(g,[[9,-17],[3,-13],[4,6],[12,5]],'#3c4b56');
    line(g,[[-9,-2],[9,-2]],'#a18b60',2);g.fillStyle='#758b84';g.fillRect(-10,-8,5,5);g.fillRect(5,-8,5,5);
    oval(g,0,-26,9,10,'#ad8b75');poly(g,[[-9,-28],[-9,-34],[5,-37],[10,-32],[11,-27]],'#323e48');oval(g,0,-28,13,3,'#273340');
    line(g,[[-5,-24],[-3,-24]],'#352b2b',1);line(g,[[4,-24],[6,-24]],'#352b2b',1);
    const ang=Math.atan2(aim.y-(y-10),aim.x-x),kick=shot*35,tilt=reload>.12?Math.sin(reload/.34*Math.PI)*.24:0;
    g.translate(1,-10);g.rotate(ang+tilt);g.translate(-kick,0);
    // Forearms follow the weapon; wooden grip and steel receiver, subtle recoil.
    line(g,[[-9,7],[6,9],[17,3]],'#394854',7);line(g,[[9,8],[17,3]],'#ad8b75',4);
    line(g,[[-4,-8],[4,-5],[11,1]],'#56636a',6);oval(g,11,1,3.8,3,'#ad8b75');
    poly(g,[[-10,-4],[7,-4],[14,-2],[14,2],[7,4],[-8,6]],'#805b3d','#ab8964',.7);
    g.fillStyle='#333f4e';g.fillRect(11,-3.3,25,6.6);g.fillStyle='#b5bdc5';g.fillRect(13,-3.5,26,1.4);g.fillStyle='#52616b';g.fillRect(25,2,14,2);g.fillStyle='#262e39';g.fillRect(39,-3.5,3,7);
    if(shot>0){
      const r=7+shot*45;g.globalAlpha=Math.min(1,shot*10);
      poly(g,[[42,0],[49,-r*.55],[48,-2],[56+r*.4,0],[48,2],[49,r*.55]],'#facd74');oval(g,43,0,4,3,'#fff6ca');
      g.globalAlpha=.2;oval(g,55+shot*35,-4,10,5,'#dcd0b6');
    }
    g.restore();
  }
  return {room,silbon,player};
}
