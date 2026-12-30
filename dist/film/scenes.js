/* Origins · The photographic plates share a camera with the stellar and
   ocean simulations. World units use the shorter frame dimension. */
window.cinematography=function(canvas){
 const c=canvas.getContext('2d',{alpha:false});
 const {PI,cos,sin,pow,min,max,sqrt,abs}=Math, tau=PI*2;
 let seed=6781;
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296),sat=x=>max(0,min(1,x)),fract=x=>x-Math.floor(x);
 function sm(a,b,x){const q=sat((x-a)/(b-a));return q*q*(3-2*q)}
 let w,h,s,mob,x,y,p,t,mx,my,ratio=1,low=false;
 const images={},file={
  ashes:'film/ashes.webp',earthday:'film/earthday.jpg',earthclouds:'film/earthclouds.jpg',earthnight:'film/earthnight.jpg',stars:'assets/stars.webp',galaxy:'film/galaxy.jpg',nova:'film/nova.jpg',nebula:'film/nebula.jpg',
  sun:'film/sun.jpg',moon:'film/moon.jpg',ocean:'film/ocean.webp',reef:'film/reef.webp',forest:'film/forest.webp',
  observer:'film/observer.webp',giants:'film/giants.webp',survivor:'film/survivor.webp',tracks:'film/tracks.webp',blue:'film/blue.jpg',earth:'film/earth.jpg'
 };
 for(let n=0;n<14;n++)file['macro'+n]='film/macro'+n+'.webp';
 const macro=macroUnit(c,request),medium=makeMedium(c);
 const layer=document.getElementById('universe');
 let pending=0,gl=false,view;
 const lens=makeLens(),volume=makeVolume();
 for(const name in file){
   const im=images[name]=new Image();im.decoding='async';
   im.fetchPriority=name==='ashes'?'high':'low';
   im.onload=()=>{pending++;if(name==='ashes')document.getElementById('sky').style.display='none'};
   im.onerror=()=>{if(!im.dataset.retry){im.dataset.retry='1';im.src=file[name]+'?retry=1'}};
   if(name==='ashes'||name==='stars')im.src=file[name];
 }
 const ranges={galaxy:[5.6,9],sun:[6.9,16],nova:[8.8,12],nebula:[8.2,12],moon:[10,17],earthclouds:[13.5,19],ocean:[14.9,19],reef:[17,21],forest:[18.6,23],giants:[19.4,24],survivor:[21,25],tracks:[22,26],observer:[23,27],blue:[25,29],earth:[25,29],earthday:[25,29],earthnight:[25,29]};
 function request(name){const im=images[name];if(im&&!im.hasAttribute('src'))im.src=window.localMaps?.[name]||file[name];return im}
 // Only prefetch a photographic plate for an actual photographic shot.
 let previous=-1;
 function predict(pos){
   if(previous===Math.floor(pos*4))return;
   previous=Math.floor(pos*4);
   for(const [name,[a,b]] of Object.entries(ranges))if(pos>=a&&pos<=b&&name!=='reef')request(name);
   if(pos>=18&&pos<=21)space.prefetchSea();
   if(pos>25)request('earthclouds')
 }
 const space=makeSpace(document.getElementById('universe'),images);
 window.addEventListener('oceanready',()=>pending++);
 const liveMacro=id=>id!==0&&id!==4&&id!==27;
 const particles=Array.from({length:1600},()=>[rand(),rand(),rand(),rand(),rand(),rand()]);
 const on=(a,b,d,e)=>sm(a,b,p)*(1-sm(d,e,p));
 function resize(){
  w=innerWidth;h=innerHeight;s=min(w,h);mob=w/h<.92;
  ratio=min(devicePixelRatio,1.75,sqrt((low?970000:2250000)/w/h));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  c.setTransform(ratio,0,0,ratio,0,0);
 }
 const softened={};
 function edgeFade(name,source){
   if(softened[name])return softened[name];
   const a=document.createElement('canvas');a.width=Math.min(2200,source.naturalWidth);a.height=Math.round(a.width*source.naturalHeight/source.naturalWidth);
   const b=a.getContext('2d');b.drawImage(source,0,0,a.width,a.height);
   b.globalCompositeOperation='destination-in';
   for(const ends of [[a.width,0],[0,a.height]]){
      const g=b.createLinearGradient(0,0,...ends);
      for(const [s,a] of [[0,0],[.16,1],[.84,1],[1,0]])g.addColorStop(s,'rgba(0,0,0,'+a+')');
      b.fillStyle=g;b.fillRect(0,0,a.width,a.height)
   }
   return softened[name]=a
 }
 function plate(n,xx,yy,width,alpha=1,angle=0,ax=.5,ay=.5,mode='source-over'){
  if(alpha<=0)return;const im=request(n);if(!im.naturalWidth)return;
  const height=width*im.naturalHeight/im.naturalWidth;
  c.save();c.translate(xx,yy);c.rotate(angle);c.globalAlpha=sat(alpha);
  c.globalCompositeOperation=mode;
  c.drawImage(n==="galaxy" ||n==="nova"?edgeFade(n,im):im,-ax*width,-ay*height,width,height);c.restore();
 }
 function haze(xx,yy,r,col,a=1,v=1){
   if(a<=.001||r<=.1)return;
   c.save();c.globalCompositeOperation='lighter';c.globalAlpha=sat(a);
   c.translate(xx,yy);c.scale(1,v);const g=c.createRadialGradient(0,0,0,0,0,r);
   for(const [u,k] of [[0,'ff'],[.12,'ac'],[.42,'47'],[.72,'13'],[1,'00']])g.addColorStop(u,col+k);
   c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore();
 }
 function fill(col,a=1){
   c.save();c.fillStyle=col;c.globalAlpha=sat(a);c.fillRect(0,0,w,h);c.restore()
 }
 function point(xx,yy,r,col,alpha){
   c.fillStyle=col;c.globalAlpha=sat(alpha);c.beginPath();c.arc(xx,yy,r,0,tau);c.fill();
 }
 function drift(strength,zoom,amount,cx=x,cy=y,scale=s,col='#dbedff'){
   if(strength<.001)return;
   c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<amount;i++){
    const [u,v,z,q,j,b]=particles[i];
    const depth=fract(z+zoom*.24+t*.0012);
    const k=1/(1.04-depth),a=depth*sm(1,.87,depth)*strength*(.58+.3*sin(t*.8+q*20));
    const xx=cx+((u-.5)*1.64+mx*.02)*scale*k, yy=cy+((v-.5)*1.64+my*.02)*scale*k;
    if(xx<0||xx>w||yy<0||yy>h)continue;
    const radius=.35+k*(.04+pow(b,5)*.4);
    point(xx,yy,radius,j>.84?'#ffdfa7':col,a);
    if(radius>1.55)haze(xx,yy,radius*8,col,a*.32)
   }
   c.restore();
 }
 function collapse(){
   const unfold=sm(7.42,8.42,p),jump=sm(8.21,8.75,p);
   const extent=s*(mob?1.54:1.74);
   if(!gl)plate('galaxy',x,y,extent*(.24+.83*unfold+2.75*jump),on(7.35,7.91,8.35,8.82),-.24+.21*unfold+.34*jump+.22*sin(view.yaw),.51,.48,'screen');
   drift(on(7.42,8.21,8.54,8.98),2.3*jump,1300);
   const heat=on(8.28,8.75,9.92,10.06),swell=sm(8.26,9.27,p),contract=sm(9.53,9.985,p);
   if(heat>.001&&!gl){
     const R=s*(.015+swell*.327)*(1-.959*contract),spin=p*1.7+.035*t+view.yaw;
     haze(x,y,R*2.26,'#fe5217',heat*.89);haze(x,y,R*1.34,'#ffc042',heat*.6);
     c.save();c.globalAlpha=heat;
     c.beginPath();c.arc(x,y,R,0,tau);c.clip();c.fillStyle='#c53708';c.fillRect(x-R,y-R,2*R,2*R);
     plate('sun',x,y,R*2.52,heat*.9,spin*.31,.5,.5,'lighter');
     c.restore();
     // Nested burning shells open toward the camera before core collapse.
     const split=sm(8.7,9.15,p)*(1-sm(9.43,9.81,p));
     if(split>.001){
       // Open a foreshortened window in the photosphere. Each inner shell
       // shears at its own rate, with convection brightest at the boundary.
       c.save();c.translate(x,y);c.rotate(-.54+.14*sin(spin));
       const layers=['#982508','#ed5217','#ff8222','#ffb43a','#ffe299','#fff8dd'];
       for(let i=0;i<layers.length;i++){
         const phase=spin*(1.6+i*.22)+i*2.37;
         const size=R*(.79-.128*i)*pow(split,.72);
         const offset=R*(.57-.26*split)*(1-i*.138);
         c.save();c.translate(offset,0);c.scale(.74+.026*i,1);
         c.beginPath();
         for(let j=0;j<=100;j++){
           const a=tau*j/100;
           const r=size*(1+.015*sin(7*a+phase)+.009*cos(17*a-phase)+.006*sin(33*a+phase));
           c.lineTo(r*cos(a),r*sin(a))
         }
         c.closePath();c.clip();
         const g=c.createRadialGradient(-size*.16,0,0,0,0,size*1.03);
         g.addColorStop(0,'#fff7c0');g.addColorStop(.64,layers[i]);g.addColorStop(.91,layers[i]);
         g.addColorStop(1,i<4?'#6c1707':'#ffb13a');
         c.fillStyle=g;c.fillRect(-size*1.1,-size*1.1,size*2.2,size*2.2);
         plate('sun',0,0,size*3.7,.73,.19*phase,.5,.5,'overlay');
         plate('nebula',0,0,size*4.3,.43,-.09*phase,.5,.5,'screen');
         c.restore();
       }
       haze(.12*R,0,R*.61,'#ffbb64',.87*split);
       c.restore();
     }
     for(let i=0;i<430;i++){
       const [a,b,d,u]=particles[i],ang=a*tau+spin*b;
       const r=R*(1+.055*sin(ang*7+spin)+.25*pow(d,7));
       point(x+r*cos(ang),y+r*sin(ang),max(.3,2*u),'#ffd484',heat*.5*b)
     }
     c.globalAlpha=1;
   }
   const shock=sm(9.96,10.69,p),rem=on(9.985,10.245,10.53,10.98);
   if(p>9.82){
     const D=s*(.018+1.43*pow(shock,.45)+1.7*sm(10.38,10.95,p));
     plate('nova',x,y,D,rem,.13-.22*shock,.5,.49,'screen');
     const flash=on(9.86,9.99,10,10.23);
     haze(x,y,s*(.09+1.5*sm(9.95,10.11,p)),'#ffb472',flash);
     haze(x,y,s*1.6,'#fff1d5',flash,.032);
     fill('#ffedd5',.4*flash);
     if(!gl&&p<10.8){
       c.save();c.globalCompositeOperation='lighter';
       for(const [u,v,z,k,b,q] of particles){
         const a=u*tau,dist=D*.63*sqrt(1-(2*v-1)**2)*(.43+z**3);
         c.globalAlpha=sat(rem*(1-shock)*(.3+b));
         c.strokeStyle=q<.5?'#aff3ff':'#ffc08a';c.lineWidth=.4+k*1.6;
         c.beginPath();c.moveTo(x+cos(a)*dist,y+sin(a)*dist);
         c.lineTo(x+cos(a)*dist*(1+.14*k),y+sin(a)*dist*(1+.14*k));c.stroke();
       }c.restore()
     }
     const cloud=on(10.41,10.97,11.26,11.91);
     plate('nebula',w*.5+mx*10,h*.49+my*10,max(w,h*1.73)*(1.15+.35*sm(10.45,11.8,p)),cloud,.03-.05*cloud,.5,.46);
     drift(cloud,(p-10.4)*1.5,730);
   }
 }
 function oceanLight(a){
   c.save();c.globalCompositeOperation='lighter';
   for(let i=0;i<13;i++){
     const u=.63+sin(i*3.7+t*.15)*.15;
     const g=c.createLinearGradient(u*w,-8,u*w,h*.8);g.addColorStop(0,'#a0fff4');g.addColorStop(1,'#36756b00');
     c.fillStyle=g;c.globalAlpha=a*(.027+particles[i][0]*.053);
     c.beginPath();c.moveTo(u*w,-1);c.lineTo(u*w+s*.035,0);c.lineTo(w*(u-.06*i),h*.86);c.lineTo(w*(u-.075*i)-s*.07,h*.86);c.fill();
   }c.restore()
 }
 function microbe(cx,cy,R,amount,birth,theta,hue){
   if(amount<=0||R<.3)return;
   c.save();c.translate(cx,cy);c.rotate(theta);c.globalAlpha=amount;
   const g=c.createRadialGradient(0,0,0,0,0,R*1.12);
   g.addColorStop(0,'#012625d5');g.addColorStop(.67,hue+'41');g.addColorStop(.85,hue+'75');g.addColorStop(1,hue+'1d');
   c.beginPath();
   const segments=R<55?32:160;
   for(let i=0;i<=segments;i++){
     const a=tau*i/segments, r=R*(1+.04*sin(6*a+t*.77)+.036*cos(3*a-t*.4));
     const dx=cos(a)*r,dy=sin(a)*r*(.66-.59*birth*Math.exp(-dx*dx/(.083*R*R)));
     c.lineTo(dx,dy)
   }
   c.closePath();c.fillStyle=g;c.fill();c.strokeStyle=hue;c.lineWidth=max(1,R*.015);c.stroke();
   c.clip();c.globalCompositeOperation='lighter';
   const count=R<55?28:850;
   for(let i=0;i<count;i++){
     const [u,v,z,q]=particles[i],a=u*6.28+.15*t*q;
     const tx=(v-.5)*R*1.99+sin(a*4)*R*.038,ty=(z-.5)*R*1.34+cos(a)*R*.04;
     point(tx,ty,max(.3,R*(.002+.016*q**5)),i%5?hue:'#ffdf94',amount*(.07+.49*z));
   }
   for(const side of [-1,1]){
     c.strokeStyle='#b2ffe7';c.globalAlpha=.52*amount;c.lineWidth=R*.005;c.beginPath();
     for(let j=0;j<80;j+=R<55?5:1){
       const a=j*.128;
       c.lineTo((side*(.33+birth*.21)+sin(a*3+t*.6)*.16+cos(a*.7)*.06)*R,(sin(a)*.14+cos(a*6+t*.2)*.13)*R)
     }c.stroke()
   }
   c.restore();
 }
 // The camera crosses a moving cloud deck at the end of the descent.
 // Both views are fully obscured when the projection changes at 16.39.
 function cloudDeck(){
   const cover=on(16.23,16.375,16.41,16.565);
   if(!cover)return;
   const travel=sm(16.23,16.565,p);
   const width=max(w,2*h);
   c.save();
   const fog=c.createLinearGradient(0,0,0,h);
   fog.addColorStop(0,'#111b29');fog.addColorStop(.45,'#485363');fog.addColorStop(.68,'#343f4a');fog.addColorStop(1,'#0e1923');
   c.globalAlpha=cover;c.fillStyle=fog;c.fillRect(0,0,w,h);
   plate('earthclouds',w*.53,h*.53,width*(1.15+travel*.79),cover*.39,-.22,.52,.50,'screen');
   plate('earthclouds',w*.5,h*.5,width*(1.66+travel*2.24),cover*.55,.14,.37+.1*travel,.38,'screen');
   haze(w*.74,h*(.54-.22*travel),width*.41,'#ffb15e',cover*.36,.28);
   c.restore();
 }
 function life(){
   const sea=on(16.39,16.405,17.28,17.84),dive=sm(17.12,17.81,p);
   if(sea>0){
     plate('ocean',w*.5,h*(.5-.43*dive)+sin(t*1.1)*5,max(w,h*1.78)*(1.13+.29*dive),sea,cos(t*.56)*.014,mob?.64:.51,.51);
     c.save();
     if(!gl)for(let i=0;i<420;i++){
       const [a,b,d,q]=particles[i];c.globalAlpha=sea*.32*q;c.strokeStyle='#c7ecfc';
       const xx=fract(a-t*.086*d)*w,yy=fract(b+t*(.54+.42*d))*h;
       c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-5*d,yy+16*d);c.stroke();
     }c.restore();
   }
   const water=on(17.22,17.93,19.28,20.13);
   if(water>0){
     const g=c.createRadialGradient(x,y-h*.28,0,x,y-h*.28,h);
     const oxygen=sm(18.36,18.97,p);
     g.addColorStop(0,'rgb('+(21+19*oxygen)+','+(83+37*oxygen)+','+(98+14*oxygen)+')');g.addColorStop(.48,'#032f39');g.addColorStop(1,'#00070d');fill(g,water);
     oceanLight(water);
     if(!gl){
     const divide=sm(17.74,18.18,p),separate=sm(18.15,18.66,p),pull=1-sm(18.31,18.93,p)*.93;
     const r=s*.3*water*pull;
     haze(x,y,r*1.8,'#72fee1',.22*water);
     microbe(x,y,r,water*(1-separate),divide,-.53+view.yaw*.42,'#9bfff0');
     for(const sign of [1,-1])microbe(x+sign*(.52+separate)*r,y-sign*.44*r,.67*r,water*separate,0,-.53+sign*separate*.31,'#abffe6');
     const colony=on(18.38,18.99,19.34,19.94);
     if(colony>0){
       for(let j=0;j<14;j++){
         const [u,v,z,k]=particles[j],size=s*(.008+z*z*.023)*colony;
         for(let i=0;i<18;i++){
           const xx=u*w+size*(i-8)*1.25;
           const yy=v*h+sin(i*.32+t*.27+j)*size*2-s*.33*(p-19);
           microbe(xx,yy,size,.86*colony,0,cos(i*.3+t*.19)*.57,'#b5eb83')
         }
       }
       for(let i=0;i<140;i++){
         const [u,v,z,q]=particles[850+i],r=s*(.0018+.023*z**6);
         const xx=w*fract(u+.016*sin(t*.7+i)),yy=h*fract(v-(p-18.3)*q-t*.04*(q+.1));
         c.beginPath();c.arc(xx,yy,r,0,tau);c.strokeStyle='#cff7ed';c.lineWidth=.7;c.globalAlpha=colony*(.2+z*.51);c.stroke();
         point(xx-r*.42,yy-r*.56,.15*r,'#ccffff',colony*.85)
       }c.globalAlpha=1;
     }
   }
   }
   const reef=on(19.37,19.97,20.32,20.88);
   if(reef>0){
     const swim=sm(19.44,20.91,p);
     plate('reef',w*.5,h*.5,max(w,1.776*h)*(1.13+.32*swim),reef,-.016+.028*swim,mob?.65-.022*swim:.5,.48+.065*swim);
     oceanLight(reef);
   }
   drift(on(17.36,17.95,20.27,20.76),p*1.66,500,x,y,s,'#c1ffe9');
   const green=on(20.31,20.71,21.27,21.84),up=sm(20.41,21.86,p);
   if(green>0){
     plate('forest',w*.5,h*.5,max(w,1.775*h)*(1.22+.26*up),green,.07-.13*up,.56,.589-.24*up);
     haze(w*.81,h*.09,s*.64,'#ffcd89',green*.57);
     drift(green,up*1.4,390,x,y,s,'#ffd088');
   }
 }
 const epochs=buildEpochs(c,particles,sm,plate,haze,fill,point,drift);
 function returnHome(){
   if(gl&&p>=27.46)return;
   const night=on(27.37,27.91,28.04,28.56);
   if(night)plate('earth',.5*w,.5*h,max(w,h*1.78)*(1.64-.59*sm(27.52,28.53,p)),night,-.04+.07*night,.51,.49);
   const globe=sm(28.06,28.56,p);
   if(globe){
     const exit=sm(28.08,28.85,p),D=s*(2.9-2.62*pow(exit,.67));
     const cx=w*(.58-.08*exit),cy=h*(.72-.465*exit);
     haze(cx,cy,D*.64,'#538ae7',globe*.55);
     plate('blue',cx,cy,D,globe,-.1+.1*exit,.5,.5,'screen');
     drift(globe*.6,exit,920,cx,cy);
   }
 }
 // The return montage can itself fall inside an edit. Its scratch
 // buffer must never overwrite the outgoing shot of the master timeline.
 const memory=document.createElement('canvas'),memoryCtx=memory.getContext('2d');
 const overlap=document.createElement('canvas'),buffer=overlap.getContext('2d',{alpha:true});
 const defocus=document.createElement('canvas'),dof=defocus.getContext('2d',{alpha:false});
 // Composite the two levels of focus separately. Only one subject can be
 // resolved at once as the lens crosses the gap between two scales.
 function rack(phase,cx,cy,left){
   const blur=sm(.04,.48,phase)*(1-sm(.52,.96,phase));
   const mix=sm(.31,.69,phase);
   const a=low?224:352,b=Math.max(64,Math.round(a*h/w));
   if(defocus.width!==a||defocus.height!==b){defocus.width=a;defocus.height=b}
   dof.imageSmoothingEnabled=true;
   dof.imageSmoothingQuality='medium';
   dof.filter='blur('+(.017*min(a,b)*blur+1.25*blur)+'px)';
   dof.globalAlpha=1;dof.drawImage(overlap,0,0,a,b);
   dof.globalAlpha=mix;dof.drawImage(canvas,0,0,a,b);
   c.save();
   if(phase<.5){
     const scale=1+phase*.36;
     c.translate(cx,cy);c.scale(scale,scale);c.translate(-cx,-cy);
     c.drawImage(overlap,0,0,w,h);
   }
   c.restore();
   if(blur>.0001){
     c.save();c.globalAlpha=blur;c.imageSmoothingEnabled=true;
     const mag=1+.21*blur;
     c.translate(cx,cy);c.scale(mag,mag);c.translate(-cx,-cy);
     c.drawImage(defocus,0,0,w,h);c.restore();
     const cold=[30,32,34,38].includes(left);
     haze(cx,cy,s*.42,cold?'#71c7b4':'#ffb66b',.21*blur*blur)
   }
 }
 function capture(){
   if(!layer.hidden){
     c.save();c.globalAlpha=Number(layer.style.opacity||1);c.drawImage(layer,0,0,w,h);c.restore()
   }
 }
 resize();
 return {opening:space.opening,get soft(){return low},resize,images,request,get hardware(){return space.hardware},get loaded(){return pending},lower(){if(!low){low=true;resize()}},restore(){if(low){low=false;resize()}},
 draw(position,seconds,ax,ay,orbit){
   const shot=Math.max(0,Math.min(56,Math.round(position))),record=cut.rows[shot];
   for(let n=shot;n<=Math.min(shot+2,56);n++){
     const next=cut.rows[n];if(next.extra){
       if(!liveMacro(next.id))macro.prepare(next.id);
       else if([5,8,25].includes(next.id)){
         request('sun');if(next.id===25){request('moon')}
       }
       else if([9,10,11].includes(next.id))request('moon');

       if(next.id>=16&&next.id<=19)space.prefetchSea()
     }else predict(next.id)
   }
   // A moving overlap evaluated from film time in both directions.
   // Composite the actual WebGL frames while their drawing buffers are live.
   const edge=Math.floor(position)+.5,left=Math.floor(position),right=left+1;
   // These boundaries keep the same geometry, lighting and lens on both sides.
   const continuous=[3,8,9,15,33,37,48].includes(left);
   const joins=!continuous&&cut.rows[right]&&(cut.rows[left]?.extra||cut.rows[right].extra);
   const wide=[0,4,13,16,18,29,34,39,47,55].includes(left);
   const span=wide?.126:([1,2,14,19,21,22,24,25,30,31,32,36,37,38,48,49,50,51,52,54].includes(left)?.078:.099);
   if(!joins||Math.abs(position-edge)>=span||orbit.focus>.005){
     render(shot,position);return
   }
   const phase=sat((position-edge+span)/(2*span)),alpha=sm(.06,.94,phase);
   if(overlap.width!==canvas.width||overlap.height!==canvas.height){
     overlap.width=canvas.width;overlap.height=canvas.height
   }
   function easeShot(n){
     const delta=position-n,dist=Math.abs(delta);
     return n+Math.sign(delta)*(.5-span+span*(1-(1-sat((dist-.5+span)/(2*span)))**2))
   }
   render(left,easeShot(left));capture();buffer.drawImage(canvas,0,0);
   render(right,easeShot(right));capture();layer.hidden=true;
   c.save();
   // Match the centre of interest to the orbit camera. Close the gap
   // between scales with a modest continuous push through the outgoing plane.
   const reach=1+alpha*(wide?.135:.058),cx=w*(mob?.5:.65),cy=h*(mob?.3:.45);
   if([1,14,30,32,34,49,51,54].includes(left)){
     // A moving aperture carries the next scale out of a bright region
     // of the departing scene. Its edge is completely soft at the cut.
     const k=sm(0,1,phase),R=Math.hypot(w,h)*ratio*(.002+1.54*k);
     const ox=cx*ratio,oy=cy*ratio;
     buffer.save();buffer.globalCompositeOperation='destination-out';
     const iris=buffer.createRadialGradient(ox,oy,0,ox,oy,R);
     iris.addColorStop(0,'rgba(0,0,0,'+sm(0,.25,phase)+')');
     iris.addColorStop(.51,'rgba(0,0,0,'+sm(.12,.55,phase)+')');
     iris.addColorStop(1,'rgba(0,0,0,'+sm(.53,1,phase)+')');
     buffer.fillStyle=iris;buffer.fillRect(0,0,overlap.width,overlap.height);buffer.restore();
     c.translate(cx,cy);c.scale(1+.54*k,1+.54*k);c.translate(-cx,-cy);
     c.drawImage(overlap,0,0,w,h);c.restore();
     haze(cx,cy,s*(.26+.69*k),left>=30&&left<40?'#95ffea':'#ffb36b',.33*sin(PI*k));return
   }
   if([2,21,50,52].includes(left)){
     rack(phase,cx,cy,left);c.restore();return
   }
   // Carry the gaze across a travelling focus plane. At a change of scale,
   // the incoming image resolves at the subject first, then at the periphery.
   c.translate(cx,cy);c.scale(reach,reach);c.translate(-cx,-cy);
   if([13,16,19,22,25,29,36,38,47].includes(left)){
     buffer.save();buffer.globalCompositeOperation='destination-out';
     const radius=(.001+phase*phase*1.04)*Math.hypot(w,h);
     const mask=buffer.createRadialGradient(cx*ratio,cy*ratio,0,cx*ratio,cy*ratio,radius*ratio);
     mask.addColorStop(0,'rgba(0,0,0,'+sm(0,.52,phase)+')');
     mask.addColorStop(.43,'rgba(0,0,0,'+sm(.08,.82,phase)+')');
     mask.addColorStop(1,'rgba(0,0,0,'+sm(.4,1,phase)+')');
     buffer.fillStyle=mask;buffer.fillRect(0,0,overlap.width,overlap.height);buffer.restore();
     c.globalAlpha=1-sm(.64,1,phase)
   }else c.globalAlpha=1-alpha;
   c.drawImage(overlap,0,0,w,h);c.restore();
   if(wide)haze(cx,cy,s*.75,left===28?'#61adc9':'#ffd396',.135*sin(alpha*PI))
   function render(shot,position){
   const record=cut.rows[shot],local=position-shot+.5;
   if(record.extra&&record.id!==4){
     const full=liveMacro(record.id);
     const amount=full?1:macro.visibility(record.id,local,orbit);
     layer.hidden=true;canvas.style.opacity=1;
     function closeUp(object,phase){
       const rendered=amount>.001&&space.macroRender(object,phase,seconds,w,h,ax,ay,orbit,low);
       layer.style.opacity=String(amount);
       if(!full||!rendered)return false;
       medium(object,phase,seconds,w,h,ax,ay,orbit,low);
       if(layer.hidden)space.composite(c,w,h,low,1);
       else {capture();layer.hidden=true}
       c.save();macro.draw(object,phase,seconds,w,h,ax,ay,orbit,low,1,true);c.restore();
       return true
     }
     if(record.id===25){
       const marks=[0,.224,.447,.658,1],objects=[5,10,12,26];
       const i=local<marks[1]?0:local<marks[2]?1:local<marks[3]?2:3;
       const chapter=j=>closeUp(objects[j],sat((local-marks[j])/(marks[j+1]-marks[j])));
       const near=marks.findIndex((k,n)=>n>0&&n<4&&Math.abs(k-local)<.029);
       if(near>0&&orbit.focus<.01){
         if(memory.width!==canvas.width||memory.height!==canvas.height){
           memory.width=canvas.width;memory.height=canvas.height
         }
         const k=sm(-.029,.029,local-marks[near]),x=w*(mob?.5:.645),y=h*(mob?.30:.44);
         chapter(near-1);memoryCtx.drawImage(canvas,0,0);chapter(near);
         const r=ratio*(.001+k*1.46)*Math.hypot(w,h);
         const mask=memoryCtx.createRadialGradient(x*ratio,y*ratio,0,x*ratio,y*ratio,r);
         mask.addColorStop(0,'rgba(0,0,0,'+sm(0,.27,k)+')');
         mask.addColorStop(.49,'rgba(0,0,0,'+sm(.09,.64,k)+')');
         mask.addColorStop(1,'rgba(0,0,0,'+sm(.38,1,k)+')');
         memoryCtx.save();memoryCtx.globalCompositeOperation='destination-out';
         memoryCtx.fillStyle=mask;memoryCtx.fillRect(0,0,memory.width,memory.height);memoryCtx.restore();
         c.save();c.translate(x,y);c.scale(1+.34*k,1+.34*k);c.translate(-x,-y);
         c.drawImage(memory,0,0,w,h);c.restore();
         haze(x,y,s*.56,near===1?'#ffd591':'#adf1ff',.37*sin(k*PI),.42);return
       }
       if(chapter(i))return
     }else if(closeUp(record.id,local))return;
     const rendered=amount>.001;
     c.save();macro.draw(record.id,local,seconds,w,h,ax,ay,orbit,low,amount);
     if(rendered)space.composite(c,w,h,low,amount);c.restore();return
   }
   // Stretch the original recombination-to-darkness move through the oxygen
   // question. Match velocity at both ends of the extended camera track.
   if(shot>=8&&shot<=10){
     const k=(position-7.5)/3;position=3.5+3*k-3*k*k+2*k*k*k
   }else position=record.id+position-shot;
   predict(position);view=orbit;
   p=position;t=seconds;mx=ax;my=ay;x=w*(mob?.5:.63)+s*.015*mx;y=h*(mob?.35:.42)+s*.016*my;
   if(p<.3&&!images.ashes.naturalWidth){canvas.style.opacity=0;return}
   canvas.style.opacity=1;fill('#010208');
   if(p>.31)plate('stars',w*.5,h*.5,max(w,h*1.78)*1.06,.35+.12*sin(p),0,.5,.5);
   // Track the chronologically adjacent reef and forest on a shared lens.
   let seaShot=false;
   if(p>=19.5&&p<20.71){
     space.prefetchSea();
     seaShot=space.sea(sat((p-19.5)/1.21),t,w,h,mx,my,view,low)
   }
   gl=seaShot||space.render(p,t,w,h,mx,my,view,low);
   if(seaShot){
     if(p<=20.25)return;
     // Capture the live surface before the upward move through the canopy.
     capture();layer.hidden=true;
     const blend=sm(20.25,20.71,p),up=sm(20.41,21.86,p);
     const fx=w*.81,fy=h*.09,rr=Math.hypot(w,h),travel=rr*1.24*blend;
     const fern=images.forest;
     if(fern.naturalWidth){
       if(overlap.width!==canvas.width||overlap.height!==canvas.height){
         overlap.width=canvas.width;overlap.height=canvas.height
       }
       buffer.save();buffer.setTransform(ratio,0,0,ratio,0,0);buffer.clearRect(0,0,w,h);
       const W=max(w,1.775*h)*(1.22+.26*up),H=W*fern.naturalHeight/fern.naturalWidth;
       buffer.save();buffer.translate(w*.5,h*.5);buffer.rotate(.07-.13*up);
       buffer.drawImage(fern,-.56*W,-(.589-.24*up)*H,W,H);buffer.restore();
       const mask=buffer.createRadialGradient(fx,fy,0,fx,fy,Math.max(1,travel));
       mask.addColorStop(0,'rgba(0,0,0,'+sm(0,.13,blend)+')');
       mask.addColorStop(.47,'rgba(0,0,0,'+sm(.07,.69,blend)+')');
       mask.addColorStop(1,'rgba(0,0,0,'+sm(.41,1,blend)+')');
       buffer.globalCompositeOperation='destination-in';
       buffer.fillStyle=mask;buffer.fillRect(0,0,w,h);buffer.restore();
       c.drawImage(overlap,0,0,w,h)
     }
     haze(fx,fy,s*.64,'#ffcd89',blend*.57);
     haze(fx,fy+travel*.36,s*.83,'#9cede9',.31*sin(blend*PI),.27);return
   }else if(p>19.35&&p<20.88)request('reef');
   if(p<.66)lens(c,w,h,p,t,mx,my,view,images.ashes,haze,low);
   c.save();
   if(!gl&&p>.42){
      const dx=x+view.focus*(w*.5-x),dy=y+view.focus*(h*.48-y);
      c.translate(dx,dy);c.scale(view.zoom,view.zoom);c.rotate(.115*sin(view.yaw));
      c.translate(-x,-y);
   }
   if(p>7.35&&p<11.95)collapse();
   if(!gl&&p<8.26)window.cosmos(c,w,h,p,t,mx,my,view);
   if(!gl&&p>11.44&&p<16.39)window.solar(c,w,h,p,t,mx,my,images,view);
   if(p>16.28&&p<21.88)life();
   if(p>21.25&&p<27.76)epochs(p,t,w,h,x,y,mx,my,view,low);
   if(p>27.34)returnHome();
   c.restore();
   cloudDeck();
   if(p<21.79)volume(c,p,t,w,h,x+(w*.5-x)*view.focus,y+(h*.48-y)*view.focus,view,gl,low);
   }
 }};
};
