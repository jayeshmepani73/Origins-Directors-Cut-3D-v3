// Epoch Pictures. Measured in units of the outer dial's radius.
// Build once, then sample the entire rig at absolute film time.
window.epochRig=function(T,api){
 const world=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,48);
 const {sin,cos,PI,sqrt,atan,max,min}=Math, tau=PI*2;
 const ease=(a,b,t)=>{const k=min(1,max(0,(t-a)/(b-a)));return k*k*(3-2*k)};
 const rig=new T.Group(),ring=new T.Group(),orbit=new T.Group(),needle=new T.Group();
 world.add(rig);rig.add(ring,orbit,needle);
 const metal=(color,roughness)=>new T.MeshStandardMaterial({color,metalness:.93,roughness,envMapIntensity:1.12});
 const gilded=metal(0xf2ba69,.245),champagne=metal(0xffdfa4,.17),bronze=metal(0x965521,.31);
 const enamel=new T.MeshStandardMaterial({color:0x140e0a,roughness:.54,metalness:.38});
 function mesh(parent,geo,mat){
   const item=new T.Mesh(geo,mat);parent.add(item);return item
 }
 // Closed bevel profile: raised moulding, recessed scale and a polished back.
 const profile=[[-1,-.58],[-1,.56],[-.94,.84],[-.81,1],[-.68,1],[-.57,.72],[.57,.72],[.68,1],[.81,1],[.94,.84],[1,.56],[1,-.58],[.76,-.91],[-.76,-.91],[-1,-.58]];
 function band(parent,r,w,d,mat){
   const curve=profile.slice().reverse().map(([x,y])=>new T.Vector2(r+w*x,d*y));
   const geo=new T.LatheGeometry(curve,384);
   geo.rotateX(PI/2);
   mat.side=T.DoubleSide;
   mesh(parent,geo,mat)
 }
 band(ring,1,.037,.023,gilded);
 band(orbit,.865,.013,.014,champagne);
 for(const r of [.941,1.054])mesh(ring,new T.TorusGeometry(r,.0056,10,384),champagne);
 // The scale is cut into the face, between two higher lips.
 const marks=[],scale=new T.BufferGeometry();
 for(let i=0;i<180;i++){
   const a=tau*i/180,major=i%5===0,b=major?.0036:.002;
   const corner=(r,d)=>[r*cos(a)-d*sin(a),r*sin(a)+d*cos(a),.0174];
   const x=major?.98:.997,y=1.019;
   marks.push(...corner(x,-b),...corner(y,-b),...corner(y,b),
              ...corner(x,-b),...corner(y,b),...corner(x,b));
 }
 scale.setAttribute('position',new T.Float32BufferAttribute(marks,3));
 scale.computeVertexNormals();mesh(ring,scale,enamel);
 // A closed faceted compass rose, with a raised ridge down each point.
 for(let i=0;i<8;i++){
   const a=tau*i/8,r=i%2?.218:i%4?.396:.551;
   const point=(a,r,z)=>[r*sin(a),r*cos(a),z],tip=point(a,r,0);
   const v=[];
   for(let s of [-1,1]){
     const side=point(a+s*PI/8,.122,0);
     const [l,h]=s<0?[tip,side]:[side,tip];
     v.push(0,0,.135,...l,...h,0,0,-.07,...h,...l);
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.computeVertexNormals();
   mesh(needle,geo,i%2?gilded:champagne)
 }
 mesh(needle,new T.SphereGeometry(.036,32,20),champagne).position.z=.12;
 // Softbox reflections in a stationary studio, rotating relative to the brass.
 const width=512,height=256,env=new Float32Array(width*height*4);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const a=tau*i/width,b=j/height,x=(j*width+i)*4;
   const soft=(q,w)=>Math.exp(-q*q/(w*w));
   const stripe=soft(b-.61-.14*cos(a),.053)*2.4+soft(b-.32,.018)*1.3;
   const key=soft(a-1.36,.21)*soft(b-.56,.22)*7+soft(a-4.73,.16)*soft(b-.34,.34)*5;
   const fill=soft(b-.83,.16);
   env[x]=.065+stripe+key+fill*.31;env[x+1]=.065+stripe*.92+key+fill*.41;
   env[x+2]=.083+stripe*.76+key*.91+fill*.73;env[x+3]=1
 }
 const studio=new T.DataTexture(env,width,height,T.RGBAFormat,T.FloatType);
 studio.mapping=T.EquirectangularReflectionMapping;studio.needsUpdate=true;
 world.environment=studio;
 const key=new T.DirectionalLight(0xffebc7,3.7),rim=new T.DirectionalLight(0xabcfff,2.4);
 world.add(key,rim);rim.position.set(1,-1,-.9);
 const planet=new T.Group();world.add(planet);
 // Share the feature's cloud shadow, specular ocean and atmospheric scattering.
 window.buildHome(T,planet,api,true);
 const shell=planet.children[0],U=shell.material.uniforms;
 const basis=new T.Matrix4(),orientation=new T.Euler();
 function update({title,t,w,h,unit,sc,cx,cy,f,lock,r,rimY,low,mx,my}){
   const z=title?3.45:6.53,focus=title?r*sqrt(z*z-1):sc*z;
   const shiftX=(cx-960)*unit,shiftY=(cy-540)*unit;
   camera.position.set(0,0,z);camera.fov=360/PI*atan(h/(2*unit*focus));
   camera.setViewOffset(w,h,-shiftX,-shiftY,w,h);
   camera.updateProjectionMatrix();
   rig.visible=!title;
   if(!title){
     const q=1-ease(0,8.42,t),v=1-ease(.65,8.64,t);
     rig.rotation.set(.04*my,.065*mx,-.043*q);
     ring.rotation.set(-.87*q,1.17*q,.69*q,'ZYX');
     ring.rotateZ((1-f)*2.7);
     orbit.rotation.set(.86*v-1.256*(1-v),1.36*v,.295-1.755*v,'ZYX');
     orbit.rotateZ(-2.7*(1-f));
     needle.rotation.set(0,-.73*(1-lock),-1.22*(1-lock));
     needle.scale.setScalar(max(.00001,ease(5.65,8.18,t)));
     key.position.set(3*sin(t*.56)+mx,2+my,2.9);
     U.radius.value=.616*(1-ease(5.12,8.08,t));
     U.sun.value.set(-.65+.51*ease(0,7,t),.76,-.36+.39*f).normalize();
     orientation.set(.24,.27+.094*t+.09*mx,.26+.028*my,'YXZ')
   }else{
     U.radius.value=1;
     const u=ease(0,8,t);
     U.sun.value.set(-.053+.038*u,.30+.11*u,-1).normalize();
     orientation.set(-.6,1.22+.057*t,.15,'YXZ')
   }
   shell.visible=U.radius.value>.002;
   U.axis.value.setFromMatrix4(basis.makeRotationFromEuler(orientation));
   U.wind.value=t*.00148;U.large.value=title?1:0;U.fidelity.value=+!low;
 }
 return {world,camera,update}
};
