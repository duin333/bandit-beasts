// Draw once on entry. CSS controls the vignette depth and motion as exposure rises.
export function paintHazardEdge(edge: HTMLElement, hazard:'snow'|'water'|'gas') {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d')!;
  let seed = 321;
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  function frost(x:number,y:number,angle:number,len:number,depth:number) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0,-len*.043);
    ctx.lineTo(len,0);
    ctx.lineTo(0,len*.043);
    ctx.fillStyle = 'rgba(172,233,255,.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0,-len*.035);
    ctx.lineTo(len,0);
    ctx.lineTo(0,0);
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.fill();
    if (depth) for (let i=1;i<=4;i++) {
      const size = len*(.41-.065*i);
      for (const sign of [-1,1]) frost(len*i*.19,0,sign*(.75+random()*.16),size,depth-1);
    }
    ctx.restore();
  }
  if (hazard === 'snow') {
    for (const x of [0,1600]) for (const y of [0,900]) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(x?-1:1,y?-1:1);
      for (let i=0;i<10;i++) frost(i*42,-5,.52+random()*.88,(100+random()*175)*(1-i*.07),2);
      for (let i=0;i<8;i++) frost(-5,i*53,.74-random()*1.3,45+random()*130,2);
      ctx.restore();
    }
  }
  for(let i=0;i<185;i++) {
    const x = random()*1600, y = random()*900;
    if (x>290 && x<1310 && y>135 && y<765) continue;
    const r = 1+random()**3*(hazard==='water'?16:5);
    ctx.globalAlpha = .28+random()*.61;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    if(hazard==='water') {
      const pearl = ctx.createRadialGradient(x,y,0,x,y,r);
      pearl.addColorStop(0,'#07467a00');
      pearl.addColorStop(.74,'#67d3ff32');
      pearl.addColorStop(1,'#afffffcc');
      ctx.fillStyle=pearl;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x,y,.74*r,3.55,4.84);
      ctx.lineWidth = Math.max(1,r*.13);
      ctx.strokeStyle='#e4feff';
      ctx.stroke();
    } else {
      ctx.fillStyle = hazard==='gas' ? '#eaff86' : '#ecffff';
      ctx.fill();
    }
  }
  edge.replaceChildren(canvas);
}
