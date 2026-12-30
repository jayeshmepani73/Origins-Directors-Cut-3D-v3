// North Star. All positions are evaluated from film time, including reverse seeks.
window.northStar = (canvas,stage) => {
 const ctx=canvas.getContext('2d',{alpha:false}), {sin,cos,PI,min,max,sqrt,exp}=Math;
 const tau=PI*2, clamp=x=>max(0,min(1,x));
 const smooth=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
 const image=name=>{const im=new Image();im.src='film/'+name;return im};
 const sky=image('epoch-sky.webp');
 const maps=['earthday','earthclouds','earthnight'].map(stage.request);
 let tex,revision=0;
 sky.onload=()=>revision++;
 document.fonts.ready.then(()=>revision++);
 Promise.all(maps.map(im=>im.decode())).then(()=>{
   const buf=document.createElement('canvas');buf.width=2048;buf.height=1024;
   const g=buf.getContext('2d',{willReadFrequently:true});
   tex=maps.map(im=>{g.drawImage(im,0,0,2048,1024);return g.getImageData(0,0,2048,1024).data});
   revision++;
 }).catch(()=>{});
 // Inverse-project the sphere. Cache longitude, material lighting and limb scatter
 // in object space. Only the map offset changes with sidereal rotation.
 const sphere=document.createElement('canvas'),g=sphere.getContext('2d');
 let lookup,pixels,longitude=-1;
 function earth(cx,cy,r,t,cap,limb=false){
   if(r<1)return;
   if(!tex){
     const grad=ctx.createRadialGradient(cx-r*.35,cy-r*.85,0,cx,cy,r*1.35);
     grad.addColorStop(0,'#b2d7e9');grad.addColorStop(.33,'#20446a');grad.addColorStop(1,'#030712');
     ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,r,0,tau);ctx.fill();return;
   }
   const n=limb?cap*3:cap,h=limb?Math.ceil(n*Math.min(1,Math.max(0.2,innerHeight/innerWidth*.215))):n;
   if(sphere.width!==n||sphere.height!==h){
     sphere.width=n;sphere.height=h;longitude=-1;
     pixels=g.createImageData(n,h);lookup=new Float32Array(n*h*4);
     for(let j=0;j<h;j++)for(let i=0;i<n;i++){
       const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,d=1-x*x-y*y;
       if(d<0)continue;
       const z=sqrt(d),a=.962*x+.273*y,b=.962*y-.273*x,k=(j*n+i)*4;
       const light=clamp(-.25*x-.95*y-.32*z+.04);
       lookup[k]=Math.floor(Math.asin(b)*325.94+512)*2048+Math.floor(Math.atan2(a,z)*325.95+1150);
       lookup[k+1]=.055+light*.95;lookup[k+2]=(1-z)**2*(.18+light);
       lookup[k+3]=clamp(1-8*light);pixels.data[k+3]=255;
     }
   }
   const offset=Math.round(t*9);
   if(offset!==longitude){
     longitude=offset;
     const [day,cloud,night]=tex,out=pixels.data;
     for(let k=0;k<out.length;k+=4){
       if(!out[k+3])continue;
       const idx=(lookup[k]+offset)*4,cl=cloud[idx]/255,lum=night[idx]*lookup[k+3],a=lookup[k+2],l=lookup[k+1],v=1-cl;
       out[k]=2+(day[idx]*v+244*cl)*l+55*a+lum;
       out[k+1]=5+(day[idx+1]*v+251*cl)*l+153*a+.65*lum;
       out[k+2]=11+(day[idx+2]*v+255*cl)*l+295*a+.28*lum;
     }
     g.putImageData(pixels,0,0);
   }
   ctx.drawImage(sphere,cx-r,cy-r,r*2,2*r*h/n);
 }
 function flare(x,y,r,alpha,aspect=1){
   ctx.save();ctx.translate(x,y);ctx.scale(1,aspect);ctx.globalCompositeOperation='lighter';
   ctx.globalAlpha=clamp(alpha);
   const l=ctx.createRadialGradient(0,0,0,0,0,r);
   l.addColorStop(0,'#fff3ce');l.addColorStop(.09,'#ffb653aa');l.addColorStop(.35,'#ff932d41');l.addColorStop(1,'#ec772000');
   ctx.fillStyle=l;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
 }
 function type(text,y,w,size,spacing,opacity,serif=true){
   if(opacity<=0)return;
   ctx.save();ctx.globalAlpha=opacity;ctx.translate(960,y);
   ctx.font=size+'px '+(serif?'Roman,serif':'Sans,sans-serif');ctx.textBaseline='middle';
   const widths=Array.from(text,c=>ctx.measureText(c).width);
   const total=widths.reduce((a,b)=>a+b)+spacing*(widths.length-1);
   ctx.scale(w/total,1);
   const gold=ctx.createLinearGradient(0,-size*.4,0,size*.4);
   gold.addColorStop(0,'#fff7dc');gold.addColorStop(.56,'#f8d59b');gold.addColorStop(1,'#bd8d59');
   ctx.fillStyle=serif?gold:'#ffdfab';
   let left=-total/2;
   Array.from(text).forEach((c,i)=>{ctx.fillText(c,left,0);left+=widths[i]+spacing});
   ctx.restore()
 }
 // The North Star remains visible across the studio fade, then meets the sunrise.
 // All movement is evaluated in film seconds so dragging and reverse seeks match.
 let seed=781;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const pinlights=Array.from({length:1080},()=>[1920*random(),1080*random(),.38+.73*random(),.035+.36*random()**6]);
 function filmmaker(s,w,h,tall){
   const glow=smooth(14.65,16.1,s)*(1-smooth(20.54,21.94,s));
   const move=smooth(19.87,21.7,s);
   const brightness=smooth(14.55,15.72,s)*(1-smooth(21.1,21.85,s))*(1-.71*smooth(15.78,17.65,s)+.74*move);
   const size=min(h/1080,w/1530);
   const start=174*min(h/1080,w/1100);
   const x=w/2-338*size*move,y=h/2-start*(1-move)+size*(324*move-60*sin(move*PI));
   ctx.save();
   ctx.globalCompositeOperation='lighter';
   const mist=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,max(w,h)*.55);
   mist.addColorStop(0,'#070e1b');mist.addColorStop(1,'#01020600');
   ctx.fillStyle=mist;ctx.globalAlpha=glow;ctx.fillRect(0,0,w,h);
   ctx.fillStyle='#ddeaff';
   for(const [a,b,r,k] of pinlights){
     ctx.globalAlpha=glow*k*(.1+.9*min(1,((a-960)/865)**2+((b-540)/488)**2));
     ctx.fillRect(a*w/1920,b*h/1080,r,r);
   }
   ctx.save();ctx.translate(x,y);ctx.scale(size,size);
   flare(0,0,368,brightness*.23);flare(0,0,67,brightness*.63);
   flare(0,0,14,brightness*2.6);flare(0,0,218,brightness*.29,.009);
   flare(0,0,53,brightness,.045);ctx.rotate(PI/2);flare(0,0,81,brightness,.028);
   ctx.restore();
   ctx.globalCompositeOperation='source-over';
   ctx.translate(w/2,h/2);ctx.scale(size,size);
   const sweep=-1110+2300*smooth(15.45,20.11,s);
   function line(str,small){
     const px=small?(tall?48:31):126;
     const track=small?(tall?16:13):23;
     ctx.font=px+'px '+(small?'Sans,sans-serif':'Roman,serif');
     const widths=Array.from(str,ch=>ctx.measureText(ch).width);
     const width=widths.reduce((a,b)=>a+b)+track*(str.length-1);
     const metrics=ctx.measureText(str);
     const baseline=(small?(tall?-108:-78):56)+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
     let left=-width/2;
     const scaleX=min(1,1250/width);
     for(let i=0;i<str.length;i++){
       const mid=left+widths[i]/2,q=mid/1400+.5;
       const show=small?smooth(15.66,16.79,s):smooth(15.82+.72*q,17.45+.72*q,s);
       const hide=small?smooth(19.55,20.37,s):smooth(19.55+.39*q,20.73+.22*q,s);
       const alpha=show*(1-hide);
       if(alpha>0&&str[i]!==' '){
         ctx.save();
         ctx.scale(scaleX*(1.044-.055*(s-15)/6+.058*(1-show)),1);
         ctx.translate(0,baseline+9*(1-show)-4*hide);
         const gold=ctx.createLinearGradient(0,-px*.76,0,px*.13);
         gold.addColorStop(0,'#fff6d7');gold.addColorStop(.48,'#f7deb0');gold.addColorStop(1,'#d3ad76');
         ctx.globalAlpha=alpha;ctx.fillStyle=gold;
         ctx.fillText(str[i],left,0);
         const beam=ctx.createLinearGradient(sweep-164,-100,sweep+164,32);
         beam.addColorStop(0,'#ffffff00');beam.addColorStop(.5,'#fffffff5');beam.addColorStop(1,'#ffffff00');
         ctx.fillStyle=beam;ctx.fillText(str[i],left,0);
         ctx.restore();
       }
       left+=widths[i]+track;
     }
   }
   line('A FILM BY',true);line('JAYESH MEPANI',false);
   ctx.restore();
 }
 function draw(seconds,reduced,eco,mx,my){
   const w=innerWidth,h=innerHeight,dpr=min(devicePixelRatio,eco?1:2,(eco?1152:2100)/max(w,h));
   if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
     canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#020306';ctx.fillRect(0,0,w,h);
   const title=seconds>=openingTimes.title,credit=!title&&seconds>=openingTimes.credit;
   const t=reduced?(title?5:13):seconds-(title?openingTimes.title:0);
   const unit=min(h/1080,w/(title?1530:1100)),tall=h/w>1.1;
   const f=smooth(0,10.1,t),lock=smooth(3.8,9.2,t);
   const handoff=reduced?0:smooth(openingTimes.handoff,openingTimes.end,seconds);
   const settle=smooth(0,.74,handoff);
   canvas.style.opacity=1-smooth(.14,1,handoff);
   if(credit){
     filmmaker(reduced?18.5:seconds,w,h,tall);
     return;
   }
   const zoom=max(w/1920,h/1080)*(title?1:1+.31*(1-f));
   if(sky.naturalWidth){
     ctx.globalAlpha=title?.115:.4+.6*f;
     ctx.drawImage(sky,(w-1920*zoom)/2-mx*6*(1-f),(h-1080*zoom)/2-my*4*(1-f),1920*zoom,1080*zoom);
     ctx.globalAlpha=1;
   }
   ctx.save();ctx.translate(w/2,h/2);ctx.scale(unit,unit);ctx.translate(-960,-540);
   if(!title){
     const shade=ctx.createLinearGradient(0,546,0,928);
     shade.addColorStop(0,'#03050900');shade.addColorStop(1,'#030509c9');
     ctx.globalAlpha=smooth(7.6,10,t);ctx.fillStyle=shade;ctx.fillRect(-w/unit,540,w/unit*3,h/unit);ctx.globalAlpha=1;
     const sc=239*exp(1.88*(1-f))*(1-.045*smooth(8.8,16,t));
     const cx=960+sc*.67*(1-smooth(-2,6.1,t)),cy=366+160*(1-smooth(4.9,10,t))+sc*.27*(1-smooth(0,5,t));
     stage.opening(ctx,{w,h,unit,t,title,cx,cy,sc,f,lock,low:eco,mx,my},()=>{
       const rad=sc*.62*(1-smooth(5.12,8.08,t));
       earth(cx,cy,rad,t*3+mx,eco?412:896);
     });
     const sx=cx+sc*(1-lock)*.49,sy=cy-sc*.19*(1-lock);
     const peak=exp(-(((t-8.12)/.58)**2)),bloom=.09+.35*smooth(1,7,t)+peak*.49-.31*smooth(9.1,11.7,t);
     flare(sx,sy,590,bloom*.56);flare(sx,sy,83,bloom*1.55);flare(sx,sy,510,bloom*.47,.012);
     const p=smooth(8.07,10.42,t);
     type('EPOCH',752+11*(1-p),890*(.954+.046*p),203,50,smooth(8.05,9.92,t));
     const sub=smooth(9.44,11.38,t);
     type('PICTURES',896,410*(.91+.09*sub),tall?52:44,25,sub,false);
     type('PRESENTS',958,296,tall?44:36,14,smooth(10.9,12.26,t),false);
   }else{
     const u=smooth(0,8,t),rim=(874-149*u)*(1-settle)+(540+((tall?-.175:-.044)*h+(tall?.1:.075)*min(w,h))/unit)*settle,r=2190-310*u;
     const gpu=stage.opening(ctx,{w,h,unit,t,title,cx:960,cy:rim+r,r,low:eco,mx,my},()=>{
     ctx.globalAlpha=.62;earth(960,rim+r,r,t+41,eco?360:tall?420:670,true);ctx.globalAlpha=1;
     const halo=ctx.createRadialGradient(960,rim+r,r-85,960,rim+r,r+65);
     for(const [k,c] of [[0,'#22419000'],[.5,'#4b9ee981'],[.56,'#bce3ff'],[.59,'#67b8ffae'],[1,'#376fd000']])halo.addColorStop(k,c);
     ctx.fillStyle=halo;ctx.fillRect(-w/unit,rim-80,3*w/unit,h/unit);
     });
     const endX=tall?.33*w/unit:(.238*min(w,h)-.204*w)/unit;
     const x=(356-184*u)*(1-settle)+endX*settle,y=rim+r-sqrt(r*r-x*x),b=.34+.84*exp(-(((t-1.42)/.75)**2));
     flare(960-x,y,445,gpu?b*.63:b,.42);flare(960-x,y,180,b*1.6,.32);flare(960-x,y,650,b,.013);
     const s=1.053-.053*smooth(.94,6.9,t),hold=1-smooth(5.65,6.92,t);
     type('ORIGINS',438,1310*s,213*s,62,smooth(.87,2.7,t)*hold);
     const p=smooth(2.48,4.1,t);
     type('DIRECTOR’S CUT',597+6*(1-p),tall?680:516,tall?65:46,14,p*hold,false);
   }
   ctx.restore();
   const fade=title?smooth(0,1.1,t):smooth(0,1.32,t)*(1-smooth(14.7,16,t));
   ctx.fillStyle='rgba(0,0,0,'+(1-fade)+')';ctx.fillRect(0,0,w,h);
   if(!reduced&&seconds>=14.55&&seconds<21.94)filmmaker(seconds,w,h,tall);
 }
 return {draw,get revision(){return revision},release(){lookup=pixels=null;sphere.width=0;longitude=-1;canvas.width=1}};
};
