/*
 * ORIGINS / Tide
 * A raindrop, two daughter cells, long chains of photosynthetic microbes,
 * and a Cambrian radiodont. Everything is generated from curves and surfaces.
 * Morphology reference: Royal Ontario Museum, The Burgess Shale,
 * https://burgess-shale.rom.on.ca/fossils/anomalocaris-canadensis/
 * Shape, colours, scales and the transition between eras are interpretive.
 */
window.buildTide = function buildTide(T, root, api) {
  'use strict';
  const {cos,sin,sqrt,abs,pow,PI,min,max}=Math, tau=2*PI;
  const smooth=(a,b,p)=>{const v=min(1,max(0,(p-a)/(b-a)));return v*v*(3-2*v)};
  const envelope=(a,b,c,d,p)=>smooth(a,b,p)*(1-smooth(c,d,p));
  let seed=1842783;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const attr=(a,n=3)=>new T.Float32BufferAttribute(a,n);
  const group=parent=>{const g=new T.Group();parent.add(g);return g};
  const shared={clock:{value:0},phase:{value:0},pinch:{value:0},pixel:{value:1}};
  // A single, tileable noise field feeds the shell, pores and carapace.
  const dots=new Uint8Array(128*128);
  for(let i=0;i<dots.length;i++)dots[i]=rng()*255;
  const grain=new T.DataTexture(dots,128,128,T.RedFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;
  grain.needsUpdate=true;
  shared.ditherTex={value:grain};
  const base=`
    uniform float clock,phase,pinch,pixel,fade;
    uniform sampler2D ditherTex;
    varying vec3 P,V;
    varying vec2 coord;
    varying vec4 tags;
    float sq(float a){return a*a;}
    float vein(vec3 p) {
      return texture2D(ditherTex,(p.xy+p.z*vec2(-.78,.39))*.21).r;
    }
    float skin(vec3 p) {
      return .52*vein(p)+.31*vein(p.zxy*2.36)+.17*vein(p.yzx*6.7);
    }
    float shafts(vec3 u,float t) {
      vec2 k=u.xz*vec2(10.,8.)+u.y*vec2(3.,-3.);
      float a=sin(k.x+sin(1.4*k.y+.7*t)+t);
      float b=sin(k.y+sin(k.x+.94*t)-.61*t);
      return pow(max(0.,1.-.8*abs(a+b)),7.);
    }
  `;
  function draw(parent,geometry,vert,frag,order,options={}) {
    const {point=false,write=false,add=false,uniforms={}}=options;
    const material=new T.ShaderMaterial({
      uniforms:{...shared,fade:{value:0},...uniforms},
      vertexShader:base+vert,fragmentShader:base+frag,transparent:true,
      side:point?T.FrontSide:T.DoubleSide,depthWrite:write,
      blending:add?T.AdditiveBlending:T.NormalBlending
    });
    material.forceSinglePass=true;
    const obj=point?new T.Points(geometry,material):new T.Mesh(geometry,material);
    obj.renderOrder=order;obj.frustumCulled=false;parent.add(obj);
    return obj;
  }
  function show(obj,f){
    obj.visible=f>.0005;
    obj.material.uniforms.fade.value=f;
  }
  function points(n,sample){
    const pos=[],data=[];
    for(let i=0;i<n;i++){
      const [x,y,z,a,b,c,d]=sample(i);
      pos.push(x,y,z);data.push(a,b,c,d);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',attr(pos));geo.setAttribute('info',attr(data,4));
    return geo;
  }
  // A patch can wrap around a body, sweep along a tube, or form a paired fin.
  function surface(){
    let pos=[],data=[],uv=[],index=[];
    return {
      patch(n,m,fn){
        const base=pos.length/3;
        for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
          const u=i/n,v=j/m;
          const [x,y,z,a=0,b=0,c=0,d=0]=fn(u,v);
          pos.push(x,y,z);data.push(a,b,c,d);uv.push(u,v);
          if(i<n&&j<m){
            const k=base+i*(m+1)+j,l=k+m+1;
            index.push(k,l,l+1,k,l+1,k+1);
          }
        }
      },
      finish(){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',attr(pos));geo.setAttribute('uv',attr(uv,2));
        geo.setAttribute('info',attr(data,4));geo.setIndex(index);
        return geo;
      }
    };
  }
  const air=group(root),life=group(root),light=group(root),reef=group(root);

  // OCEANS. Wind-sheared sheets of rain lead to one lens of water.
  const rainGeo=surface();
  for(let i=0;i<1250;i++){
    const x=(rng()-.5)*11,y=rng(),z=rng()*6-3.5,k=rng(),l=rng();
    rainGeo.patch(1,1,(u,v)=>[x,y,z,k,l,u,v]);
  }
  const rain=draw(air,rainGeo.finish(),`
    attribute vec4 info;
    void main(){
      vec3 p=position;
      float fall=phase*9.+clock*.78;
      float h=fract(p.y-fall*(.46+.36*info.x));
      p.x+=h*1.65-.825+(info.z-.5)*(.003+.005*info.y);
      p.y=(h-.5)*8.;
      p.xy+=info.w*vec2(.21,1.)*(.045+.139*info.x);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      tags=vec4(info.xy,info.w,smoothstep(.5,2.,-mv.z));
    }
  `,`
    void main(){
      vec3 tint=mix(vec3(.36,.64,.94),vec3(1.,.88,.65),pow(tags.y,5.));
      gl_FragColor=vec4(tint,fade*tags.w*(.09+.4*tags.y)*(1.-tags.z));
    }
  `,1,{add:true});
  const lens=draw(air,new T.SphereGeometry(1,50,38),`
    void main(){
      vec3 q=position;
      q.xz*=1.-q.y*.15;
      q.y*=1.12+.11*sin(phase*22.);
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      P=position;
      gl_Position=projectionMatrix*vec4(V,1.);
    }
  `,`
    void main(){
      if(!gl_FrontFacing)discard;
      vec3 n=normalize(cross(dFdx(V),dFdy(V))),eye=normalize(-V);
      float edge=pow(1.-max(0.,dot(n,eye)),2.);
      vec3 ray=refract(-eye,n,.748);
      vec3 h=reflect(-eye,n);
      float cloud=skin(ray*2.5)-.5;
      float band=abs(ray.y+.08+.1*cloud);
      vec3 col=mix(vec3(.027,.136,.202),vec3(.22,.52,.72),smoothstep(.08,.36,band));
      col+=vec3(1.,.41,.09)*exp(-band*13.)*(.8+cloud);
      col+=vec3(1.,.9,.7)*pow(max(dot(h,normalize(vec3(.74,.4,.37))),0.),130.);
      col+=vec3(.5,.95,1.)*(edge*1.15+pow(max(h.y,0.),8.)*.68);
      gl_FragColor=vec4(col,fade*clamp(.39+.89*edge+col.r,.0,.99));
    }
  `,4);
  // MEMBRANE. Two connected halves form a common shell until the central
  // radius contracts to zero. The topology then permits physical separation.
  const shell=surface();
  shell.patch(54,70,(u,v)=>[.5-.5*cos(PI*u),cos(tau*v),sin(tau*v)]);
  const skinGeo=shell.finish();
  const plasmaVert=`
    uniform float signX;
    void main(){
      float u=position.x;
      float r=sqrt(max(0.,mix(1.-u*u,4.*u*(1.-u),pinch)));
      vec3 q=vec3(signX*u*(1.16+.31*pinch),position.yz*r*(.84-.105*pinch));
      q.yz*=1.+.019*sin(q.x*7.+q.y*4.+clock*.85)+.012*sin(q.z*8.+q.y*7.-clock);
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      P=q;
      gl_Position=projectionMatrix*vec4(V,1.);
    }
  `;
  const plasmaFrag=`
    void main(){
      vec3 n=normalize(cross(dFdx(V),dFdy(V))),e=normalize(-V);
      float rim=1.-abs(dot(n,e));
      float m=skin(P*1.57+clock*.015);
      float grains=vein(P*4.8);
      vec3 h=reflect(-e,n);
      float film=.4+.46*sin(17.*m+7.*rim+P.y*6.);
      vec3 base=mix(vec3(.01,.38,.45),vec3(.56,.94,.57),film*.54);
      base*=.41+.72*m+.14*grains;
      base+=vec3(.14,.58,.53)*(pow(rim,1.8)+.39*shafts(P,.5*clock));
      base+=vec3(.73,.98,1.)*pow(rim,6.);
      base+=vec3(.8,.98,1.)*(pow(max(h.y,0.),8.)*.6+pow(max(-h.x,0.),21.)*.48);
      base+=vec3(1.,.87,.38)*smoothstep(.87,1.,grains)*.34;
      float a=clamp(.099+.9*pow(rim,1.65)+.45*sq(m)+.21*max(h.y,0.),.06,.95);
      gl_FragColor=vec4(base,a*fade);
    }
  `;
  const scatter=points(1150,()=>{
    let x,y,z;do{x=rng()*2-1;y=rng()*2-1;z=rng()*2-1}while(x*x+y*y+z*z>.81);
    return [x,y,z,rng(),rng(),rng(),rng()];
  });
  const partVert=`
    attribute vec4 info;
    uniform float signX;
    void main(){
      vec3 q=position*.56;
      q.x*=.8+.2*pinch;
      q.x+=signX*(.5+.235*pinch);
      q+=.036*sin(position.yzx*14.+clock*.8+info.xyz*7.);
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      gl_Position=projectionMatrix*vec4(V,1.);
      gl_PointSize=clamp(pixel*(.006+.042*pow(info.x,5.))/max(.5,-V.z),1.,21.);
      tags=info;
    }
  `;
  const particleFrag=`
    void main(){
      vec2 z=gl_PointCoord-.5;
      float r=dot(z,z)*4.;
      if(r>1.)discard;
      vec3 ink=mix(vec3(.41,1.,.88),vec3(1.,.63,.1),smoothstep(.59,.65,tags.y));
      gl_FragColor=vec4(ink,fade*pow(1.-r,1.7)*(.21+.62*tags.z));
    }
  `;
  const coil=surface();
  coil.patch(540,5,(u,v)=>{
    const a=u*tau;
    const r=.246+.092*cos(a*5)+.041*sin(a*21);
    return [r*cos(a*3)+.008*sin(v*tau),r*sin(a*3)+.008*cos(v*tau),.155*sin(a*5)+.046*cos(a*19)+.008*sin(v*tau),u,v];
  });
  const coilGeo=coil.finish();
  const halves=[-1,1].map(signX=>{
    const g=group(life);
    const uniforms={signX:{value:signX}};
    const membrane=draw(g,skinGeo,plasmaVert,plasmaFrag,12,{uniforms});
    const specks=draw(g,scatter,partVert,particleFrag,10,{point:true,add:true,uniforms});
    const strand=draw(g,coilGeo,`
      uniform float signX;
      void main(){
        vec3 q=position;
        q+=.024*sin(q.yzx*11.+clock*.6);
        q.x+=signX*(.51+.225*pinch);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
        coord=uv;
      }`,`
      void main(){
        vec3 gold=mix(vec3(.41,.90,.77),vec3(1.,.78,.38),.51+.46*sin(coord.x*75.+clock));
        gl_FragColor=vec4(gold,fade*.58);
      }`,9,{add:true,uniforms});
    return {g,membrane,specks,strand,signX};
  });
  // OXYGEN. Free strands turn like necklaces in the thermocline.
  const chain=surface();
  for(let j=0;j<11;j++){
    let x=(rng()-.5)*6,y=(rng()-.5)*5,z=-.7-rng()*3.7,k=rng()*tau;
    if(j===0){x=0;y=.03;z=.3;k=1.44}
    else if(j===1){x=.3;y=-1;z=.1;k=3.62}
    const r=j===0?.134:j===1?.097:.056+.079*rng(),N=j<=1?23:16;
    for(let i=0;i<N;i++) {
      const d=(i-(N-1)/2)*r*1.92;
      chain.patch(j<2?13:8,j<2?18:10,(u,v)=>{
        const a=PI*u,b=tau*v;
        const radial=r*sin(a);
        return [x+d+r*cos(a)*1.03,y+radial*cos(b),z+radial*sin(b),k,j,i,r];
      });
    }
  }
  const plankton=draw(light,chain.finish(),`
    attribute vec4 info;
    void main(){
      vec3 q=position;
      float lat=q.x+info.x;
      q.y+=.33*sin(1.63*lat+clock*.31)+.5*q.x*sin(info.x)+.74*(phase-19.);
      q.z+=.36*sin(lat+clock*.28);
      q.x+=.18*sin(.44*clock+info.x);
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      P=position;
      tags=info;coord=uv;
      gl_Position=projectionMatrix*vec4(V,1.);
    }
  `,`
    void main(){
      if(!gl_FrontFacing) discard;
      vec3 n=normalize(cross(dFdx(V),dFdy(V))),e=normalize(-V);
      float rim=1.-max(dot(n,e),0.);
      float m=skin(P*4.3),k=pow(max(0.,1.-sin(coord.x*3.14159)),4.);
      float glint=pow(max(0.,reflect(-e,n).y),7.);
      vec3 c=mix(vec3(.014,.22,.086),vec3(.72,.94,.34),smoothstep(.26,.84,m));
      c*=.47+.36*n.y+.13*sin(tags.z*13.);
      c+=vec3(.74,.91,.31)*(pow(rim,1.72)+.49*k+.32*shafts(P,.68*clock));
      c+=vec3(.76,1.,.86)*glint*.88;
      float fog=smoothstep(6.,11.,-V.z);
      gl_FragColor=vec4(mix(c,vec3(.05,.37,.34),fog),fade*(.93-.61*fog));
    }
  `,8,{write:true});
  const motes=draw(light,points(370,()=>[(rng()-.5)*7,rng(),rng()*5-3,rng(),rng(),rng(),rng()]),`
    attribute vec4 info;
    void main(){
      vec3 q=position;
      float h=fract(q.y+(phase-18.)*(.39+.61*info.z)+clock*.053*(.6+.37*info.y));
      q.y=(h-.5)*6.;
      q.x+=.088*sin(clock*.69+info.y*8.+h*14.);
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      gl_Position=projectionMatrix*vec4(V,1.);
      gl_PointSize=clamp(pixel*(.007+.125*pow(info.x,5.))/max(-V.z,.5),1.,67.);
      tags=vec4(info.xyz,smoothstep(.0,.12,h)*(1.-smoothstep(.86,1.,h)));
    }
  `,`
    void main(){
      vec2 d=2.*gl_PointCoord-1.;float r=length(d);
      if(r>=1.)discard;
      float halo=.08+.56*pow(r,5.)+.9*exp(-33.*sq(length(d+vec2(.39,.52))));
      halo+=.32*exp(-37.*sq(length(d-vec2(.36,.64))));
      gl_FragColor=vec4(.65,1.,.93,halo*fade*tags.w*(.38+.59*tags.y));
    }
  `,18,{point:true,add:true});

  // RADIODONT. A single indexed mesh stores the paired swimming lobes, tail
  // fan, eyes, stalks, segmented frontal appendages and their ventral spines.
  // Fourth tag = distance from the rib where the wave begins.
  const animal=surface();
  function oval(x,y,z,rx,ry,rz,kind,n=16,l=20){
    animal.patch(n,l,(u,v)=>{
      const a=u*PI,b=v*tau,s=sin(a);
      return [x+rx*cos(a),y+ry*s*cos(b),z+rz*s*sin(b),kind,0,0,0];
    });
  }
  const vector=p=>new T.Vector3(...p);
  function tube(path,radius,kind,n,m){
    const center=[],a=[],b=[];
    for(let i=0;i<=n;i++){
      const u=i/n,c=vector(path(u));
      const tangent=vector(path(min(1,u+.001))).sub(vector(path(max(0,u-.001)))).normalize();
      const normal=new T.Vector3().crossVectors(tangent,abs(tangent.z)<.93?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
      center.push(c);
      a.push(normal);
      b.push(new T.Vector3().crossVectors(tangent,normal));
    }
    animal.patch(n,m,(u,v)=>{
      const i=Math.round(n*u),r=radius(u);
      const q=center[i].clone().addScaledVector(a[i],r*cos(v*tau)).addScaledVector(b[i],r*sin(v*tau));
      return [q.x,q.y,q.z,kind,0,0,0];
    });
  }
  function taper(u){return (.99-.65*u)*min(1,sqrt(u*8.),sqrt((1-u)*8.))}
  // Dorsal ridge and overlapping tergites
  animal.patch(160,32,(u,v)=>{
    const a=v*tau;
    const x=-.8+1.97*u, ridges=pow(.5+.5*cos(16*tau*u),2);
    const r=taper(u)*(.927+.078*ridges);
    return [x,.067*sin(u*4.)+r*.217*cos(a),r*.304*sin(a),0,ridges,u,0];
  });
  oval(-.724,.022,0,.331,.176,.291,1,24,36);
  oval(-.814,.115,0,.227,.09,.199,1);
  for(const sign of [-1,1]){
    // A rounded plate between the stalk and body
    oval(-.738,.06,.235*sign,.174,.082,.086,1);
    tube(u=>[-.78-.085*u,.06+.14*u,sign*(.176+.206*u)],u=>.048-.019*u,1,5,12);
    oval(-.865,.205,.385*sign,.086,.085,.076,4,22,24);
    // Bent capture arms with 14 articulated segments
    function arm(u){
      const a=-.31+u*1.77;
      return [-.969-.394*sin(a)-.114*u,-.02-.4*(1.-cos(a))-.173*u,sign*(.137+.143*sin(u*2.36))];
    }
    tube(arm,u=>(.082-.061*u)*(.77+.23*pow(abs(sin(tau*7*u)),.5)),3,112,16);
    for(let j=2;j<14;j++){
      const a=(j+.3)/14,b=arm(a),len=(.17-.091*a)*(j%2?.7:1);
      const dx=.17+.82*a,dy=.9-.51*a;
      for(const k of [-1,1]){
        tube(u=>[b[0]+len*u*(dx+.25*u),b[1]-len*u*(dy+.07*u),b[2]+k*len*u*.28],
             u=>.022*(1.-u),5,4,6);
      }
    }
    // Metachronal waves are evaluated on the GPU. The moving crest travels
    // from the anterior attachment to the trailing ends.
    for(let j=0;j<16;j++){
      const u=j/15,f=taper(.13+.77*u),x0=-.605+1.56*u;
      const height=(.51+.22*sin(u*PI))*f*(j<3?.56+j*.12:1.);
      const halfWidth=.124*f+.055;
      animal.patch(15,13,(a,b)=>{
        const b2=b*2-1,fan=(1.-pow(a,3))**.58;
        const d=height*a;
        const x=x0+(.075+.262*a)*a+halfWidth*fan*b2;
        const y=.051*sin(.5+u*3.3)-.036-.074*pow(a,1.24)+.046*(1.-b2*b2)*fan;
        const z=(.12*f+d)*sign;
        return [x,y,z,2,j,sign,a];
      });
    }
    for(let j=0;j<3;j++) {
      animal.patch(20,13,(a,b)=>{
        const h=b*2-1,fan=pow(1.-a*a,.66);
        const x=.852+.114*j+a*(.49+.033*j)+.135*h*fan;
        const y=-.02+.084*j+(.18+.19*j)*a+.041*sin(a*PI);
        const z=sign*(.044+a*(.53-.11*j)-.046*h*fan);
        return [x,y,z,6,j,sign,a];
      });
    }
  }
  const swimmer=draw(reef,animal.finish(),`
    attribute vec4 info;
    void main(){
      float s=clock*3.8+phase*11.;
      vec3 q=position;
      float x=q.x;
      float lobe=step(1.5,info.x)*(1.-step(2.5,info.x));
      float crest=sin(s-1.79*info.w-info.y*.61);
      q.y+=lobe*info.w*(.122*crest-.034*info.w);
      q.z-=lobe*info.z*info.w*info.w*.037*crest*crest;
      float arc=smoothstep(-.91,1.7,x);
      q.z+=.126*arc*sin(s*.53-2.62*x);
      q.y+=.088*arc*sin(s*.48-2.75*x);
      q.y+=.033*smoothstep(.99,1.38,-x)*sin(s*.67);
      P=position;
      tags=info;coord=uv;
      V=(modelViewMatrix*vec4(q,1.)).xyz;
      gl_Position=projectionMatrix*vec4(V,1.);
    }
  `,`
    void main(){
      vec3 N=normalize(cross(dFdx(V),dFdy(V)));
      vec3 E=normalize(-V),L=normalize(vec3(-.38,.82,.22));
      float trans=1.-max(0.,dot(N,E));
      float h=skin(P*2.);
      float glint=shafts(P*1.65,clock*.8);
      vec3 shell=mix(vec3(.047,.184,.185),vec3(.63,.27,.12),smoothstep(.21,.64,h));
      float shine=.24;
      float ambient=clamp(.82+P.y*.84+abs(P.z)*.28,.53,1.);
      float rim=pow(trans,2.);
      float strip=step(.5,fract(coord.x*15.));
      if(tags.x<.5){
        shell=mix(shell,vec3(.92,.59,.2),.34*tags.y);
        float ridge=sin(100.53*coord.x+sin(6.28*coord.y)*.65);
        shell*=.84+.22*ridge;
      }else if(tags.x<1.5){
        shell=mix(shell,vec3(.96,.46,.12),.26+.5*pow(trans,3.));
      }else if(abs(tags.x-2.)<.5 || tags.x>5.5){
        float rib=pow(.5+.5*sin(coord.y*67.+coord.x*3.+h*1.2),6.);
        float pulse=sin(tags.y*.77+clock*2.6+coord.x*6.);
        float amber=smoothstep(.62,.96,coord.x);
        float line=smoothstep(.84,1.,coord.y)+1.-smoothstep(.00,.08,coord.y);
        vec3 base=mix(vec3(.045,.26,.29),vec3(.13,.67,.6),.5+.43*pulse);
        base*=.51+.55*h;
        shell=mix(base,vec3(.97,.47,.19),amber+.32*line);
        shell+=vec3(.32,.34,.26)*rib+.2*line;
        ambient=.8+.25*coord.x;
        shine=.47;
      }else if(tags.x<3.5){
        shell=mix(shell,vec3(.94,.42,.086),.62);
        shell*=.65+.46*pow(abs(sin(43.9823*coord.x)),.5);
      }else if(tags.x<4.5){
        vec3 R=reflect(-E,N);
        vec2 k=vec2(coord.x*21.,coord.y*39.);
        float facet=pow(.5+.5*cos(k.x*6.28+sin(k.y*6.28))*cos(k.y*6.28),5.);
        vec3 col=vec3(.008,.027,.041)+vec3(.041,.17,.15)*facet;
        col+=vec3(.17,.54,.61)*rim;
        col+=vec3(.14,.5,.55)*pow(max(0.,R.y),6.);
        col+=vec3(1.,1.,.86)*pow(max(0.,dot(R,L)),66.);
        gl_FragColor=vec4(col,fade);
        return;
      }else shell=vec3(.9,.67,.37);
      float diffuse=max(0.,dot(N,L));
      float highlight=pow(max(dot(reflect(-L,N),E),0.),32.);
      vec3 col=shell*(.55+.58*diffuse+.39*glint)*ambient;
      col+=vec3(.32,.83,.95)*(rim*.49+.56*highlight*shine);
      col+=vec3(.53,.82,.72)*max(0.,N.y)*(.134+glint*.156);
      col+=vec3(1.,.88,.61)*highlight*.29;
      col+=.12*(vein(P*6.)-.5);
      col=mix(col,vec3(.048,.35,.39),smoothstep(5.63,11.,-V.z)*.7);
      gl_FragColor=vec4(col,fade);
    }
  `,15,{write:true});
  return function renderTide({p,t,low,mobile}){
    shared.clock.value=t;
    shared.phase.value=p;
    shared.pixel.value=low?715:mobile?880:1220;
    air.visible=p>16.55&&p<17.76;
    life.visible=p>17.42&&p<18.94;
    light.visible=p>18.36&&p<20.63;
    reef.visible=p>19.35&&p<20.88;
    if(air.visible) {
      show(rain,envelope(16.55,16.93,17.31,17.65,p));
      rain.geometry.setDrawRange(0,low?3900:7500);
      show(lens,envelope(17.01,17.29,17.48,17.76,p));
      const plunge=smooth(17.08,17.77,p);
      lens.position.set(.14-.22*plunge,1.53-1.86*smooth(17.04,17.66,p),-.13+.33*plunge);
      lens.rotation.z=-.13*(1.-plunge);
      lens.scale.setScalar(.014+.051*plunge+.718*pow(plunge,2.6));
    }
    if(life.visible) {
      const age=envelope(17.42,17.79,18.48,18.94,p);
      const division=smooth(17.73,18.19,p),apart=smooth(18.19,18.81,p);
      const pinch=1-pow(1-division,1.62);
      shared.pinch.value=pinch;
      const spin=smooth(17.53,18.81,p);
      life.rotation.set(.29*sin(.49*t),.61-.96*spin+.152*sin(.47*t),.59-.28*spin+.07*cos(t*.65));
      life.scale.setScalar((.37+.66*smooth(17.45,17.97,p))*(1-.82*smooth(18.36,18.96,p)));
      life.position.y=-.15+.19*smooth(17.53,17.9,p);
      for(const {g,signX,membrane,specks,strand} of halves){
        g.position.x=signX*apart*1.3;
        g.position.y=signX*apart*.21;
        g.rotation.y=signX*.52*apart;
        g.rotation.z=signX*apart*.5;
        show(membrane,age);show(specks,age);show(strand,age);
      }
      scatter.setDrawRange(0,low?590:1150);
    }
    if(light.visible){
      const oxygen=smooth(18.37,19.38,p);
      light.rotation.set(-.13,.46-.88*oxygen,.34+.16*sin(.24*t));
      light.position.set(.21-.41*oxygen,-.14+.38*oxygen,-2.+2.39*oxygen);
      show(plankton,envelope(18.41,18.93,19.23,19.85,p));
      show(motes,envelope(18.36,18.98,19.27,20.63,p)*(1.-.65*smooth(19.22,19.97,p)));
      motes.geometry.setDrawRange(0,low?182:370);
    }
    if(reef.visible) {
      const swim=smooth(19.35,20.89,p),close=smooth(20.21,20.87,p);
      show(swimmer,envelope(19.35,19.85,20.39,20.88,p));
      const angle=.98-.94*swim+.27*close+.083*sin(.66*t);
      swimmer.position.set(1.96-4.62*swim-1.61*close,.55-1.12*swim+.078*sin(1.04*t),-2.69+5.44*swim);
      swimmer.rotation.set(.56+.22*sin(swim*6.28+.16*t),angle,.17+.085*sin(t*.53));
      swimmer.scale.setScalar((mobile?.88:1.05)*(.92+.17*swim));
    }
  };
};
