const duration = 5.5;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => clamp(x)**2*(3-2*clamp(x));
// Seconds, horizontal position, height, radius and optional golden willow.
const shells = [
  [.38,.22,.24,.18], [.78,.78,.22,.21], [1.24,.48,.16,.16],
  [1.76,.12,.36,.14], [2.12,.68,.31,.18], [2.57,.36,.2,.22],
  [2.96,.86,.24,.15], [3.25,.18,.2,.2,true],
  [3.48,.78,.19,.21,true], [3.74,.5,.16,.23,true]
];
const palette = ['#ff4526','#ffd657','#ff7011','#ff3124','#ffb51c'];

// Sample once. Particles keep their initial velocities throughout the burst.
const sparks = Array.from({length:96}, (_,i) => {
  const a = i*2.4;
  const r = Math.sqrt(1-(2*i/96-1)**2);
  return [Math.sin(a)*r, Math.cos(a)*r, i%4===0];
});
function fireworks(ctx,t,w,h) {
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for (let i=0; i<shells.length; i++) {
    const [at,u,v,size,willow]=shells[i];
    const age=(t-at)/(willow?2.12:1.72);
    if(age<-.22 || age>1) continue;
    const x=w*u, y=h*v, r=size*Math.min(w*1.25,h);
    if(age<0) {
      const tip=y+(h*.79-y)*(-age/.22)**2;
      const flare=ctx.createLinearGradient(x,tip,x,tip+r);
      flare.addColorStop(0,'#fffde9');
      flare.addColorStop(1,'#ffad2400');
      ctx.globalAlpha=1;
      ctx.fillStyle=flare;
      ctx.fillRect(x-1,tip,2,r);
      continue;
    }
    const range=1-Math.exp(-age*5);
    const past=Math.max(0,age-(willow ? .32 : .16));
    const tail=1-Math.exp(-past*5);
    const fall=r*(willow?2.25:.65);
    const color=willow?'#ffb531':palette[i%palette.length];
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,color);
    glow.addColorStop(1,color+'00');
    ctx.fillStyle=glow;
    ctx.globalAlpha=.54*(1-age)**3;
    ctx.fillRect(x-r,y-r,2*r,2*r);
    ctx.lineWidth=Math.max(1,r/95);
    for(let j=0; j<sparks.length; j++) {
      const [vx,vy,inner]=sparks[j];
      const distance=inner?r*.57:r;
      const px=x+vx*distance*range;
      const py=y+vy*distance*range+fall*age*age;
      ctx.globalAlpha=(1-age*age)*(.74+.25*Math.sin(50*age+j));
      ctx.strokeStyle=inner?'#ffec93':color;
      ctx.beginPath();
      ctx.moveTo(x+vx*distance*tail,y+vy*distance*tail+fall*past*past);
      ctx.lineTo(px,py);
      ctx.stroke();
      ctx.fillStyle='#fff4c4';
      ctx.fillRect(px-1.4,py-1.4,2.8,2.8);
      if (j%4===0) {
        ctx.globalAlpha*=.46;
        ctx.fillRect(px-4,py-.5,8,1);
        ctx.fillRect(px-.5,py-4,1,8);
      }
    }
  }
  ctx.restore();
}


// Radial embers decelerate from the projected pearl, then fall under gravity.
const ignition = 2.8;
const shards = Array.from({length:220}, (_,i) => {
  const angle = i*2.39996;
  const speed = .22+.87*((i*.41421)%1);
  return [speed*Math.cos(angle),speed*Math.sin(angle),1+i%3];
});
function eruption(ctx,t,w,h,origin) {
  const age=t-ignition;
  const size=Math.min(w,h);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  // Hot cinders rise throughout the flight.
  for(let i=0;i<135;i++) {
    const life=(i*.343+t*(.16+i%7*.022))%1;
    const x=w*((i*.618+.085*life)%1)+9*Math.sin(life*12+i);
    const y=h*(1-life);
    ctx.fillStyle=i%4?'#ff500d':'#fff1a3';
    ctx.globalAlpha=Math.sin(life*Math.PI)*(.6+.37*Math.cos(11*t+i));
    ctx.fillRect(x,y,1+i%2,2+i%4);
  }
  if(origin && age>=0 && age<2.1) {
    ctx.translate(origin.x*w,origin.y*h);
    const expansion=1-Math.exp(-age*3);
    const lag=1-Math.exp(-Math.max(0,age-.075)*3);
    const r=size*(.05+expansion*.98);
    const glow=ctx.createRadialGradient(0,0,0,0,0,r);
    glow.addColorStop(0,'#fff6ca');
    glow.addColorStop(.18,'#ffab22');
    glow.addColorStop(.5,'#ff2304b0');
    glow.addColorStop(.88,'#fe190136');
    glow.addColorStop(.91,'#ff801d80');
    glow.addColorStop(1,'#ff160000');
    ctx.globalAlpha=Math.exp(-age*3.4);
    ctx.fillStyle=glow;
    ctx.fillRect(-r,-r,2*r,2*r);
    ctx.scale(size,size);
    ctx.lineCap='round';
    for(const [vx,vy,width] of shards) {
      ctx.globalAlpha=(1-age/2.1)**2;
      ctx.lineWidth=width/size;
      ctx.strokeStyle=width===1?'#ff3f09':width===2?'#ff920c':'#fff1aa';
      ctx.beginPath();
      ctx.moveTo(vx*lag,vy*lag+.21*Math.max(0,age-.075)**2);
      ctx.lineTo(vx*expansion,vy*expansion+.21*age*age);
      ctx.stroke();
    }
  }
  ctx.restore();
}

