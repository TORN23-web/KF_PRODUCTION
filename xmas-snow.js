(() => {
  if (window.__kfPhysicsSnow) return;
  window.__kfPhysicsSnow = true;
  const oldSnow = document.getElementById('kf-xmas-snow');
  if (oldSnow) oldSnow.style.setProperty('display', 'none', 'important');

  const canvas = document.createElement('canvas');
  canvas.id = 'kf-physics-snow';
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: '2147483646', pointerEvents: 'none'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const fallingCanvas = document.createElement('canvas');
  fallingCanvas.id = 'kf-falling-snow';
  Object.assign(fallingCanvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    zIndex: '2147483650', pointerEvents: 'none'
  });
  document.body.appendChild(fallingCanvas);
  const fallingCtx = fallingCanvas.getContext('2d');
  let w = 0, h = 0, dpr = 1, flakes = [], pile = [], bins = 0;
  const mouse = { x: -9999, y: -9999, active: false };
  const rand = (a,b) => a + Math.random() * (b-a);
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr);
    fallingCanvas.width = canvas.width; fallingCanvas.height = canvas.height;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    fallingCtx.setTransform(dpr,0,0,dpr,0,0);
    bins = Math.ceil(w/5);
    const prev = pile; pile = new Array(bins).fill(0);
    if (prev.length) for (let i=0;i<Math.min(prev.length,bins);i++) pile[i]=prev[i];
  }
  function addFlake(y=-rand(5,h)) {
    const r=rand(1.2,3.2);
    flakes.push({x:rand(0,w),y,r,vx:rand(-.35,.35),vy:rand(.25,.5),a:rand(.45,.95),spin:rand(0,6.28),landed:false});
  }
  resize();
  for(let i=0;i<Math.min(320,Math.floor(innerWidth/4));i++) addFlake(rand(0,innerHeight));
  function playerRect() {
    const el=document.querySelector('#video-shell, #trailer-video-shell');
    if(!el) return null;
    const r=el.getBoundingClientRect();
    if(r.bottom<0 || r.top>h || r.width<10) return null;
    return r;
  }
  let lastFrameTime=0;
  function frame(now) {
    const dt=lastFrameTime ? Math.min(2.5,(now-lastFrameTime)/16.67) : 1;
    lastFrameTime=now;
    ctx.clearRect(0,0,w,h);
    fallingCtx.clearRect(0,0,w,h);
    const pr=playerRect();
    for(let i=flakes.length-1;i>=0;i--){
      const f=flakes[i];
      if(!f.landed){
        f.vy=Math.min(1.0,f.vy+0.003*dt);
        f.vx+=Math.sin((f.y+f.spin)*.012)*.018;
        if(mouse.active){
          const dx=f.x-mouse.x,dy=f.y-mouse.y,dist=Math.hypot(dx,dy);
          if(dist<24 && dist>0.1){
            const force=(1-dist/24)*.035;
            f.vx+=(dx/dist)*force; f.vy+=(dy/dist)*force*.75;
          }
        }
        f.vx*=.998; f.x+=f.vx; f.y+=f.vy;
        if(f.x<0){f.x=0;f.vx=Math.abs(f.vx)*.55}
        if(f.x>w){f.x=w;f.vx=-Math.abs(f.vx)*.55}
        if(pr && f.x>=pr.left && f.x<=pr.right && f.y+f.r>=pr.top){
          const bi=Math.max(0,Math.min(bins-1,Math.floor(f.x/5)));
          const surface=pr.top-pile[bi]-f.r;
          if(f.y>=surface){
            f.y=surface; f.vy=0; f.vx*=.25; f.landed=true;
            pile[bi]=Math.min(20,pile[bi]+f.r*.9);
            // Осевший снег остаётся в профиле pile, а частица освобождает место для нового снегопада.
            flakes.splice(i,1);
            continue;
          }
        }
        if(f.y>h+8){f.y=-8;f.x=rand(0,w);f.vy=rand(.25,.5)}
      } else {
        const bi=Math.max(0,Math.min(bins-1,Math.floor(f.x/5)));
        if(mouse.active && Math.hypot(f.x-mouse.x,f.y-mouse.y)<14){
          f.landed=false; f.vx+=(f.x-mouse.x)*.045; f.vy=-rand(.6,1.8);
          pile[bi]=Math.max(0,pile[bi]-f.r*.72);
        }
      }
      fallingCtx.globalAlpha=f.a;
      fallingCtx.fillStyle='#f8fcff';
      fallingCtx.shadowColor='#d9f3ff'; fallingCtx.shadowBlur=f.r*2.2;
      fallingCtx.beginPath(); fallingCtx.arc(f.x,f.y,f.r,0,Math.PI*2); fallingCtx.fill();
      fallingCtx.shadowBlur=0;
      if(f.landed && Math.random()<.0015) f.spin+=.2;
    }
    fallingCtx.globalAlpha=1;
    // Курсор отталкивает и перераспределяет уже накопившийся снег.
    if(pr && mouse.active){
      const firstBrush=Math.max(0,Math.floor(pr.left/5));
      const lastBrush=Math.min(bins-1,Math.ceil(pr.right/5));
      for(let bi=firstBrush;bi<=lastBrush;bi++){
        if(pile[bi]<=0) continue;
        const x=bi*5+2.5;
        const top=pr.top-pile[bi];
        const dist=Math.hypot(x-mouse.x,top-mouse.y);
        if(dist<16){
          const strength=1-dist/16;
          // Курсор не стирает снег: сдвигает его в сторону, как маленький снежный валик.
          const direction=x<mouse.x?-1:1;
          const shift=Math.max(1,Math.ceil((16-dist)/10));
          const rawTarget=bi+direction*shift;
          const targetX=rawTarget*5+2.5;
          const moved=Math.min(pile[bi],1.2*strength);
          // Проверяем реальные границы плеера, а не округлённые номера крайних ячеек.
          if((targetX<pr.left || targetX>pr.right) && moved>0){
            // У края плеера курсор выталкивает снег наружу; выброшенный снег падает быстрее.
            pile[bi]=Math.max(0,pile[bi]-moved);
            const edgeX=direction<0 ? pr.left-2 : pr.right+2;
            const edgeY=pr.top-pile[bi]-rand(0,2);
            flakes.push({
              x:Math.max(0,Math.min(w,edgeX)),
              y:edgeY,
              r:rand(1.5,2.8),
              vx:direction*rand(1.4,2.5),
              vy:rand(2.4,3.4),
              a:rand(.65,.95),
              spin:rand(0,6.28),
              landed:false
            });
          } else {
            const target=Math.max(firstBrush,Math.min(lastBrush,rawTarget));
            const capacity=Math.max(0,20-pile[target]);
            const shifted=Math.min(moved,capacity);
            if(target!==bi && shifted>0){
              pile[bi]-=shifted;
              pile[target]+=shifted;
            }
          }
        }
      }
    }
    if(pr){
      const first=Math.max(0,Math.floor(pr.left/5));
      const last=Math.min(bins-1,Math.ceil(pr.right/5));
      ctx.fillStyle='rgba(245,251,255,.92)';
      ctx.shadowColor='#dff5ff';ctx.shadowBlur=7;
      // Рисуем только непрерывные участки, где действительно накопился снег.
      let i=first;
      while(i<=last){
        while(i<=last && pile[i]<=0.05) i++;
        if(i>last) break;
        const start=i;
        while(i<=last && pile[i]>0.05) i++;
        const end=i-1;
        ctx.beginPath();
        for(let j=start;j<=end;j++){
          const x=j*5, y=pr.top-pile[j];
          if(j===start) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        }
        for(let j=end;j>=start;j--){
          ctx.lineTo(j*5,pr.top+1);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.shadowBlur=0;
    }
    if(flakes.length<700 && Math.random()<.82) addFlake(-4);
    if(flakes.length>850) flakes.splice(0,flakes.length-850);
    requestAnimationFrame(frame);
  }
  window.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;mouse.active=true},{passive:true});
  window.addEventListener('pointerleave',()=>mouse.active=false);
  window.addEventListener('blur',()=>mouse.active=false);
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',()=>{}, {passive:true});
  resize(); requestAnimationFrame(frame);
})();