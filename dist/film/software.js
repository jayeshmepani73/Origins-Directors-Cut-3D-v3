// Rasterize the same meshes when WebGL2 is unavailable. Interpolate
// view-space lighting and retain a depth buffer for intersecting surfaces.
window.meshFallback=function(T){
 const plane=document.createElement('canvas'),g=plane.getContext('2d');
 const texels=new WeakMap();let uv,texture,cap,rock;
 let wet=0;
 let depth,pixels,rgba,width,height;
 const mv=new T.Matrix4(),mvp=new T.Matrix4(),nm=new T.Matrix3(),v=new T.Vector3(),normal=new T.Vector3();
 let buffer=new Float32Array(0);
 function triangle(i,j,k,R,G,B,alpha){
   const x=buffer[i],y=buffer[i+1],ax=buffer[j]-x,ay=buffer[j+1]-y,bx=buffer[k]-x,by=buffer[k+1]-y;
   if(wet&&(buffer[i+2]>1||buffer[j+2]>1||buffer[k+2]>1||buffer[i+2]<-1||buffer[j+2]<-1||buffer[k+2]<-1))return;
   const area=ax*by-ay*bx;
   if(area>=-.0001)return;
   let x0=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),x1=Math.min(width-1,Math.floor(x+Math.max(0,ax,bx)));
   let y0=Math.max(0,Math.ceil(y+Math.min(0,ay,by))),y1=Math.min(height-1,Math.floor(y+Math.max(0,ay,by)));
   const z=buffer[i+2],za=buffer[j+2]-z,zb=buffer[k+2]-z;
   const l=buffer[i+3],la=buffer[j+3]-l,lb=buffer[k+3]-l;
   for(let Y=y0;Y<=y1;Y++){
     for(let X=x0;X<=x1;X++){
       const a=((X-x)*by-(Y-y)*bx)/area,b=((Y-y)*ax-(X-x)*ay)/area;
       if(a<0||b<0||a+b>1)continue;
       const Z=z+za*a+zb*b,m=Y*width+X;
       if(depth[m]<=Z)continue;
       depth[m]=Z;
       const s=l+la*a+lb*b,shine=Math.max(0,s-1.18)*168,o=m*4;
       if(wet){
         const dist=.056/(1.0007-Z),fog=Math.min(.97,dist*dist*((wet===1||wet===4)?.003:.018));
         let glint=Math.max(0,s-1.04)*103;
         if(wet===4){
           const U=buffer[i+4]+a*(buffer[j+4]-buffer[i+4])+b*(buffer[k+4]-buffer[i+4]);
           const V=buffer[i+5]+a*(buffer[j+5]-buffer[i+5])+b*(buffer[k+5]-buffer[i+5]);
           const dx=U+.5*(Math.floor(V)&1),fx=dx-Math.floor(dx)-.5,fy=V-Math.floor(V)-.5;
           glint+=Math.max(0,1-5*(fx*fx+fy*fy))*20;
         }
         const occl=(1-fog)*s;
         rgba[o]=R*occl+glint*(1-fog)+5*fog;
         rgba[o+1]=G*occl+glint*(1-fog)+fog*64;
         rgba[o+2]=B*occl+glint*(1-fog)+fog*73;
         rgba[o+3]=255;continue
       }
       if(alpha<1&&rgba[o+3]){rgba[o]+=18;rgba[o+1]+=24;rgba[o+2]+=25;continue}
       if(cap){
         const X=buffer[i+4]+a*(buffer[j+4]-buffer[i+4])+b*(buffer[k+4]-buffer[i+4]);
         const Y=buffer[i+5]+a*(buffer[j+5]-buffer[i+5])+b*(buffer[k+5]-buffer[i+5]);
         const idx=4*((X|0)+cap.width*(Y|0));
         rgba[o]=cap.data[idx];rgba[o+1]=cap.data[idx+1];rgba[o+2]=cap.data[idx+2];rgba[o+3]=255;continue
       }
       if(texture){
         const P=i/3,Q=j/3,U=k/3;
         const tx=uv[P]+a*(uv[Q]-uv[P])+b*(uv[U]-uv[P]);
         const ty=uv[P+1]+a*(uv[Q+1]-uv[P+1])+b*(uv[U+1]-uv[P+1]);
         const idx=4*((tx*511&511)+512*((1-ty)*255&255));
         if(rock){
           const shine=Math.max(0,s-1.03)*78,energy=.074+.83*s;
           const lum=texture[idx]*energy;
           rgba[o]=lum*(rock===11?1.38:rock===10?.71:.86)+shine;
           rgba[o+1]=lum*(rock===11?.69:rock===10?.95:.87)+shine*.75;
           rgba[o+2]=lum*(rock===11?.33:1.15)+shine*.53;
           rgba[o+3]=255;continue
         }
         const light=.5+.65*s;
         rgba[o]=texture[idx]*light+shine*.5;rgba[o+1]=texture[idx+1]*light+shine*.5;rgba[o+2]=texture[idx+2]*light+shine*.5;rgba[o+3]=255;continue
       }
       rgba[o]=R*s+shine;rgba[o+1]=G*s+shine;rgba[o+2]=B*s+shine;rgba[o+3]=alpha*255
     }
   }
 }
 function draw(scene,eye,c,w,h,low,dial=null){
   const scale=dial?Math.min(2,Math.sqrt((low?880000:2350000)/(w*h))):Math.min(1.5,(low?390:695)/Math.min(w,h),Math.sqrt(920000/(w*h)));
   const W=Math.round(scale*w),H=Math.round(scale*h);
   if(W!==width||H!==height){
     plane.width=width=W;plane.height=height=H;depth=new Float32Array(W*H);pixels=g.createImageData(W,H);rgba=pixels.data
   }
   depth.fill(Infinity);rgba.fill(0);
   // Seed the depth buffer with the near hemisphere of the opening planet.
   if(dial&&dial.radius>0){
     const r=scale*dial.radius,x=scale*dial.x,y=scale*dial.y,M=eye.projectionMatrix.elements;
     for(let j=Math.max(0,Math.floor(y-r));j<Math.min(height,y+r);j++){
       const dx=Math.sqrt(Math.max(0,r*r-(j-y)**2));
       for(let i=Math.max(0,Math.ceil(x-dx));i<Math.min(width,x+dx);i++){
         const z=6.53-Math.sqrt(Math.max(0,dx*dx-(i-x)**2))/(scale*dial.scale);
         depth[j*width+i]=-M[10]+M[14]/z
       }
     }
   }
   scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
   for(let pass=0;pass<2;pass++)scene.traverseVisible(obj=>{
     if(!obj.isMesh||obj.material.isShaderMaterial||+obj.material.transparent!==pass)return;
     const geo=obj.geometry,p=geo.attributes.position,n=geo.attributes.normal;
     mv.multiplyMatrices(eye.matrixWorldInverse,obj.matrixWorld);mvp.multiplyMatrices(eye.projectionMatrix,mv);nm.getNormalMatrix(mv);
     if(buffer.length<p.count*6)buffer=new Float32Array(p.count*6);
     const mat=obj.material,color=mat.color.clone().convertLinearToSRGB();
     wet=mat.userData.swim;if(wet===1&&mat.name==='eye')wet=4;rock=mat.userData.rock;cap=mat.userData.cap;uv=geo.attributes.uv?.array;texture=null;
     if(mat.map&&uv&&mat.map.image?.width){
       if(!texels.has(mat.map)){
         const a=document.createElement('canvas');a.width=512;a.height=256;
         const ctx=a.getContext('2d');ctx.drawImage(mat.map.image,0,0,512,256);
         try{texels.set(mat.map,ctx.getImageData(0,0,512,256).data)}catch{texels.set(mat.map,null)}
       }
       texture=texels.get(mat.map);
     }
     if(mat.map&&mat.isMeshBasicMaterial)color.setRGB(1,.42,.068);
     else if(mat.map)color.multiplyScalar(.68);
     for(let i=0;i<p.count;i++){
       v.fromBufferAttribute(p,i).applyMatrix4(mvp);
       normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);
       const a=normal.x,b=normal.y,d=normal.z,o=i*6;
       buffer[o]=(v.x+1)*width*.5;buffer[o+1]=(1-v.y)*height*.5;buffer[o+2]=v.z;
       if(cap){buffer[o+4]=(.5+a*.495)*cap.width;buffer[o+5]=(.5-b*.495)*cap.height}
       const light=Math.max(0,.47*a+.71*b+.52*d);
       const spec=Math.pow(Math.max(0,.26*a+.39*b+.883*d),32);
       const rim=Math.pow(Math.max(0,1-Math.abs(d)),3);
       buffer[o+3]=.21+.88*light+.96*spec+.94*rim+(mat.isMeshBasicMaterial?.5:0);
       if(wet){
         if(wet===4){buffer[o+4]=a*19;buffer[o+5]=b*19}
         const edge=Math.max(0,-a*.44+b*.83-.3*d);
         const striation=.88+.12*Math.sin(p.getX(i)*48+3*Math.sin(8*p.getY(i)));
         buffer[o+3]=(.23+.83*light+.53*rim+.27*edge)*striation+spec*(wet===1?.72:wet===4?1.53:.27);
       }
       if(dial){
         const reflected=2*a*d*Math.cos(dial.t*.62)+(2*d*d-1)*Math.sin(dial.t*.62);
         buffer[o+3]=.26+.62*light+.23*rim+1.4*Math.exp(-60*(reflected-.48)**2)+.89*Math.exp(-68*(2*b*d+.45)**2);
       }
     }
     const index=geo.index?.array,r=color.r*255,green=color.g*255,b=color.b*255;
     if(index)for(let i=0;i<index.length;i+=3)triangle(index[i]*6,index[i+1]*6,index[i+2]*6,r,green,b,mat.opacity);
     else if(dial)for(let i=0;i<p.count;i+=3){
       triangle(i*6,i*6+6,i*6+12,r,green,b,mat.opacity);
       triangle(i*6,i*6+12,i*6+6,r,green,b,mat.opacity)
     }
     else for(let i=0;i<p.count;i+=3)triangle(i*6,i*6+6,i*6+12,r,green,b,mat.opacity)
   });
   g.putImageData(pixels,0,0);c.drawImage(plane,0,0,w,h)
 }
 return {draw}
};
