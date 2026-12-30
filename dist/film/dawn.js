/* Origins • I / II. The expansion, the first nuclei and the growth of structure.
   All formation is a function of the film coordinate. Independent idle time
   only affects scintillation, cloud turbulence and gentle spin. */
window.buildDawn = function(T,root,api) {
  'use strict';
  const {PI,sin,cos,exp,abs,min,max,sqrt,pow,floor} = Math, TAU=2*PI;
  const rand=(()=>{let s=54781;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)})();
  const normal=()=>rand()+rand()+rand()-1.5;
  const sm=(a,b,x)=>{const f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
  const gaussian=(v,w)=>exp(-(v*v)/(w*w));
  const U=value=>({value});
  const world=()=>{const group=new T.Group();root.add(group);return group};
  const clock=U(0),beat=U(0),quality=U(1);
  // A tile of packed adjacent z slices. Hardware bilinear interpolation
  // plus one mix gives a smooth volume lookup at arbitrary object coordinates.
  const tile=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++)tile[4*i]=floor(rand()*256);
  for(let i=0;i<65536;i++)tile[4*i+1]=tile[4*(((i+37)&255)+((i+17*256)&65280))];
  const dustMap=new T.DataTexture(tile,256,256,T.RGBAFormat);
  dustMap.wrapS=dustMap.wrapT=T.RepeatWrapping;
  dustMap.magFilter=dustMap.minFilter=T.LinearFilter;dustMap.needsUpdate=true;
  const noise=`
    uniform sampler2D field;
    uniform float tm;
    float ct(vec3 q){
      vec3 b=floor(q),f=fract(q); f=f*f*(3.-2.*f);
      vec2 uv=b.xy+f.xy+b.z*vec2(37.,17.);
      vec2 rg=texture2D(field,(uv+.5)/256.).rg;
      return mix(rg.x,rg.y,f.z);
    }
    float fb(vec3 q){
      float a=.5*ct(q);
      q=q.zxy*2.08+8.32; a+=.258*ct(q);
      q=q.yxz*2.11+9.12; a+=.137*ct(q);
      q=q.zxy*2.04+6.56; a+=.076*ct(q);
      return a+.046*ct(q*2.04);
    }`;
  function add(geo,vs,fs,uniforms,parent=root,points=false,options={}){
    const mat=new T.ShaderMaterial(Object.assign({
      vertexShader:vs,fragmentShader:fs,uniforms:Object.assign({tm:clock,p:beat,quality,field:U(dustMap)},uniforms),
      transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending
    },options));
    const o=points?new T.Points(geo,mat):new T.Mesh(geo,mat);
    o.frustumCulled=false;parent.add(o);return o;
  }
  function paint(o,k){
    o.visible=k>.001;
    if(o.visible)o.material.uniforms.power.value=k;
  }
  const bulb=new T.SphereGeometry(1,96,64);
  const vs=`
    varying vec3 vN, vP, vEye;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vEye=-mv.xyz; vP=position; vN=normalMatrix*normal;
      gl_Position=projectionMatrix*mv;
    }`;
  // Layered, turbulent volumes; the camera can pass through the emitting shell.
  const gasFS=noise+`
    varying vec3 vN,vP,vEye;
    uniform float power,phase,morph,thin;
    uniform vec3 dense,hot,coal;
    void main(){
      vec3 dir=normalize(vP);
      vec3 q=dir*(2.1+thin)+phase;
      vec3 curl=vec3(fb(q+.08*tm),fb(q.yzx+7.-.057*tm),ct(q.zxy*1.1+9.2));
      vec3 layer=q*1.29+curl*3.+vec3(.067*tm,0.,0.);
      float mass=fb(layer);
      float filament=fb(layer*2.1+mass*5.7);
      float veins=exp(-23.*abs(filament-.505));
      float structure=smoothstep(.23,.77,mass);
      float edge=abs(dot(normalize(vN),normalize(vEye)));
      float rim=pow(1.-edge,2.);
      float bias=ct(q*5.5+7.8*mass+curl*8.);
      float heat=clamp(filament*1.17+.45*mass-.34,0.,1.);
      vec3 tone=mix(coal,dense,smoothstep(.16,.56,mass));
      tone=mix(tone,hot,heat*heat*.91);
      float slope=(.37+.67*structure+rim*.82);
      float weight=(.075+.94*structure*structure)*(.32+veins+.66*bias);
      weight+=.39*pow(abs(2.*bias-1.),6.)*structure;
      // Let the near strands move past the near plane without a hard edge.
      float a=power*weight*slope*smoothstep(.12,1.21,length(vEye));
      gl_FragColor=vec4(tone*1.12,a*(1.-morph*edge*.72));
    }`;
  function gas(colors,k,which){
    const o=add(bulb,vs,gasFS,{power:U(0),phase:U(3.79*k),morph:U(0),thin:U(which),
      coal:U(colors[0]),dense:U(colors[1]),hot:U(colors[2])},root,false,{side:T.DoubleSide});
    o.material.forceSinglePass=true;
    return o;
  }
  const flames=gas([[.13,.012,.005],[1.,.24,.035],[1.,.92,.62]],3,0);
  const chill=gas([[.02,.028,.135],[.19,.52,.83],[.93,.79,.52]],7,1.25);
  // A camera-facing optical response, attached to each projected light source.
  const plane=new T.PlaneGeometry(1,1);
  function light(parent,color,spikes=1){
    const o=add(plane,`
      varying vec2 ray;
      void main(){
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        ray=position.xy*2.;
        c.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
        gl_Position=projectionMatrix*c;
      }`,`
      uniform vec3 tint;uniform float power,prism;
      varying vec2 ray;
      void main(){
        float r=length(ray), f=max(0.,1.-r),x=abs(ray.x),y=abs(ray.y);
        float fall=1./(1.+56.*r*r);
        float streak=exp(-y*290.)*(.52+.48*exp(-x*7.));
        vec2 k=abs(mat2(.82,.57,-.57,.82)*ray);
        float glint=exp(-min(k.x,k.y)*380.)*exp(-r*9.);
        float core=exp(-r*r*367.);
        vec3 tone=mix(tint,vec3(1.),core*.89+fall*.11);
        float response=fall*1.18+prism*(.42*streak+.55*glint)+core;
        gl_FragColor=vec4(tone, power*response*f*f);
      }`,{power:U(1),tint:U(color),prism:U(spikes)},parent);
    o.renderOrder=6;return o;
  }
  const flash=light(root,[1.,.55,.15],1);
  const flare=light(root,[.45,.76,1.],1);
  // A single glint profile, with pigment and angular size set in world space.
  const pointFS=`
    varying vec4 shade;
    void main(){
      vec2 u=2.*gl_PointCoord-1.; float r=dot(u,u);
      float glow=.31*exp(-3.8*r)+.83*exp(-21.*r);
      gl_FragColor=vec4(shade.rgb,shade.a*glow);
    }`;
  const pointVS=`
    uniform float tm,p,power,quality;
    attribute vec3 randoms;
    varying vec4 shade;
    void projectBeam(vec3 pt,vec3 color,float luminosity,float scale){
      vec4 v=modelViewMatrix*vec4(pt,1.);
      float depth=max(.24,-v.z);
      float radius=scale*(6./depth)*quality;
      float flicker=.86+.14*sin(randoms.z*161.+tm*(.18+1.3*randoms.x));
      shade=vec4(color,luminosity*flicker*power*smoothstep(.18,.98,depth));
      gl_PointSize=clamp(radius,1.1,58.);
      gl_Position=projectionMatrix*v;
    }
    vec2 spin(vec2 v,float a){
      float s=sin(a),c=cos(a);
      return vec2(c*v.x-s*v.y,s*v.x+c*v.y);
    }
  `;
  function field(n,fn,main,parent=root){
    const a=new Float32Array(n*3),b=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      fn(a,b,i*3,i);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(a,3));
    geo.setAttribute('randoms',new T.BufferAttribute(b,3));
    const o=add(geo,pointVS+main,pointFS,{power:U(1)},parent,true);
    o.userData.count=n;
    return o;
  }
  function show(o,a,low){
    paint(o,a*(low?1.24:1));
    if(o.visible)o.geometry.setDrawRange(0,low?Math.ceil(o.userData.count*.62):o.userData.count);
  }
  // Expansion follows comoving points; the same cloud gathers again at dawn.
  const expansion=field(23600,(a,b,k)=>{
    const angle=rand()*TAU,z=2*rand()-1,r=sqrt(1-z*z);
    const d=.11+rand()**1.34;
    a[k]=r*cos(angle)*d;a[k+1]=r*sin(angle)*d;a[k+2]=z*d;
    b[k]=rand();b[k+1]=rand();b[k+2]=rand();
  },`
    void main(){
      float later=step(3.,p);
      vec3 pos=position;
      float flow=sin(length(pos)*9.+randoms.z*1.4);
      if(later>.5){
        pos.xy=spin(pos.xy,4.9*length(pos)+1.1*p+.033*tm);
        pos.y*=.58;pos.z*=.78;
        pos.y+=.19*pos.x+.052*sin(pos.x*12.);
      }
      vec3 pigment=mix(vec3(1.,.23,.029),vec3(1.,.94,.75),randoms.y);
      pigment=mix(pigment,vec3(.35,.67,1.),later);
      float bright=pow(randoms.x,8.);
      projectBeam(pos,pigment,.24+.42*bright+.16*flow,1.4+bright*7.);
    }
  `);
  // Three streams of quark plasma converge along a rolling fold.
  const braid=world();
  const streams=field(35400,(a,b,k,i)=>{
    a[k]=rand()*TAU;a[k+1]=TAU/3*(i%3);a[k+2]=rand();
    b[k]=normal();b[k+1]=normal();b[k+2]=rand();
  },`
    void main(){
      float arm=position.y;
      float along=fract(position.x/6.28318-.056*tm-.4*p);
      float u=along*6.28318;
      float rad=.52+.47*sin(u+.47);
      float spinAngle=arm+u*.37+.067*tm+p*.87;
      float bundle=floor(position.z*14.);
      float jitter=.018+.113*pow(randoms.z,2.);
      vec3 pt=vec3(rad+.19*cos(u*2.-.48),.67*sin(u-.73),.63*cos(u));
      pt+=vec3(cos(bundle*7.+u*3.),sin(bundle+u*4.),cos(bundle-u*4.))*.069;
      pt+=vec3(randoms.xy,position.z-.5)*jitter*1.78;
      pt.xy=spin(pt.xy,spinAngle);
      vec3 tint=arm<1.?vec3(1.,.36,.085):arm<3.?vec3(.19,.62,1.):vec3(1.,.82,.51);
      float l=pow(randoms.z,10.);
      float a=smoothstep(0.,.11,along)*(1.-smoothstep(.87,1.,along));
      projectBeam(pt,tint,a*(.31+l*.62),1.2+4.9*l+1.6*position.z);
    }
  `,braid);
  const quarks=[[1,.37,.085],[.21,.6,1],[1,.73,.41]].map(c=>light(braid,c));

  const nuclearFS=noise+`
    varying vec3 vN,vP,vEye;
    uniform vec3 pigment; uniform float power,phase,star;
    void main(){
      vec3 q=normalize(vP)*3.6+phase;
      float angle=max(0.,dot(normalize(vN),normalize(vEye)));
      float rim=pow(1.-angle,2.);
      float flow=fb(q*1.1+vec3(.16*tm,-.1*tm,.091*tm));
      float tide=fb(q*2.14+4.52*flow-.16*tm);
      float high=fb(q*5.24+tide*6.+flow*8.);
      float flake=smoothstep(.38,.71,high);
      float rope=exp(-39.*abs(.485-tide));
      float pulse=smoothstep(.24,.74,flow);
      float sun=.55*star+.43*pulse+.24*flake;
      float lum=.18+sun*sun+rope*.62+.49*rim;
      vec3 base=mix(pigment,vec3(.95,.995,1.),smoothstep(.51,1.6,lum)*.82);
      vec3 intensity=base*lum+(.09+rim*.54)*vec3(1.,.91,.79);
      gl_FragColor=vec4(intensity,power);
    }`;
  const fusion=world();
  function nucleus(parent,pigment,phase,star){
    const o=add(bulb,vs,nuclearFS,{pigment:U(pigment),phase:U(phase),power:U(1),star:U(star)},
      parent,false,{blending:T.NormalBlending,depthWrite:true});
    o.renderOrder=-2;
    return o;
  }
  const nucleusCloud=Array.from({length:4},(_,j)=>{
    const tint=j%2?[1,.265,.049]:[.18,.5,1.];
    const body=nucleus(fusion,tint,j*2.71,0);
    const rim=light(fusion,tint,.17);
    return {body,rim};
  });
  const hearth=nucleus(root,[.36,.75,1.],7.4,1.);
  // Recombination. Motion-aligned quads resolve a beam at any viewing angle,
  // including a straight look down the path of the photon.
  const speedGeometry=new T.InstancedBufferGeometry();
  speedGeometry.setIndex(plane.index);
  speedGeometry.setAttribute('position',plane.getAttribute('position'));
  const speedAttribute=new Float32Array(1680*4);
  for(let i=0;i<speedAttribute.length;i+=4){
    const r=4.75*rand()**.69,phi=rand()*TAU;
    speedAttribute[i]=r*cos(phi);
    speedAttribute[i+1]=r*sin(phi);
    speedAttribute[i+2]=rand();
    speedAttribute[i+3]=rand();
  }
  speedGeometry.setAttribute('orbit',new T.InstancedBufferAttribute(speedAttribute,4));
  speedGeometry.instanceCount=1680;
  const beam=add(speedGeometry,`
    uniform float p,tm,power;
    attribute vec4 orbit;
    varying vec4 tint;
    varying vec2 corner;
    void main(){
      float bang=1.-step(2.,p);
      float phase=fract(orbit.z+p*(1.24+.39*orbit.w)+.021*tm);
      float stretch=pow(orbit.w,2.);
      float travel=(.08+phase)*(.4+.8*stretch);
      vec3 q=mix(vec3(orbit.xy,phase*15.-8.),vec3(orbit.xy*travel*2.,phase*9.-3.),bang);
      vec3 d=mix(vec3(0.,0.,1.),normalize(q),bang);
      vec4 mv=modelViewMatrix*vec4(q,1.);
      vec4 end=modelViewMatrix*vec4(q-(.21+stretch*1.48)*d,1.);
      vec2 dir=normalize(mv.xy*(-end.z)+end.xy*mv.z+vec2(1.e-5));
      vec2 side=vec2(-dir.y,dir.x);
      corner=position.xy+.5;
      vec4 v=mix(end,mv,corner.x);
      v.xy+=position.y*side*(.004+.014*stretch);
      vec3 c=mix(vec3(1.,.49,.21),vec3(1.,.88,.66),orbit.z);
      if(orbit.z>.71&&bang<.5)c=vec3(.44,.81,1.);
      float a=smoothstep(.03,.22,phase)*smoothstep(.4,1.7,-mv.z);
      tint=vec4(c,power*a*(.28+.71*stretch));
      gl_Position=projectionMatrix*v;
    }`,`
    varying vec4 tint;varying vec2 corner;
    void main(){
      float stripe=1.-abs(2.*corner.y-1.);
      float trail=corner.x*corner.x*(.4+.6*smoothstep(.86,1.,corner.x));
      gl_FragColor=vec4(tint.rgb,tint.a*stripe*stripe*trail);
    }`,{power:U(1)},root,false,{side:T.DoubleSide});
  beam.material.forceSinglePass=true;
  // Neighbours in a perturbed lattice seed the 3D web. Coherent displacement
  // is shared by all particles along a thread, even at its branch points.
  const web=world(),nodes=[new T.Vector3()];
  const nodeMass=[1.0],edges=[];
  for(let i=1;i<340;i++){
    nodes.push(new T.Vector3(normal()*7.1,normal()*5.2,normal()*5.9));
    nodeMass.push(.2+rand()**2*.8);
  }
  for(let j=0;j<nodes.length;j++){
    const here=nodes[j],near=[];
    for(let k=0;k<nodes.length;k++){
      if(k===j)continue;
      const dist=nodes[k].distanceToSquared(here);
      if(dist<5.7)near.push({k,dist});
    }
    near.sort((a,b)=>a.dist-b.dist);
    for(const {k,dist} of near.slice(0,4)){
      if(k<j)continue;
      edges.push({i:j,k,r:sqrt(dist),freq:rand()*TAU,phase:rand()*TAU});
    }
  }
  const webPoints=field(68800,(a,b,k)=>{
    const edge=edges[floor(rand()*edges.length)];
    const A=nodes[edge.i],B=nodes[edge.k];
    const t=.5+.5*cos(rand()*PI),u=1-t;
    const loc=sin(t*PI),thread=floor(rand()*9)*1.22;
    const amp=.109*loc*edge.r;
    const scatter=.009+.072*rand()**3+.016*loc,swirl=t*5.8+thread;
    const m=nodeMass[edge.i]*u+nodeMass[edge.k]*t;
    a[k]=A.x*u+B.x*t+amp*(cos(edge.phase+2.3*t)+.19*sin(swirl))+scatter*normal();
    a[k+1]=A.y*u+B.y*t+amp*(sin(edge.freq+2.1*t)+.27*cos(swirl))+scatter*normal();
    a[k+2]=A.z*u+B.z*t+amp*(cos(edge.phase+3.5*t)+.24*cos(swirl))+scatter*normal();
    b[k]=m;b[k+1]=loc;b[k+2]=rand();
  },`
    void main(){
      vec3 q=position;
      float intensity=randoms.x;
      float thin=randoms.y;
      q+=thin*vec3(.012*sin(q.y*19.+tm*.27),.008*cos(q.x*15.+tm*.36),0.);
      float knot=pow(1.-thin,4.)*intensity;
      vec3 tint=mix(vec3(.19,.48,1.),vec3(.86,.76,.66),.13+.73*knot);
      float size=1.7+2.6*randoms.z+1.8*pow(randoms.z,7.);
      projectBeam(q,tint,.21+.31*intensity+.28*knot,size);
    }`,web);
  const nodePoints=field(nodes.length,(a,b,k,i)=>{
    nodes[i].toArray(a,k);
    b[k]=nodeMass[i];b[k+1]=rand();b[k+2]=rand();
  },`
    void main(){
      vec3 tint=mix(vec3(.18,.34,1.),vec3(1.,.69,.49),randoms.y*.73);
      projectBeam(position,tint,.28+randoms.x*.62,9.+randoms.x*32.);
    }`,web);
  const seed=light(web,[.85,.64,.46]);
  // M81 deprojected into a disk. The axial ratio and position angle restore
  // the observed picture at the default camera angle. A generated stellar
  // volume and a taller central bulge stand clear of this plane on orbit.
  const galaxy=world(),sheet=new T.PlaneGeometry(2.6,2.6,32,32);
  const disk=add(sheet,`
    varying vec2 tex;varying float r;
    void main(){
      float x=position.x,y=position.y;
      tex=vec2(.517+.50*(.982*x+.115*y),.52+.744*(-.19*x+.594*y));
      r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,`
    uniform sampler2D photo;
    uniform float power;
    varying vec2 tex;
    varying float r;
    void main(){
      vec3 seen=texture2D(photo,tex).rgb;
      vec2 d=min(tex,1.-tex);
      float vignette=smoothstep(.00,.16,min(d.x,d.y))*(1.-smoothstep(.84,1.26,r));
      gl_FragColor=vec4(pow(seen,vec3(.455)),power*vignette);
    }`,{photo:U(api.texture('galaxy')),power:U(.78)},galaxy,false,{side:T.DoubleSide});
  disk.material.forceSinglePass=true;
  const galaxyPoints=field(45600,(a,b,k,i)=>{
    const r=.01+rand()**1.22;
    const theta=PI*(i%2)+1.32+3.58*Math.log(.19+r)+normal()*(.13+.86*r**3);
    const near=exp(-10.*r);
    const width=.006+.044*rand()**2;
    a[k]=r*cos(theta)+width*normal();a[k+1]=r*sin(theta)+width*normal();
    a[k+2]=normal()*(.026+.275*near)+.032*sin(2*theta+.23)*r;
    b[k]=r;b[k+1]=rand();b[k+2]=rand();
  },`
    void main(){
      float r=randoms.x;
      vec3 tint=mix(vec3(1.,.69,.38),vec3(.35,.71,1.),smoothstep(.12,.47,r));
      vec3 q=position;
      q.xy=spin(q.xy,.02*sin(p+tm*.1));
      float star=pow(randoms.z,14.);
      float a=1.-smoothstep(.6,1.03,r);
      projectBeam(q,tint,a*(.17+star*.69),1.05+star*4.8);
    }`,galaxy);
  const core=light(galaxy,[1.,.8,.59],.16);
  const surroundings=field(1800,(a,b,k)=>{
    a[k]=normal()*10.;a[k+1]=normal()*9.;a[k+2]=normal()*8.;
    b[k]=rand();b[k+1]=rand();b[k+2]=rand();
  },`
    void main(){
      vec3 q=position;
      q.z=mod(q.z+8.+(p-7.15)*7.,14.)-8.;
      float luminous=pow(randoms.z,7.);
      vec3 tint=mix(vec3(.61,.86,1.),vec3(1.,.79,.51),randoms.x);
      projectBeam(q,tint,(.17+luminous*.86)*smoothstep(-8.,-6.,q.z),2.+14.*luminous);
    }`);

  return function({p,t,low,mobile}){
    beat.value=p;clock.value=t;
    quality.value=low?.93:(mobile?1.18:1.29);
    const envelope=(a,b,c,d)=>sm(a,b,p)*sm(d,c,p);
    const rise=sm(.49,1.19,p),flashTime=gaussian(p-.836,.073);
    const burn=envelope(.465,.75,1.04,1.56),gas=envelope(.59,.91,1.48,2.57);
    const firstLight=envelope(3.38,3.92,4.1,4.73);
    const night=envelope(4.16,4.72,5.72,6.65);
    const crush=sm(5.,5.87,p),dawn=envelope(5.32,5.89,6.34,6.87);
    const shock=gaussian(p-5.842,.088),retreat=sm(6.02,6.89,p);
    paint(flash,burn*(1.43+1.56*flashTime)+firstLight*.95+.67*gaussian(p-3.085,.075));
    flash.scale.setScalar(.36+rise*8.+9.*flashTime+firstLight*2.);
    paint(flames,gas*.86+firstLight*.32);
    flames.scale.setScalar(p<3?.05+rise*rise*2.82+sm(1.18,2.44,p)*5.:4.8);
    flames.rotation.set(.21*p,.87*p+t*.019,-.11*p);
    paint(chill,firstLight*.72+night*(.39+.39*crush)+dawn*.49);
    chill.scale.set(5.-crush*3.7,3.1-crush*1.9,4.-crush*2.4);
    chill.rotation.set(.12*p,.15*t+.14*p,.42);
    chill.material.uniforms.morph.value=.67*crush;
    show(expansion,.82*gas+night*.47,low);
    expansion.scale.setScalar(p<3?.07+rise*4.86+3.*sm(1.22,2.23,p):4.82-4.11*crush);
    expansion.rotation.set(.18,.11*p,.13*p);
    const rays=gaussian(p-.965,.22)+firstLight;
    paint(beam,.94*rays);beam.geometry.instanceCount=low?880:1680;
    const plasma=envelope(1.19,1.83,2.26,2.96),squeeze=sm(2.17,2.88,p);
    show(streams,plasma,low);
    braid.scale.setScalar(1.23-.83*squeeze);
    braid.rotation.set(.11+.19*sin(t*.31),.14*(p-2.),.13*p);
    quarks.forEach((q,j)=>{
      const a=TAU*j/3+p*.87+t*.067+1.27;
      q.position.set(.55*cos(a),.55*sin(a),-.36);
      q.scale.setScalar(2.36+.13*sin(t*1.75+j));
      paint(q,plasma);
    });
    const bind=sm(2.41,3.03,p),flight=sm(3.15,3.9,p);
    const combine=envelope(2.32,2.79,3.36,3.83);
    fusion.rotation.set(.39+(p-3)*.64,.46+(p-3)*1.89+.08*t,.44);
    const diameter=(.48+.43*bind)*(1-.935*flight);
    const span=diameter*(.345+2.9*pow(1.-bind,2.));
    nucleusCloud.forEach(({body,rim},i)=>{
      const x=i<2?1:-1,y=i%2?1:-1;
      body.position.set(x*span,y*span,x*y*span);
      body.scale.setScalar(.5*diameter);
      paint(body,combine);
      rim.position.copy(body.position);
      rim.scale.setScalar(diameter*5.5);paint(rim,combine*.63);
    });
    const R=(.008+.49*sm(5.49,5.955,p))*(1.-.984*retreat);
    paint(hearth,dawn);hearth.scale.setScalar(R);
    paint(flare,dawn*(1.16+.78*shock));
    flare.scale.setScalar(R*14.+shock*11.);
    const lattice=envelope(6.05,6.87,7.16,7.83);
    show(webPoints,lattice,low);show(nodePoints,lattice,false);
    paint(seed,lattice*.98);seed.scale.setScalar(1.57);
    web.scale.setScalar(.77+2.12*pow(p-7.,2.));
    web.rotation.set(.22*(p-7.),.91*(p-7.)+.035*sin(.18*t),-.21);
    const drift=envelope(7.12,7.64,8.32,8.71);
    const island=envelope(7.23,7.88,8.32,8.75);
    show(surroundings,drift,low);
    show(galaxyPoints,island,low);paint(disk,.91*island);
    paint(core,.37*island);core.scale.setScalar(2.38);
    const advance=sm(7.32,7.94,p),dive=sm(8.12,8.86,p);
    galaxy.scale.setScalar((.14+2.93*advance+8.21*dive)*(mobile?.81:1));
    galaxy.rotation.set(.90+.72*(1.-advance)-.65*dive,-.055,.73*(p-8.)+.045*sin(.16*t));
    galaxy.position.z=-1.19*(1.-advance)+1.86*dive;
  };
};
