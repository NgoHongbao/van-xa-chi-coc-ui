import * as T from '../vendor/three/three.module.min.js';

import { makeAura } from './long-chau.js?v=hoa-long2';

// Model space: +X points along the muzzle. Body rings, fins and legs follow
// the tangent of the same travelling wave, including its depth component.
const ruby = 0xc31114, wine = 0x510317, sun = 0xffaa32, bone = 0xffebc4;
const vermilion = 0xff3514, dark = 0x23020d, flame = 0xff660d;
const V = T.Vector3;
const forward = new V(1,0,0);

function buildDragon(scene) {
  const head = new T.Group();
  scene.add(head);
  const orb = new T.SphereGeometry(1,20,14);
  const spike = new T.ConeGeometry(1,1,9);
  const materials = new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color, new T.MeshPhongMaterial({
      color, specular: color === dark ? 0x681721 : color === ruby ? 0xff7849 : 0xffdda0,
      emissive: color === sun ? 0x944100 : color === flame ? 0xff3200 :
        color === vermilion ? 0xbd0900 : color === bone ? 0x52250a : 0x160001,
      shininess: color === ruby ? 52 : 36
    }));
    return materials.get(color);
  }
  function mesh(parent, geometry, color) {
    const part = new T.Mesh(geometry, material(color));
    parent.add(part);
    return part;
  }
  function oval(parent, color, x,y,z, a,b,c, tilt=0) {
    const part = mesh(parent, orb, color);
    part.position.set(x,y,z);
    part.scale.set(a,b,c);
    part.rotation.z = tilt;
    return part;
  }
  function point(parent,color,x,y,z,r,length,angle) {
    const tip = mesh(parent,spike,color);
    tip.scale.set(r,length,r);
    tip.position.set(x,y,z);
    tip.rotation.z = angle;
  }

  // Tapered, curved horns, tendrils and tufts.
  function stroke(parent,color,r,points,end=.03) {
    const path = new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    const segments = points.length*4;
    const tube = new T.TubeGeometry(path,segments,r,8,false);
    const pos = tube.attributes.position;
    const v = new V();
    for(let i=0; i<=segments; i++) {
      const center = path.getPointAt(i/segments);
      for(let j=0; j<=8; j++) {
        const k = i*9+j;
        v.fromBufferAttribute(pos,k).lerp(center, (1-end)*Math.pow(i/segments,1.4));
        pos.setXYZ(k,v.x,v.y,v.z);
      }
    }
    tube.computeVertexNormals();
    return mesh(parent,tube,color);
  }

  oval(head,ruby,0,0,0,.76,.62,.6);
  oval(head,wine,.22,-.13,0,.7,.4,.54);
  const jaw = new T.Group();
  head.add(jaw);
  jaw.position.set(.19,-.19,0);
  oval(jaw,wine,.55,-.17,0,.64,.145,.385,-.11);
  oval(jaw,dark,.58,-.09,0,.58,.105,.35,-.11);
  oval(jaw,vermilion,.6,-.055,0,.44,.086,.23,-.1);
  oval(head,dark,.72,-.134,0,.63,.095,.38);
  oval(head,flame,.58,-.24,0,.15,.115,.27);
  oval(head,ruby,.74,.05,0,.73,.26,.42,-.01);
  oval(head,wine,1.3,.12,0,.24,.23,.39);
  oval(head,ruby,1.32,.2,0,.24,.13,.34);
  const whiskers = [], locks = [];
  for(const s of [-1,1]) {
    oval(head,dark,1.42,.21,.27*s,.115,.062,.052,.3);
    oval(head,ruby,.27,-.09,.43*s,.42,.28,.18,.43);
    oval(head,dark,.38,.17,.5*s,.31,.14,.103,-.25);
    oval(head,sun,.43,.18,.56*s,.215,.081,.098,-.28);
    oval(head,bone,.49,.16,.632*s,.092,.077,.044);
    for(let j=0;j<3;j++) {
      const x=.44-.12*j;
      stroke(head,j===0?sun:vermilion,.047,[[x,.04-.08*j,.58*s],[x-.29,-.06-.08*j,.63*s],
        [x-.61,.07-.08*j,.67*s],[x-.93,.26-.14*j,.78*s]]);
    }
    stroke(head,sun,.034,[[1.48,.11,.26*s],[1.27,.32,.25*s],[1.05,.28,.23*s],[.76,.32,.18*s]]);
    stroke(head,vermilion,.055,[[1.42,-.04,.29*s],[1.2,-.09,.38*s],[.85,-.11,.417*s],[.55,-.17,.416*s]]);
    oval(head,0x141026,.54,.16,.66*s,.035,.073,.026);
    oval(head,0xffffff,.57,.21,.684*s,.028,.029,.018);
    stroke(head,flame,.129,[[.7,.26,.48*s],[.3,.38,.57*s],[0,.52,.61*s],[-.69,.79,.62*s]]);
    stroke(head,sun,.054,[[.68,.34,.47*s],[.22,.51,.55*s],[-.22,.71,.57*s],[-.57,.73,.57*s]]);
    for(let j=0;j<6;j++){
      point(head,bone,1.28-.129*j,-.18,.319*s,.051,.125+.033*(j%2),Math.PI-.2);
      point(jaw,bone,1.02-.117*j,-.062,.294*s,.046,.158,-.16);
    }
    stroke(head,bone,.087,[[1.17,-.116,.318*s],[1.14,-.303,.354*s],[1,-.478,.32*s]]);
    stroke(jaw,bone,.067,[[1,-.17,.29*s],[1.06,.008,.32*s],[1.07,.152,.32*s]]);
    stroke(jaw,sun,.048,[[1.12,-.22,.23*s],[.94,-.26,.33*s],[.61,-.21,.39*s],[.23,-.13,.39*s]]);
    // Forked antlers and ears.
    stroke(head,sun,.15,[[-.14,.4,.31*s],[-.42,.85,.41*s],[-.91,1.06,.54*s],[-1.66,1.54,.58*s],[-2.05,1.86,.54*s]]);
    stroke(head,sun,.084,[[-.48,.86,.41*s],[-.55,1.17,.52*s],[-.9,1.71,.57*s]]);
    stroke(head,sun,.074,[[-1.23,1.24,.55*s],[-1.37,1.55,.61*s],[-1.27,1.99,.64*s]]);
    stroke(head,sun,.077,[[-.93,1.08,.54*s],[-1.21,1.09,.63*s],[-1.98,1.28,.7*s]]);
    stroke(head,ruby,.18,[[-.37,.18,.45*s],[-.69,.41,.75*s],[-.94,.5,.84*s]]);
    // Layer the mane in thin, independently moving locks.
    for(let j=0;j<16;j++) {
      const h=.51-.066*j, tip=h*2.7+.19*Math.cos(j*4);
      const extent=2.45+.83*Math.sin(j*4);
      const lock=new T.Group();
      lock.position.set(-.18,h,.43*s);
      head.add(lock);
      const points=[[0,0,0],[-.58,h*.56,.18*s],[-1.22,h*.83,.2*s],
        [-extent*.8,tip-h,.17*s],[-extent,tip-h+.24*Math.sin(j),.08*s]];
      stroke(lock,[ruby,vermilion,wine,ruby][j%4],.155,points);
      stroke(lock,j%5===0?sun:flame,.018,points.map(([x,y,z])=>[x*1.09,y+.024,z+.104*s]));
      locks.push(lock);
    }
    for (let j=0;j<5;j++) {
      stroke(jaw,j===0?sun:vermilion,.066,[[.8,-.23,.17*s],[.48,-.49,.26*s],
        [-.31,-.71-.09*j,.41*s],[-1.3-.18*j,-1.05-.17*Math.cos(j),.41*s],[-2.08,-.7-.17*j,.35*s]]);
    }
    const tendril = new T.Group();
    tendril.position.set(1.22,.02,.34*s);
    head.add(tendril);
    stroke(tendril,sun,.027,[[0,0,0],[.38,.13,.38*s],[.6,.49,.64*s],[.33,.66,.87*s],[-.28,.48,1.01*s],[-1.36,.64,1.2*s],[-2.42,1.17,1.1*s],[-3.04,1.08,.86*s]],.12);
    stroke(tendril,sun,.024,[[0,0,0],[.22,-.42,.51*s],[-.06,-.68,.69*s],[-1,-.58,1.08*s],[-1.7,-.94,1.24*s],[-3.47,-1.21,.99*s]]);
    whiskers.push(tendril);
  }
  for(let j=0;j<5;j++) {
    stroke(head,j%2?ruby:vermilion,.165,[[.1-.23*j,.38,0],[-.18-.19*j,.69,0],[-.5-.25*j,.82+.19*Math.cos(j),0]]);
  }
  oval(head,sun,.18,.54,0,.18,.125,.13);

  const legs = [];
  for (const d of [2.35,6.95]) for (const s of [-1,1]) {
    const leg = new T.Group();
    scene.add(leg);
    const dir = d<4?1:-1;
    stroke(leg,ruby,.19,[[0,0,.16*s],[-.33*dir,-.42,.56*s],[.26*dir,-.81,.79*s]],.56);
    oval(leg,sun,.27*dir,-.81,.78*s,.22,.16,.16);
    for(let j=-1;j<=1;j++){
      stroke(leg,wine,.082,[[.24*dir,-.85,.78*s],[.43*dir,-.93,(.8+j*.14)*s],[.56*dir,-1.06,(.8+j*.21)*s]],.6);
      point(leg,bone,.58*dir,-1.12,(.8+j*.21)*s,.062,.21,Math.PI+.26*dir);
    }
    legs.push({leg,d,s});
  }
  const tail = new T.Group();
  scene.add(tail);
  for(let j=-7;j<=7;j++){
    stroke(tail,[ruby,vermilion,flame,sun][Math.abs(j)%4],.098,[[0,0,0],[-.53,j*.052,j*.042],[-1.25,j*.076+.25,j*.055],[-2.4+.42*Math.sin(j),j*.133,.12]]);
  }

  // Instancing keeps the overlapping rows of ruby scales to a few draw calls.
  const rings = 90;
  function instances(geo,color,max) {
    const m = new T.InstancedMesh(geo,material(color),max);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  const scaleGeo = new T.SphereGeometry(1,9,6);
  const spine = instances(scaleGeo,wine,rings);
  const fins = instances(spike,flame,rings);
  const scales = instances(scaleGeo,ruby,8*rings);
  const belly = instances(scaleGeo,sun,rings);
  const rim = instances(scaleGeo,sun,8*rings);
  const bend = new T.Object3D(), detail = new T.Object3D();
  const matrix = new T.Matrix4();
  function set(m,index,x,y,z,a,b,c,rx=0,rz=0) {
    detail.position.set(x,y,z);
    detail.scale.set(a,b,c);
    detail.rotation.set(rx,0,rz);
    detail.updateMatrix();
    m.setMatrixAt(index,matrix.multiplyMatrices(bend.matrix,detail.matrix));
  }
  const aura = makeAura(scene,head);
  const p = new V(), tangent = new V();
  return (time,x,y,z,scale,roar) => {
    function align(part,d) {
      const phase = .86*d - time*2.65;
      const h = d*.68-time*2.5;
      // The neck sweeps back in depth as the head turns towards the viewer.
      const neck = Math.exp(-.76*d);
      p.set(x-d*scale,y+scale*1.39*Math.sin(phase),
        z+scale*(1.34*Math.sin(h)-(1-neck)*(1.7+3.7*roar)));
      tangent.set(1,-1.195*Math.cos(phase),-.911*Math.cos(h)+.76*neck*(1.7+3.7*roar)).normalize();
      part.position.copy(p);
      part.scale.setScalar(scale);
      part.quaternion.setFromUnitVectors(forward,tangent);
    }
    align(head,0);
    head.scale.multiplyScalar(1.22+.13*roar);
    head.rotation.set(0,-.44-.87*roar+.09*Math.sin(time*3),-.19*Math.cos(time*2.65)+.08*roar,'ZYX');
    jaw.rotation.z=-.11-.41*roar-.055*Math.sin(7*time);
    locks.forEach((lock,i) => {
      lock.rotation.z=.125*Math.sin(time*4.1+i*.65);
      lock.rotation.y=.13*Math.cos(time*3.8+i*.82);
    });
    whiskers.forEach((w,i)=> w.rotation.x=.25*Math.sin(time*5+i));
    for(const {leg,d,s} of legs) {
      align(leg,d);
      leg.rotateZ(.35*Math.sin(time*3+d+s));
    }
    align(tail,9.9);
    for(let i=0;i<rings;i++){
      const u=i/(rings-1);
      const r=.45*(1-.8*u*u)+.028*Math.sin(u*9);
      align(bend,9.9*u);
      bend.updateMatrix();
      set(spine,i,0,0,0,.29,r,r);
      set(fins,i,-.15,r*1.31,0,.096,r*(i%4===0?1.68:1.15),r*.21,.04,.94);
      set(belly,i,0,-r*.77,0,.2,r*.35,r*.68);
      for(let k=0;k<8;k++){
        const angle=(k-3.5)*.67;
        const x=(k%2)*.056;
        const cy=.91*r*Math.cos(angle), cz=.91*r*Math.sin(angle);
        set(rim,i*8+k,x-.019,cy,cz,.168,r*.185,r*.378,angle,.24);
        set(scales,i*8+k,x,cy,cz,.165,r*.206,r*.37,angle,.24);
      }
    }
    const pearl = aura(time, scale, roar);
    for(const m of [spine,fins,belly,scales,rim]) m.instanceMatrix.needsUpdate=true;
    return pearl;
  };
}

