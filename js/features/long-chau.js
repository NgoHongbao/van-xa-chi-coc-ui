import * as T from '../vendor/three/three.module.min.js';

const V = T.Vector3;
const tau = Math.PI*2;

// Reuse one radial texture for the pearl, orbiting lights and dust.
function makeLight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(64,64,0,64,64,64);
  for (const [r,a] of [[0,1],[.12,.94],[.23,.48],[.45,.18],[.7,.065],[1,0]]) {
    light.addColorStop(r,`rgba(255,255,255,${a})`);
  }
  ctx.fillStyle = light;
  ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

function makePearl(root,glow) {
  const pearl = new T.Group();
  root.add(pearl);
  const sphere = new T.SphereGeometry(1,48,32);
  const core = new T.Mesh(sphere,new T.MeshPhongMaterial({
    color:0xff7e10,emissive:0xff4100,specular:0xffffff,shininess:18
  }));
  core.scale.setScalar(.78);
  pearl.add(core);
  const filigree = new T.MeshPhongMaterial({
    color:0xffdf6a,emissive:0xde6303,specular:0xfff2ba,shininess:24
  });
  const edge = new T.MeshPhongMaterial({color:0xffebb0,emissive:0x70441a});
  // Fit the cloud scrolls to the curved surface, keeping each lip in relief.
  function emboss(points,radius,mat) {
    const path = points.map(([x,y]) => new V(x,y,Math.sqrt(Math.max(0,.78**2-x*x-y*y))));
    const curve = new T.CatmullRomCurve3(path);
    pearl.add(new T.Mesh(new T.TubeGeometry(curve,points.length*2,radius,7,false),mat));
  }
  for (const [x,y,r,angle] of [[-.32,-.15,.22,2.3],[.005,.045,.28,.6],
      [.315,-.14,.21,-1.6],[.05,-.34,.16,3.8],[-.31,.19,.12,1.1],[.3,.18,.115,1.7]]) {
    const spiral = [];
    for (let i=0; i<=32; i++) {
      const u=i/32, a=angle+u*tau*1.48;
      spiral.push([x+r*u*Math.cos(a),y+r*u*Math.sin(a)]);
    }
    emboss(spiral,.041,filigree);
  }
  emboss([[-.63,.02],[-.48,.22],[-.25,.31],[-.08,.41],[.21,.33],[.54,.23],[.61,.04]],.026,edge);
  emboss([[-.59,-.19],[-.48,-.36],[-.23,-.47],[.06,-.56],[.32,-.48],[.58,-.29]],.038,edge);
  const halo = new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff570a,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  halo.position.z = -.22;
  pearl.add(halo);
  const lights = [];
  const glowMaterial = new T.MeshBasicMaterial({color:0xfffce2});
  for(let i=0;i<5;i++) {
    const bead = new T.Mesh(sphere,glowMaterial);
    bead.scale.setScalar(i%2?.075:.115);
    const flare = halo.clone();
    flare.scale.setScalar(12);
    bead.add(flare);
    pearl.add(bead);
    lights.push(bead);
  }
  return (time,roar) => {
    pearl.position.set(2.95+.16*Math.cos(3*time),.33+.63*Math.sin(time*2.65+.5),.45);
    pearl.scale.setScalar(.59+.15*roar);
    pearl.rotation.y=.33*Math.sin(time*2.2);
    pearl.rotation.z=.18*Math.cos(time*2.1);
    halo.scale.setScalar(7.8+.38*Math.sin(time*5));
    lights.forEach((bead,i)=>{
      const a=time*1.76+i*tau/5;
      bead.position.set(Math.cos(a)*1.37,Math.sin(a)*1.22,.86*Math.sin(a+1));
    });
    return pearl.position;
  };
}