let active;
export function stopLoginFlight() {
  active?.abort();
  active = null;
}

export function playLoginFlight({manual=false}={}) {
  stopLoginFlight();
  if ((!manual && reduce.matches) || document.hidden) return;
  active = new AbortController();
  const { signal } = active;
  // A real interaction dismisses the effect without consuming the input.
  for (const event of ['pointerdown','keydown','wheel','visibilitychange']) {
    document.addEventListener(event, stopLoginFlight, {signal, capture:true, passive:true});
  }
  reduce.addEventListener('change', stopLoginFlight, {signal});
  runFlight(signal).catch(() => {
    if (!signal.aborted) stopLoginFlight();
  });
}

async function runFlight(signal) {
  const layer = document.createElement('div');
  layer.className = 'login-flight';
  layer.setAttribute('aria-hidden','true');
  layer.setAttribute('data-html2canvas-ignore','');
  layer.innerHTML = '<canvas></canvas><canvas class="flight-dragon"></canvas>';
  const [art, webgl] = layer.children;
  const ctx = art.getContext('2d');
  let dragon, fallback, frame, width, height, start, origin;
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    layer.remove();
    dragon?.dispose();
  }, {once:true});

  function useFallback() {
    if (fallback || signal.aborted) return;
    fallback = new Image();
    fallback.src = 'assets/du-xuan/hoa-long.webp';
    fallback.className = 'flight-dragon';
    fallback.alt = '';
    webgl.remove();
    layer.prepend(fallback);
  }

  // The optional replay is a still when the user prefers reduced motion.
  if (reduce.matches) {
    useFallback();
    layer.style.opacity = '1';
    document.body.append(layer);
    const timer = setTimeout(stopLoginFlight, 3600);
    signal.addEventListener('abort', () => clearTimeout(timer), {once:true});
    return;
  }

  try {
    const model = await import('./rong-vang.js?v=hoa-long2');
    if (signal.aborted) return;
    webgl.addEventListener('webglcontextlost', useFallback, {signal});
    if (webgl.getContext('webgl2', {alpha:true,antialias:true})) {
      dragon = model.makeDragon(webgl);
    } else useFallback();
  } catch {
    useFallback();
  }
  if (signal.aborted) return;
  document.body.append(layer);

  function draw(now) {
    start ??= now;
    const t = (now-start)/1000;
    const p = t/duration;
    if (p >= 1) return stopLoginFlight();
    layer.style.opacity = ease(t/.33) * ease((duration-t)/.63);
    let pearl;
    if (!fallback) {
      try {
        pearl = dragon.draw(t,p,webgl.clientWidth,webgl.clientHeight);
      } catch {
        useFallback();
      }
    }
    if (ctx) {
      if (width !== layer.clientWidth || height !== layer.clientHeight) {
        width = layer.clientWidth;
        height = layer.clientHeight;
        const ratio = Math.min(devicePixelRatio,1.5,1920/width,1360/height);
        art.width = Math.round(width*ratio);
        art.height = Math.round(height*ratio);
        ctx.setTransform(ratio,0,0,ratio,0,0);
      }
      ctx.clearRect(0,0,width,height);
      if (!origin && t>=ignition) {
        origin = pearl ? {x:pearl.x/width,y:pearl.y/height} : {x:.64,y:.63};
      }
      fireworks(ctx,t,width,height);
      eruption(ctx,t,width,height,origin);
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}