export function makeDragon(canvas) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setClearColor(0x000000,0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(26,1,.1,70);
  camera.position.z=22;
  scene.add(new T.HemisphereLight(0xffd09a,0xb52216,1.01));
  for(const [x,y,z,color,power] of [[5,8,6,0xffedd8,1.78],[-5,4,-4,0xff900d,4.5],[0,-3,4,0xff7755,1.13]]) {
    const light = new T.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const pose = buildDragon(scene);
  let w,h;
  return {
    draw(t,progress,width,height) {
      if(w!==width || h!==height) {
        w=width;h=height;
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,1600/w,1200/h));
        renderer.setSize(w,h,false);
      }
      const visible = camera.aspect*10.16;
      const approach = T.MathUtils.smoothstep(progress,.18,.48);
      const depart = T.MathUtils.smoothstep(progress,.57,1);
      const roar = approach*(1-T.MathUtils.smoothstep(progress,.54,.72));
      const portrait = camera.aspect<1;
      const size = Math.min(1.04,visible/(portrait ? 11 : 14))*(1+.18*roar);
      const path = progress<.5 ? 1-(1-progress*2)**2 : 1;
      const x = visible*(-.68+(portrait ? .69 : .75)*path+1.43*depart);
      const pearl = pose(t,x, .15+.65*Math.sin(progress*6.28)+2*depart,
        -2.4+5.7*roar,size,roar);
      renderer.render(scene,camera);
      pearl.project(camera);
      return {x:(pearl.x+1)*w/2,y:(1-pearl.y)*h/2};
    },
    dispose() {
      const resources = new Set();
      scene.traverse(m=>{
        if(m.geometry) resources.add(m.geometry);
        if(m.material) { resources.add(m.material); if(m.material.map) resources.add(m.material.map); }
        if(m.isInstancedMesh) m.dispose();
      });
      for(const resource of resources) resource.dispose();
      renderer.dispose();
    }
  };
}