// Dynamic strips follow the wake in 3D. Each strip has a bright inner line
// and feathered edges, drawn together in one indexed mesh.
function makeSilk(root,glow) {
  const count=18, steps=88;
  const geom = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array(count*(steps+1)*6),3);
  vertices.setUsage(T.DynamicDrawUsage);
  const uv=[], indices=[];
  for(let i=0;i<count;i++) for(let j=0;j<=steps;j++) {
    const k=(i*(steps+1)+j)*2;
    uv.push(j/steps,0,j/steps,1);
    if(j<steps) indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  geom.setAttribute('position',vertices);
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(indices);
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      void main() {
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float time;
      float hash(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        float u=vUv.x;
        vec2 flow=vec2(u*18.-time*6.,vUv.y*3.);
        float n=noise(flow)+.5*noise(flow*2.7+time)+.23*noise(flow*6.);
        float edge=abs(vUv.y*2.-1.);
        float ember=(1.-edge)*(.22+.88*n);
        float thread=exp(-edge*edge*380.);
        vec3 fire=mix(vec3(1.,.03,.005),vec3(1.,.42,.04),smoothstep(.56,1.15,ember));
        fire+=vec3(0.,.42,.28)*thread;
        float a=(.53*thread+.66*smoothstep(.15,1.21,ember))*(1.-smoothstep(.67,1.,u));
        gl_FragColor=vec4(fire,a);
      }`
  });
  const veil=new T.Mesh(geom,material);
  veil.frustumCulled=false;
  root.add(veil);

  const flecks=480;
  const dustGeom=new T.BufferGeometry();
  const dust=new T.BufferAttribute(new Float32Array(flecks*3),3);
  dust.setUsage(T.DynamicDrawUsage);
  dustGeom.setAttribute('position',dust);
  const points = new T.Points(dustGeom,new T.PointsMaterial({
    color:0xff951d, size:.21, map:glow, transparent:true, depthWrite:false,
    blending:T.AdditiveBlending
  }));
  points.frustumCulled=false;
  root.add(points);
  const pos=new V();
  const curve=new T.CatmullRomCurve3(Array.from({length:8},()=>new V()));
  return (t,pearl,muzzle) => {
    material.uniforms.time.value=t;
    const jet=T.MathUtils.smoothstep(t,2.18,2.69)*(1-T.MathUtils.smoothstep(t,2.82,3.23));
    for(let i=0;i<count;i++) {
      const side = i%2===0 ? 1 : -1;
      const lane=i>>1;
      const beat=t*2.1+lane*.49;
      const a=Math.sin(beat), b=Math.cos(beat);
      if(lane>=7) {
        // Four flickering tongues converge on the pearl just before ignition.
        for(let j=0;j<=steps;j++) {
          const u=j/steps;
          pos.lerpVectors(muzzle,pearl,u);
          const flare=jet*Math.sin(Math.PI*u);
          pos.y+=flare*(side*.18+.10*Math.sin(11*u-14*t+i));
          pos.z+=flare*.19*Math.cos(i+13*u-11*t);
          const w=jet*(.08+.34*u)+flare*(.21+.12*Math.sin(19*u-17*t+i));
          const k=2*(i*(steps+1)+j);
          vertices.setXYZ(k,pos.x,pos.y+w,pos.z);
          vertices.setXYZ(k+1,pos.x,pos.y-w,pos.z);
        }
        continue;
      }
      const line=curve.points;
      // Two high arcs leave the pearl; the rest stream from the mane.
      if(lane<3) {
        line[0].copy(pearl);
        line[1].set(2.1,side*(1.50+lane*.18),-.55);
        line[2].set(.01,side*(2.24+lane*.21+.31*b),-.77);
      } else {
        line[0].set(.04,.35*side,-.55);
        line[1].set(-.92,.75*side,-.35);
        line[2].set(-1.9,side*(1.04+.34*a),-.42);
      }
      const height=side*(1.79+lane*.097);
      line[3].set(-3.6,height+.61*a+Math.sin(t*2.65),-.56);
      line[4].set(-5.2+.21*b,height*.72+.8*b+.82*Math.sin(t*2.65),.48);
      line[5].set(-6.8+.31*a,height+.9*b+.8*Math.sin(t*2.65),.86);
      line[6].set(-8.4,height*.83+1.13*a+.84*Math.sin(t*2.65),.42);
      line[7].set(-13.7,height*.5+1.13*b+Math.sin(t*2.65),-.65);
      for(let j=0;j<=steps;j++) {
        const u=j/steps;
        curve.getPoint(u,pos);
        const w=(lane===0 || lane===3 ? .74 : lane===5 ? .48 : .093)*(.2+Math.sin(u*Math.PI));
        const k=2*(i*(steps+1)+j);
        vertices.setXYZ(k,pos.x,pos.y+w,pos.z);
        vertices.setXYZ(k+1,pos.x,pos.y-w,pos.z);
      }
    }
    for(let i=0;i<flecks;i++){
      const u=(i*.618034+t*(.24+.016*(i%9)))%1;
      const index=2*((i%14)*(steps+1)+Math.floor(u*steps));
      pos.fromBufferAttribute(vertices,index);
      const drift=.13+.42*u;
      dust.setXYZ(i,pos.x+.19*Math.sin(i),pos.y+drift*Math.sin(i*7.43+t*2),pos.z+Math.cos(i)*drift);
    }
    dust.needsUpdate=vertices.needsUpdate=true;
  };
}

export function makeAura(scene,head) {
  const root=new T.Group();
  scene.add(root);
  const glow=makeLight();
  const pearl=makePearl(root,glow);
  const silk=makeSilk(root,glow);
  function light(parent,x,y,z,color,size) {
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map:glow,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending
    }));
    sprite.position.set(x,y,z);
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  for(const side of [-1,1]) light(head,.5,.17,.69*side,0xff740a,.83);
  const breath=light(head,1.18,-.32,.18,0xff5305,1);
  const mane=light(head,-1.1,0,-.84,0xff2100,6);
  const center=new V(), muzzle=new V();
  return (time, scale, roar) => {
    root.position.copy(head.position);
    root.scale.setScalar(scale);
    breath.scale.setScalar(.6+1.85*roar+.18*Math.sin(time*29));
    mane.material.opacity=.77+.19*Math.cos(11*time);
    const point=pearl(time,roar);
    muzzle.set(1.31,-.36,.04).applyQuaternion(head.quaternion).multiplyScalar(head.scale.x/scale);
    silk(time,point,muzzle);
    return center.copy(point).multiplyScalar(scale).add(root.position);
  };
}
