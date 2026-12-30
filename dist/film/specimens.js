// The same WebGL renderer and perspective camera serve the celestial
// and microscopic scales. Units are local to the subject in each shot.
window.specimens = function(T,api,soft){
 const {sin,cos,PI,pow,sqrt,max,min}=Math, tau=PI*2;
 function mineral(warm){
   const a=document.createElement('canvas');a.width=a.height=384;
   const ctx=a.getContext('2d'),pixels=ctx.createImageData(384,384),rgb=pixels.data;
   for(let i=0;i<384*384;i++){
     const x=(i%384)*tau/384,y=(i>>0)/384*tau/384;
     const f=.62+.21*sin(9*y+1.73*sin(2*x+3*y))+.085*sin(51*y+sin(4*x))+.08*sin(731*i);
     rgb.set(warm?[223*f,87*f,35*f,255]:[62*f,211*f,126*f,255],i*4)
   }
   ctx.putImageData(pixels,0,0);const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;return tex
 }
 const registry=new Map(),V=(...args)=>new T.Vector3(...args);
 const sphere=new T.SphereGeometry(1,soft?24:64,soft?16:40);
 const paint=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.41,metalness:.09,...options});
 const amber=paint(0xff8228,{emissive:0x732205}),blue=paint(0x95d9e8,{metalness:.38}),ruby=paint(0xcc2413,{emissive:0x470302,roughness:.25});
 const water=paint(0x91dbff,{transparent:true,opacity:.21,roughness:.08,depthWrite:false,side:T.DoubleSide});
 function mesh(group,geo,mat,x=0,y=0,z=0){
   const a=new T.Mesh(geo,mat);group.add(a);a.position.set(x,y,z);return a
 }
 function ball(group,r,mat,...pos){const a=mesh(group,sphere,mat,...pos);a.scale.setScalar(r);return a}
 function tube(group,points,r,mat){return mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),max(12,points.length*2),r,10,false),mat)}
 function group(parent){const a=new T.Group();parent.add(a);return a}
 function halo(parent,r,col,strength){const a=api.glow(r,col,strength);parent.add(a);return a}
 function distort(geo,f){
   const p=geo.attributes.position;
   for(let i=0;i<p.count;i++)p.setXYZ(i,...f(p.getX(i),p.getY(i),p.getZ(i)));
   geo.computeVertexNormals();return geo
 }
 // A view-space material capture, shared by WebGL and the CPU depth renderer.
 // Surface scattering, a broad soft box, grazing light and two reflected arcs.
 const caps=new Map(),ease=(a,b,x)=>{const k=max(0,min(1,(x-a)/(b-a)));return k*k*(3-2*k)};
 function optics(name,pigment,edge,fire=0){
   if(caps.has(name))return caps.get(name);
   const N=384,canvas=document.createElement('canvas');canvas.width=canvas.height=N;
   const c=canvas.getContext('2d'),im=c.createImageData(N,N),out=im.data;
   const haze=new Float32Array(65536);
   let s=55473;for(let i=0;i<haze.length;i++)haze[i]=(s=Math.imul(s,16807)>>>0)/4294967296;
   function noise(x,y){
     let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
     const at=(i,j)=>haze[(i&255)+((j&255)<<8)];
     return (1-b)*(at(i,j)*(1-a)+at(i+1,j)*a)+b*(at(i,j+1)*(1-a)+at(i+1,j+1)*a)
   }
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){
     let x=2*(i+.5)/N-1,y=1-2*(j+.5)/N;
     const r=sqrt(x*x+y*y);if(r>1){x/=r;y/=r}
     const z=sqrt(max(0,1-x*x-y*y)),rim=(1-z)**2;
     const f=noise(x*12+18,y*12)+.55*noise(x*31,y*31)+.29*noise(x*82,y*82)+.21*noise(x*172,y*172);
     const light=max(0,.56*x+.78*y+.13*z),back=max(0,-.76*x-.47*y+.28*z);
     const flame=(.4+f*.53)*(.09+light*.88+fire*.27+.22*back*back);
     const band=Math.exp(-((z-.29)**2)*67)*back**3;
     const gloss=max(0,x*.426+y*.601+z*.675)**98;
     const high=.87*gloss+.53*band+(.3+.67*light)*rim+.22*fire*(f**3);
     const p=(j*N+i)*4;
     for(let k=0;k<3;k++)out[p+k]=pigment[k]*flame+edge[k]*(.06+.84*rim+high)+gloss*116;
     out[p+3]=255
   }
   c.putImageData(im,0,0);
   const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshMatcapMaterial({matcap:tex});mat.userData.cap=im;
   caps.set(name,mat);return mat
 }
 const gold=()=>optics('oxygen',[225,78,21],[255,191,104],.38);
 const pearl=()=>optics('hydrogen',[108,157,172],[174,237,255],.09);
 const heme=()=>optics('blood',[186,25,12],[253,110,52],.09);
 function build(id){
   const scene=new T.Scene(),root=group(scene),moves=[];
   let seed=4188+id;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const key=new T.DirectionalLight(0xffe1b8,3.5),edge=new T.DirectionalLight(0x94e6ff,4.8);
   key.position.set(3,5,3);edge.position.set(-3,1,-4);
   scene.add(key,edge,new T.HemisphereLight(0xdff4ff,0x372030,1.1));
   function bubble(parent,r,x,y,z){
     const a=group(parent);a.position.set(x,y,z);ball(a,r,water);
     const skin=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
       vertexShader:'varying vec3 n; varying vec3 e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
       fragmentShader:'varying vec3 n; varying vec3 e;void main(){vec3 N=normalize(n);float f=1.-abs(dot(N,normalize(e)));float h=pow(max(0.,dot(N,normalize(vec3(.45,.68,.56)))),60.);gl_FragColor=vec4(.66,.87,1.,.94*pow(f,2.)+h);}'});
     ball(a,r*1.002,skin);return a
   }
   function molecule(parent,mode){
     const atom=id===16||id===19?gold():ruby;
     const g=group(parent),ox=ball(g,.52,atom);
     const h2o=mode==='water',other=ball(g,h2o?.31:.52,h2o?blue:atom);
     const third=h2o?ball(g,.31,blue):null;
     const d=h2o?.56:.44;
     moves.push((u,t,z)=>{
       const sep=id===3?u:id===15?1-u:id===14?u:id===24?1-u:0;
       const dist=d+sep*sep*.88+z*.54;
       ox.position.x=h2o?0:-dist;other.position.set(dist,h2o?-.78*dist:0,0);
       if(third)third.position.set(-dist,-.78*dist,0);
       g.rotation.z=.35+.22*sin(t*.4);
     });return g
   }
   if(id===2||id===3){
     // Air sample. Lock the camera onto one of five pairs, then follow one atom.
     const main=group(root),track=ball(main,.52,gold()),mate=ball(main,.52,gold());
     const pairs=[];
     for(let j=0;j<4;j++){
       let g=group(root);pairs.push(g);
       for(let d of [-1,1])ball(g,.32,pearl(),d*.282,0,0)
     }
     moves.push((u,t,z,focus)=>{
       const q=id-2+u,hold=1-focus,run=ease(.35,.99,q),part=ease(1.1,1.62,q),exit=ease(1.49,2,q)*hold;
       const pull=part*hold;
       root.rotation.set(0,0,0);
       const scale=(.62+.67*run)*(1-.964*exit);
       main.scale.setScalar(scale);main.rotation.set(.2,.38*sin(2.9*q),-.36+.81*run+.15*sin(t*.32));
       track.position.x=-(.436+z*.47)*(1-pull);
       mate.position.x=.436+z*.47+part*(.54+hold*3.8);
       mate.position.z=-2.1*pull;mate.scale.setScalar(.52*(1-ease(1.45,1.68,q)*hold));
       for(let j=0;j<4;j++){
         const g=pairs[j],a=2.36+j*PI*.5+.46*q;
         const r=1.36+run*2.52+z*.52;
         g.position.set(r*cos(a),r*sin(a)*.93,.46*sin(a*3)-run*4);
         g.rotation.set(.22*cos(a),a+.22*t,a*1.31+.25*q);
         g.scale.setScalar(max(.001,1-ease(.46,.95,q)));g.visible=q<.95
       }
     })
   }else if(id===1||id===14||id===15||id===24||id===26){
     const water=group(root),sites=[];
     const copies=id===14||id===15?2:1;
     for(let j=0;j<copies;j++){
       const g=group(water);
       sites.push([g,ball(g,.449,gold()),ball(g,.263,pearl()),ball(g,.263,pearl())])
     }
     moves.push((u,t,z,focus)=>{
       const q=id===15?1+u:u,k=copies===2?ease(.26,.76,q):id===24?1-ease(.1,.72,q):0;
       root.rotation.set(.12*cos(q*2),.55*sin(2.4*q+t*.12),.17*sin(t*.28+q));
       water.scale.setScalar(copies===2?.91+.37*ease(.85,1.64,q):1.3);
       if(id===1)water.scale.setScalar(1.3-.54*ease(.85,1,u)*(1-focus));
       const gather=ease(.88,1.44,q);
       sites.forEach(([g,o,h1,h2],j)=>{
         let sign=j?1:-1;
         g.position.x=copies===2?sign*(.827-.437*gather+z*.32):0;
         g.position.y=copies===2?sign*.22*(1-gather):.16;
         g.rotation.z=copies===2?sign*1.47:.44;
         const spread=.585+z*.46+1.25*k;
         h1.position.set(.791*spread,-.612*spread,-.58*k);h2.position.set(-.791*spread,-.612*spread,.58*k);
         h1.scale.setScalar(.263*(1-.995*k*(1-focus)));h2.scale.copy(h1.scale);
       })
     })
   }else if(id===6||id===7){
     // Triple alpha and carbon capture share a single two-shot clock.
     for(let k=0;k<4;k++){
       const cluster=group(root);
       for(let j=0;j<4;j++)ball(cluster,.221,j%2?pearl():gold(),(j&1?.15:-.15),(j&2?.15:-.15),j===0||j===3?.15:-.15);
       moves.push((u,t,z,focus)=>{
         const q=id-6+u,a=tau*k/3+.29,join=ease(k===2?.34:.08,k===2?.65:.45,q);
         const r=.443+(1-join)*.92+z*.48,capture=ease(.89,1.32,q);
         root.rotation.set(.37+q*.33,.72*q+.09*sin(t*.36),-.32+.49*q);
         root.scale.setScalar(.93+.47*ease(.18,.86,q)-.21*ease(1.48,2,q));
         if(k===3){
           cluster.position.set((1-capture)*1.43,(1-capture)*.83,.595+(1-capture)*.33+z*.61);
           cluster.scale.setScalar(max(.0001,ease(.74,.95,q)));
         }else cluster.position.set(r*cos(a),r*sin(a),-.15);
         cluster.rotation.set(a,.37*q+k,a*.4);
       })
     }
   }else if([5,8,25].includes(id)){
     const sun=api.texture('sun'),cutaway=id===5;
     const outer=new T.MeshBasicMaterial({map:sun,color:0xffdfbc,side:T.DoubleSide});
     // A continuous cut surface joins adjoining shells. Rotate the missing
     // wedge towards the camera so no backface can eclipse the burning core.
     const start=PI,length=PI;
     mesh(root,new T.SphereGeometry(1.09,96,56,cutaway?start:0,cutaway?length:tau),outer);
     if(cutaway){
       // One continuous concave interior. A cross section of the convective
       // shells is coloured by a warped radial temperature field in local UVs.
       const W=768,H=512;
       const heat=document.createElement('canvas');heat.width=W;heat.height=H;
       const ctx=heat.getContext('2d'),frame=ctx.createImageData(W,H);
       const rng=Float32Array.from({length:65536},()=>rand()-.5);
       function sample(x,y){
         const i=Math.floor(x),j=Math.floor(y);
         let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
         const p=i&255,q=i+1&255,r=(j&255)*256,s=(j+1&255)*256;
         return (rng[p+r]*(1-a)+rng[q+r]*a)*(1-b)+(rng[p+s]*(1-a)+rng[q+s]*a)*b
       }
       for(let j=0,o=0;j<H;j++)for(let i=0;i<W;i++,o+=4){
         const x=2*i/W-1,y=2*j/H-1,d=sqrt(x*x+y*y),theta=Math.atan2(y,x);
         const eddy=sample(5*x,5*y),v=sample(9*y,6*x+eddy);
         let a=9*x+.63*v,b=9*y+eddy,f=0,amp=.63;
         for(let k=0;k<6;k++){
           f+=amp*sample(a,b);amp*=.64;
           const next=1.86*a+.91*b;b=1.86*b-.91*a+2.8;a=next
         }
         const r=d+.047*f+.013*sin(6*theta+d*18)+.006*rand();
         const flux=.5+.5*sin(31*r+2.6*f);
         const core=1-ease(.1,.36,r);
         const edge=Math.exp(-Math.abs(sin(PI*5.35*(r-.04)))*4);
         const l=(1-.82*d)+f*.38+flux*.151+edge*.44;
         frame.data[o]=63+277*l+12*rand();
         frame.data[o+1]=8+124*l*l+175*core+edge*48;
         frame.data[o+2]=6+36*l*l*l+212*core+edge*36;
         frame.data[o+3]=255
       }
       ctx.putImageData(frame,0,0);
       const map=new T.CanvasTexture(heat);map.colorSpace=T.SRGBColorSpace;
       for(let i=0;i<5;i++){
         const R=1.091-i*.214;
         const geom=new T.RingGeometry(i===4?0:R-.217,R,112,14);
         const p=geom.attributes.position,uv=geom.attributes.uv;
         for(let n=0;n<p.count;n++){
           const x=p.getX(n),y=p.getY(n),r=Math.hypot(x,y);
           uv.setXY(n,.5+x*.457,.5+y*.457);
           p.setZ(n,-.37*(1-r*r/1.19)+.012*sin(26*x+3*y)*cos(18*y))
         }
         const ring=mesh(root,geom,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
         moves.push((u,t,z)=>{ring.position.z=z*.32*(i-2);ring.rotation.z=(1+.21*i)*(.021*t+.35*u)})
       }
     }
     halo(root,5.7,0xff8032,.7);
     const arcMat=optics('plasma',[255,92,17],[255,212,116],.6);
     for(let j=0;j<18;j++){
       const a=tau*rand(),l=.061+.165*rand(),points=[],sweep=.08+.28*rand();
       for(let i=0;i<=24;i++){
         const k=i/24,r=1.045+l*sin(PI*k),theta=a+sweep*k;
         points.push(V(r*cos(theta),r*sin(theta),.09*sin(tau*k)))
       }
       const arc=tube(root,points,.0045+rand()*.004,arcMat);
       moves.push((u,t,z)=>arc.rotation.z=.049*sin(.35*t+j)+.19*u);
     }
     moves.push((u,t,z,focus)=>{
       const k=1-focus;
       root.scale.setScalar(id===8?1.09-.74*u*k:1);
       root.rotation.set(.12*sin(2*u),cutaway?-.28+.25*u:.29+u,-.43+.27*u)
     });
   }else if([9,10,11].includes(id)){
     const rock=distort(new T.IcosahedronGeometry(.88,soft?11:18),(x,y,z)=>{
       let r=1+.13*sin(7*x+3*y)*cos(6*z)+.08*cos(y*13+z*8)*sin(x*9)+.021*sin(21*x+4*z)*cos(y*24);
       return [x*r,y*r*.83,z*r]});
     const mat=paint(id===11?0xc76d33:id===10?0x87bbdc:0x938b88,{map:api.texture('moon'),roughness:.87});
     mat.userData.rock=id;
     mesh(root,rock,mat);
     moves.push((u,t,z,focus)=>{
       const k=1-focus;
       root.rotation.set(.32*sin(u*3+t*.1),.28+u*.96,-.29+u*.53);
       root.scale.setScalar(1+k*(id===9?-.78+.68*ease(.09,1,u):id===10?.28:.36*ease(.21,.9,u)));
       root.position.x=k*(.36-u*.55)
     });
     if(id===10){
       const ice=optics("ice",[104,154,199],[184,222,255],.18);
       for(let i=0;i<108;i++){
         let pos=V(rand()-.5,rand()-.5,rand()-.5).normalize(),r=.055+.12*rand(),h=.09+rand()*.32;
         const a=mesh(root,new T.CylinderGeometry(.14*r,r,h,5),ice);
         a.quaternion.setFromUnitVectors(V(0,1,0),pos);
         moves.push((u,t,z)=>{a.position.copy(pos).multiplyScalar(.79+h*u*.49+z*.56);a.scale.y=.15+1.08*u})
       }
     }else for(let i=0;i<8;i++){
       let a=mesh(root,rock,mat),angle=tau*i/8;a.scale.setScalar(.055+rand()*.22);
       moves.push((u,t,z)=>{let r=(id===11?.76+1.69*(1-ease(i*.046,.52+i*.054,u)):1.84)+z*.4;a.position.set(r*cos(angle+t*.05),.65*r*sin(angle+t*.05),sin(3*angle)*(id===11?1-.68*u:1));a.rotation.x=t*.18+angle})
     }
   }else if(id===13||id===16||id===19){
     // Shelf structures recede through the water column behind the oxygen.
     // Below the iron sink the ridges are dark. Later they are lit from above.
     if(id===16||id===19){
       const jade=optics('jade',[14,73,59],[64,156,126],.01);
       const rust=optics('ochre',[102,45,21],[192,109,52],.015);
       const colony=group(scene),mound=distort(new T.SphereGeometry(1,soft?16:32,soft?10:24),(x,y,z)=>{
         const r=.93+.083*sin(18*y+3.7*x+z)+.037*sin(42*y+4.8*z)+.1*cos(8*x-4*z);
         return [x*r,y+.052*sin(4*z+6*x),z*r]
       });
       for(let i=0;i<36;i++){
         const plane=i%3,size=.54+rand()*.87;
         const a=mesh(colony,mound,id===16&&i%3!==1?rust:jade,-6+12*rand(),-2.41-rand()*.7,-1.3-1.33*plane);
         a.scale.set(size*.88,(.86+.59*rand())*size,size);
         a.rotation.y=6*rand()
       }
       moves.push((u,t,z,focus)=>{
         colony.position.set(.59-u*1.24,(id===16?-.91+1.36*u:.34-1.6*u)-5*focus,0);
         colony.visible=focus<.72
       });
     }
     const shell=bubble(root,1.06,0,0,0),m=paint(0xb9f1c4,{map:mineral(false),roughness:.42,emissive:0x03201f});
     if(id===13){
       root.scale.set(1.17,.77,.77);
       for(let j=-3;j<=3;j++){
         const membrane=distort(sphere.clone(),(x,y,z)=>{
           const r=.89-.028*j*j+.045*sin(4*x+3*z+j);
           return [x*r,.068*y+.054*sin(5*x+j*.33)*cos(2*z)+.05*z,z*r]
         });
         const a=mesh(root,membrane,m);
         const lip=optics('thylakoid',[27,120,69],[139,242,131],.09);
         const rim=[];
         for(let i=0;i<=56;i++){
           const x=cos(tau*i/56),z=sin(tau*i/56);
           const r=.89-.028*j*j+.045*sin(4*x+3*z+j);
           rim.push(V(x*r,.054*sin(5*x+j*.33)*cos(2*z)+.05*z,z*r))
         }
         tube(a,rim,.019,lip)
         moves.push((u,t,z)=>{a.position.y=j*(.176+z*.21);a.rotation.x=.12*sin(t*.6+j*.6);a.rotation.z=.16})
       }
     }else{
       const dissolved=molecule(root,'pair');
       moves.push((u,t,z,focus)=>{
         dissolved.visible=true;dissolved.scale.setScalar(.69+.09*focus);
         const r=1-focus;
         root.scale.setScalar(1-r*(id===16?.06+.34*ease(.21,.86,u):.41-.55*u));
         root.position.x=r*.19*sin(u*5);
         shell.scale.y=.93+.05*sin(t*1.6)
       })
     }
     moves.push((u,t,z,vFocus)=>{shell.scale.setScalar(1+z*.25);if(id!==13)shell.scale.y*=.93+.05*sin(t*1.6);root.position.y=(u-.5)*(1-vFocus)*(id===13?.53:id===16?-1.15:1.28)})
   }else if(id===17||id===18){
     // A shared folded bedding plane slowly fills from the seafloor. The same
     // geometry, camera and sediment heights continue across the chapter line.
     seed=41971;
     const ore=optics('ore',[169,55,18],[235,126,55],.09);
     const iron=paint(0xffffff,{map:mineral(true),roughness:.76});
     const dark=optics('slate',[35,40,49],[99,121,133],.012);
     for(let j=0;j<22;j++){
       let h=.069+rand()*.024;
       const geom=distort(new T.BoxGeometry(2.6,h,1.48,soft?45:84,2,soft?10:28),(x,y,z)=>{
         const line=.19*sin(3.8*x+z)+.064*sin(x*8+z*3)+.016*sin(x*20+5*z)+.005*sin(x*48);
         const rough=.026*sin(x*14+3*j)+.014*cos(37*x+6*y+5*j);
         return [x,y+line+.014*sin(9*x+.84*j),z+rough]
       });
       const band=mesh(root,geom,j%5===2||j%5===3?dark:j%5===0?ore:iron);
       moves.push((u,t,z,focus)=>{
         const q=id-17+u;
         const formed=focus+(1-focus)*ease(j*.036-.28,j*.036+.03,q);
         band.visible=formed>.001;
         band.position.y=(j-10.5)*(.077+z*.068)-.045*(1-formed);
         band.scale.y=.52+.48*formed
       })
     }
     moves.push((u,t,z,focus)=>{
       const q=id-17+u,r=(1-focus)*(1-ease(.81,1.94,q));
       root.scale.set(1+.52*r,1+.14*r,1+.14*r);
       root.position.y=r*(-.14+.04*ease(.1,1,q));
       root.rotation.set(.05+.035*r,.02+.12*q,.18-.09*r)
     })
   }else if(id===20||id===21){
     // Stay on one bronchial tree. The near branch and its terminal sac
     // are a single tracking target, even when the user scrubs backwards.
     seed=97203;
     const flesh=optics('lining',[172,47,28],[255,142,93],.04);
     const pink=optics('sac',[192,86,67],[255,182,136],.12);
     const vein=optics('vein',[119,18,31],[225,73,59],.02);
     const tree=group(root),ends=[];
     const sac=distort(new T.SphereGeometry(1,soft?12:24,soft?9:16),(x,y,z)=>{
       const f=.99+.079*sin(4*x+1.3*y)*cos(4*z-y)+.035*sin(6*y-2*z);
       return [x*f,y*f*.91,z*f]
     });
     const trunk=new T.CatmullRomCurve3([V(-.24,2.74,-.19),V(-.14,1.63,-.03),V(0,.95,0),V(0,.47,0)]);
     mesh(tree,new T.TubeGeometry(trunk,35,.117,18,false),flesh);
     const hoopGeo=new T.TorusGeometry(.115,.013,6,24);
     for(let i=0;i<19;i++){
       const k=.22+i*.041,hoop=mesh(tree,hoopGeo,pink);
       hoop.position.copy(trunk.getPoint(k));hoop.quaternion.setFromUnitVectors(V(0,0,1),trunk.getTangent(k))
     }
     function split(origin,dir,r,n,side){
       const bend=V(.04*(rand()-.5),.057*(rand()-.5),.075*(rand()-.5));
       const end=origin.clone().add(dir),mid=origin.clone().lerp(end,.46).add(bend);
       const curve=new T.CatmullRomCurve3([origin,mid,end]);
       const line=new T.TubeGeometry(curve,soft?6:10,r,soft?7:11,false);
       mesh(tree,line,flesh);
       ball(tree,r*1.025,flesh,...end.toArray());
       if(n===0){ends.push(end);return}
       const axis=V(.17,n%2?.57:.15,n%2?.74:1).normalize();
       for(const sign of [-1,1]){
         const d=dir.clone().applyAxisAngle(axis,sign*(.36+.27*rand()));
         d.x+=.055*side;d.y-=.091;d.z+=.22*(rand()-.42);
         d.setLength(dir.length()*(.61+.19*rand()));
         split(end,d,.713*r,n-1,side)
       }
     }
     for(let side of [-1,1])split(V(0,.47,0),V(.47*side,-.49,.025),.086,4,side);
     const score=a=>a.z-.65*Math.abs(a.x-.59);
     const end=ends.reduce((a,b)=>score(a)>score(b)?a:b);
     const acini=[];
     for(const p of ends){
       const cluster=group(tree);cluster.position.copy(p);acini.push(cluster);
       const main=p===end;
       for(let k=0;k<(main?12:6);k++){
         const a=k*2.39996,rad=.09+.033*rand(),f=.105*(.69+rand()*.33);
         const lobe=mesh(cluster,sac,pink,rad*cos(a),-.05+rad*sin(a),-.05+.024*k);
         lobe.scale.setScalar(f);
       }
     }
     const target=group(tree);target.position.copy(end);target.position.z+=.334;
     const lipid=mesh(target,distort(new T.SphereGeometry(1,52,32),(x,y,z)=>{
       const r=1+.043*sin(6*x+y)*cos(5*z-y);
       return [x*r,y*r,z*r]
     }),pink);lipid.scale.setScalar(.192);
     // Irregular capillary bed hugging the outer wall. A passing erythrocyte
     // occupies the front vessel just before the cut to the bloodstream.
     function skinPoint(a,b){
       const x=cos(b)*sin(a),y=sin(b),z=cos(b)*cos(a);
       const r=.197*(1+.043*sin(6*x+y)*cos(5*z-y));
       return V(x*r,y*r,z*r)
     }
     for(let i=-5;i<=5;i++){
       const pts=[];
       for(let j=0;j<=32;j++){
         const a=-1.84+j*.115;
         pts.push(skinPoint(a,.238*i+.082*sin(a*4+i)+.043*sin(a*8+i)))
       }
       tube(target,pts,i===0?.011:.005+.003*rand(),vein)
     }
     for(let i=0;i<28;i++){
       const pts=[],x=-1.55+rand()*3.10,row=Math.floor(rand()*10)-5;
       for(let j=0;j<=8;j++){
         const k=j/8,a=x+.072*sin(j*.47+i);
         const lat=b=>.238*b+.082*sin(a*4+b)+.043*sin(a*8+b);
         pts.push(skinPoint(a,(1-k)*lat(row)+k*lat(row+1)))
       }
       tube(target,pts,.0032,vein)
     }
     const cell=mesh(target,distort(sphere.clone(),(x,y,z)=>[x,y*(.13+.6*(x*x+z*z)),z]),heme());
     const centre=new T.Vector3(),axis=V(0,0,0);
     moves.push((u,t,z,focus)=>{
       const q=id-20+u,handoff=ease(.28,1.33,q)*(1-focus);
       const beat=1+.035*sin(t*1.46),mag=(1+.28*ease(0,1,q)+2.86*ease(.82,1.95,q))*(1-focus)+focus;
       root.rotation.set(.07+.12*sin(2*q),-.29+.38*q,-.12+.11*q);
       tree.scale.setScalar(mag);
       target.position.z=end.z+.334+.53*z;
       centre.lerpVectors(axis,target.position,handoff);
       tree.position.copy(centre).multiplyScalar(-mag);
       acini.forEach((a,i)=>a.scale.setScalar((.85+.095*sin(t*1.21+i*.17)+.36*z)));
       target.scale.setScalar(beat);
       const a=-1.59+1.05*ease(1.14,1.91,q);
       cell.position.copy(skinPoint(a,.082*sin(4*a)+.043*sin(8*a))).multiplyScalar(1.21);
       cell.rotation.set(.89,a,-.43+.14*sin(4*q));cell.scale.setScalar(.032+.015*ease(1.46,1.92,q)+.033*z)
     })
   }else if(id===22){
     // A red cell crosses the camera at an oblique angle. The far wall
     // and the returning stream fall behind it on independent paths.
     const disc=distort(sphere.clone(),(x,y,z)=>{const r=x*x+z*z;return [x,y*(.108+.82*r-.28*r*r)+.034*x*z,z]});
     for(let j=0;j<7;j++){
       const a=mesh(root,disc,heme());
       moves.push((u,t,z,focus)=>{
         const f=(u-.5),phase=f+j*1.85,flow=1-focus;
         root.rotation.set(0,0,0);
         if(!j){
           a.rotation.set(.62+.45*u,.42*sin(2*u),-.43+.15*sin(t*.37));
           a.scale.setScalar(1.18+.17*sin(PI*u));
           a.position.set(f*.63*flow,.12*sin(4*u),.3*sin(PI*u));
         }else{
           a.rotation.set(.5+.5*sin(phase),phase,.55*j+f);
           a.scale.setScalar(.43+.22*sin(j));
           a.position.set(2.88*cos(j*2.4)+f*1.64,2.24*sin(j*2.4)+.41*f,-1.1-.54*j);
         }
       })
     }
     const pair=molecule(root,'pair');pair.scale.setScalar(.22);
     moves.push((u,t,z,focus)=>{
       pair.visible=true;pair.position.set(.14,.38+z*.68,.57);pair.scale.setScalar(.16+.08*focus)
     })
   }else if(id===23){
     // Cut along the long axis. The paired membrane lips frame a recessed
     // matrix, with a rolled rim along each folded inner membrane.
     const lip=optics('lip',[204,64,21],[255,162,80],.13);
     const matrix=optics('matrix',[112,27,11],[235,86,25],.06);
     const folds=optics('cristae',[212,81,14],[255,172,45],.16);
     const shape=(x,y,z)=>{
       const bend=.093*cos(x*2.74)-.09;
       const radial=1+.056*cos(7*x+2*y)+.032*sin(11*x-3*z);
       return [1.41*x,.74*radial*y+bend,.68*radial*z]
     };
     const rear=distort(new T.SphereGeometry(1,soft?46:80,soft?24:40),shape);
     const coat=mesh(root,rear,matrix);coat.scale.set(1,.99,.55);coat.position.z=-.19;
     const boundary=[];
     for(let i=0;i<=96;i++){
       const k=tau*i/96;boundary.push(V(...shape(cos(k),sin(k),.19+.12*sin(k*3))))
     }
     tube(root,boundary,.062,lip);
     const membrane=new T.CatmullRomCurve3(boundary,true);
     const lumen=mesh(root,new T.TubeGeometry(membrane,128,.03,9,true),folds);
     lumen.scale.set(.946,.897,1);lumen.position.z=.054;
     for(let i=0;i<15;i++){
       const s=i%2?-1:1,x0=-1.19+.169*i,reach=sqrt(1-(x0/1.37)**2),phase=rand()*PI;
       const length=.97+.177*rand(),points=[];
       const surface=new T.PlaneGeometry(1,1,soft?6:10,26),p=surface.attributes.position;
       function ridge(f,d){
         const X=x0+.039*sin(f*7+phase)+.023*cos(f*12+phase)+d*.043;
         const y=(.606-f*length)*s*reach+.093*cos(x0*1.9)-.09;
         const z=.225+.28*reach*sin(f*2.38)+.047*cos(f*8+phase)+.019*sin(f*27)+d*.018;
         return V(X,y,z)
       }
       for(let j=0;j<p.count;j++){
         const a=p.getX(j)+.5,b=.5-p.getY(j),v=ridge(b,a);
         p.setXYZ(j,v.x+.036*sin(a*PI),v.y,v.z-.41*(1-a))
       }
       surface.computeVertexNormals();
       for(let j=0;j<=26;j++)points.push(ridge(j/26,1));
       const fold=group(root);mesh(fold,surface,lip);tube(fold,points,.038,folds);
       moves.push((u,t,z)=>{
         fold.position.set(z*x0*.61,.014*sin(1.17*t+phase),.045*sin(8*u+phase)+z*.36);
       })
     }
     moves.push((u,t,z)=>{
       root.rotation.set(-.11+.24*u,-.34+.58*u,.48-.21*u);
       coat.position.z=-.19-.46*z
     });
   }else if(id===12){
     // A water world before cities. Use a periodic mineral and sea field,
     // avoiding modern coastlines and electric lights on ancient Earth.
     const film=document.createElement('canvas');film.width=1024;film.height=512;
     const ctx=film.getContext('2d'),px=ctx.createImageData(1024,512);
     // A solid, periodic value field sampled on the sphere. Longitude wraps
     // without a seam and each pole is one physical location.
     const field=Float32Array.from({length:32768},()=>rand()-.5);
     function noise(x,y,z){
       const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
       let u=x-i,v=y-j,w=z-k;
       u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
       const a=i&31,b=(i+1)&31,c=(j&31)*32,d=((j+1)&31)*32,e=(k&31)*1024,f=((k+1)&31)*1024;
       return ((field[a+c+e]*(1-u)+field[b+c+e]*u)*(1-v)+(field[a+d+e]*(1-u)+field[b+d+e]*u)*v)*(1-w)
        +((field[a+c+f]*(1-u)+field[b+c+f]*u)*(1-v)+(field[a+d+f]*(1-u)+field[b+d+f]*u)*v)*w
     }
     function detail(x,y,z){
       let sum=0,amp=1;
       for(let i=0;i<7;i++){
         sum+=amp*noise(x,y,z);amp*=.61;
         const a=x*1.73-y*1.1;x=y*1.73+x*1.1+7.8;y=z*2.05+1.6;z=a-3.31
       }
       return sum
     }
     for(let j=0;j<512;j++)for(let i=0;i<1024;i++){
       const a=i*tau/1024,b=j*PI/512,x=cos(a)*sin(b),y=cos(b),z=sin(a)*sin(b);
       const warp=noise(3*x,3*y,3*z),f=detail(5*x,5*y,5*z);
       const mist=detail(6*x+warp*2.1,11*y+warp*2.9,7*z-1.4*warp);
       const land=ease(.34,.43,f),shelf=ease(.11,.37,f)*(1-land),moss=14*f+6*rand();
       const fog=ease(-.06,.48,mist)*.84,idx=(j*1024+i)*4;
       px.data[idx]=(14+land*113+12*shelf+moss)*(1-fog)+219*fog;
       px.data[idx+1]=(56+land*26+57*shelf+moss)*(1-fog)+227*fog;
       px.data[idx+2]=(96-land*49+34*shelf+moss)*(1-fog)+222*fog;
       px.data[idx+3]=255
     }
     ctx.putImageData(px,0,0);const ocean=new T.CanvasTexture(film);ocean.colorSpace=T.SRGBColorSpace;
     const world=ball(root,1.19,paint(0x92d5de,{map:ocean,roughness:.33}));
     halo(root,3.1,0x6bbfff,.29);
     moves.push((u,t,z)=>world.rotation.y=1.81+u*.73)
   }

   // Batch repeated static geometry in each moving branch. Transform
   // instances relative to their parents so swaying clusters remain coherent.
   if(!soft&&(id===20||id===21)){
     function batch(parent){
       const lists=new Map();
       for(const obj of parent.children){
         if(obj.isGroup){batch(obj);continue}
         if(!obj.isMesh)continue;
         const k=obj.geometry.uuid+obj.material.uuid;
         if(!lists.has(k))lists.set(k,[]);
         lists.get(k).push(obj)
       }
       for(const parts of lists.values()){
         if(parts.length<4)continue;
         const inst=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
         parts.forEach((obj,j)=>{obj.updateMatrix();inst.setMatrixAt(j,obj.matrix);parent.remove(obj)});
         inst.instanceMatrix.needsUpdate=true;parent.add(inst)
       }
     }
     batch(root)
   }
   // The moving medium is drawn behind the transparent depth pass.
   return {scene,update(u,t,v,mobile){

     const z=v.focus*v.mass;
     root.rotation.y=.22+u*.59+.09*sin(t*.31);root.rotation.x=.16*sin(t*.23);
     key.position.x=2.6+sin(t*.33);for(const move of moves)move(u,t,z,v.focus);
   }}
 }
 return function(renderer,camera,id,u,t,v,mobile){
   if(id===0||id===27)return false;
   if(!registry.has(id))registry.set(id,build(id));
   const rec=registry.get(id);rec.update(u,t,v,mobile);
   if(!renderer)return rec.scene;renderer.autoClear=true;renderer.render(rec.scene,camera);return true
 }
};
