// Exposure and camera marks, in the coordinate system of each source image.
// A shot has one subject. Its analytical model gets a separate focal plane.
window.macroUnit=function(c,request){
 const {min,max,sin,cos,PI,exp}=Math,cl=x=>min(1,max(0,x)),sm=(a,b,u)=>{let x=cl((u-a)/(b-a));return x*x*(3-2*x)};
 const sequence=[0,6,'stars','stars','stars',8,8,8,'nova',12,5,10,13,9,9,2,2,2,3,'ocean',7,11,1,4,4,'nebula',6,0];
 const key=i=>typeof sequence[i]==='number'?'macro'+sequence[i]:sequence[i];
 const plates={
 // Start and end marks x/y, magnification, camera roll in degrees
 0:[.66,.52,.612,.554,1.015,1.17,0],
 1:[.685,.454,.694,.432,1.045,2.12,-3],
 5:[.72,.47,.606,.41,1.01,1.84,5],
 8:[.49,.5,.45,.52,1.59,1.02,-4],
 9:[.55,.48,.72,.42,1.08,1.34,-4],
 10:[.64,.52,.51,.46,1.01,1.19,4],
 11:[.62,.44,.75,.39,1.28,1.04,4],
 12:[.56,.44,.68,.59,1.015,1.27,0],
 13:[.63,.50,.73,.48,1.03,1.68,-5],
 16:[.53,.55,.52,.3,1.09,1.3,0],
 17:[.54,.34,.66,.69,1.23,1.54,1],
 18:[.66,.62,.55,.48,1.46,1.03,3],
 19:[.6,.59,.59,.4,1.27,1.03,0],
 20:[.58,.41,.616,.315,1.03,1.94,6],
 21:[.71,.48,.72,.52,1.02,1.53,-4],
 22:[.56,.44,.65,.51,1.14,1.4,-6],
 23:[.66,.47,.68,.55,1.025,1.78,4],
 26:[.694,.432,.685,.454,1.93,1.05,3],
 27:[.61,.56,.665,.52,1.18,1.015,0]
 };
 const env=[0,6,6,'stars','stars',8,8,8,'nova',12,12,10,13,9,9,2,2,2,3,'ocean',7,11,1,4,4,'nebula',6,0];
 const name=n=>typeof n==='number'?'macro'+n:n;
 const fields=new Map();
 // The rim carries a soft, off-axis reflection of the environment. The negative
 // space around the subject is kept clear, even when rotating or zooming.
 function field(n){
   if(fields.has(n))return fields.get(n);
   const source=request(name(n));if(!source.naturalWidth)return;
   const a=document.createElement('canvas');a.width=1152;a.height=864;
   const k=a.getContext('2d');
   k.drawImage(source,0,0,a.width,a.height);
   const g=k.createRadialGradient(674,399,74,674,399,564);
   g.addColorStop(0,'#0000');g.addColorStop(.35,'#0001');g.addColorStop(.74,'#000b');g.addColorStop(1,'#000d');
   k.globalCompositeOperation='destination-in';k.fillStyle=g;k.fillRect(0,0,a.width,a.height);
   fields.set(n,a);return a
 }
 const echoes=[8,5,13,6],soft=new Map();
 function prepare(i){
   request(key(i));request(name(env[i]));
   if(i===17)request("macro3");
   if(i===2||i===3)request("macro12");
   if(i===25)echoes.forEach(n=>request(name(n)));
   if([5,8,25].includes(i))request('sun');
   if([9,10,11].includes(i))request('moon');
   if(i===12)request('earth')
 }
 // Small, optically diffuse environment maps supply colour without a second silhouette.
 function fog(n){
   const im=request(name(n));if(!im?.naturalWidth)return;
   if(soft.has(n))return soft.get(n);
   const a=document.createElement('canvas');a.width=36;a.height=22;
   const b=a.getContext('2d');b.drawImage(im,0,0,36,22);
   const d=document.createElement('canvas');d.width=144;d.height=88;
   const k=d.getContext('2d');k.filter='blur(10px)';k.drawImage(a,-26,-16,196,120);
   soft.set(n,d);return d
 }
 function visibility(id,u,v){
   if(id===0||id===27)return 0;
   if(id===4)return 1;
   const inspect=sm(.25,.86,v.focus);
   const film=({1:0,2:1,3:1,6:1,7:1,9:sm(.12,.4,u),10:1-sm(.43,.71,u),11:1,
    14:1,15:1,16:1-sm(.65,.98,u),17:0,
    19:1-sm(.03,.36,u),22:sm(.04,.31,u),24:1})[id]||0;
   return max(inspect,film)
 }
 function draw(id,u,t,w,h,mx,my,v,low,amount,live=false){
  const m=min(w,h),portrait=w/h<.92,look=v.focus;
  const phase=sm(0,1,u),continuum=([2,3,6,7,14,15].includes(id)?((id%2)+u)/2:phase);
  const cool=sm(.25,.76,continuum);
  const dream=id===2||id===3,leaf=id===14||id===15;
  const cx=w*(.5+(portrait?0:.163)*(1-look))+m*mx*.012,cy=h*((portrait?.312:.45)*(1-look)+.48*look)+m*my*.014;
  function light(x,y,r,col,a,aspect=1){
   if(a<.002)return;c.save();c.globalCompositeOperation='screen';c.globalAlpha=cl(a);
   c.translate(x,y);c.scale(1,aspect);let g=c.createRadialGradient(0,0,0,0,0,r);
   g.addColorStop(0,col);g.addColorStop(.32,col+'66');g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
  }
  function plate(n,q,alpha=1,marks=plates[n]){
   if(live||alpha<.002||!marks)return;
   const im=request(key(n));if(!im.naturalWidth)return;
   const f=.18*q+.82*sm(0,1,q),[a,b,d,e,z,Z,roll]=marks;
   const angle=(f-.5)*roll*PI/180,sa=Math.abs(sin(angle)),ca=cos(angle);
   const W0=im.naturalWidth,H0=im.naturalHeight;
   const pan=sin(v.yaw)*.13+mx*.012,tilt=sin(v.pitch)*.1+my*.009;
   const zoom=max((ca*w+sa*h)/W0,(ca*h+sa*w)/H0)*(z+(Z-z)*f)*max(1,v.zoom**.68);
   const W=W0*zoom,H=H0*zoom;
   const x=cx-W*(a+(d-a)*f+pan),y=cy-H*(b+(e-b)*f+tilt);
   const rx=(w*(ca-1)+sa*h)/2,ry=(h*(ca-1)+sa*w)/2;
   c.save();c.globalAlpha=cl(alpha);c.translate(w/2,h/2);c.rotate(angle);c.translate(-w/2,-h/2);
   c.drawImage(im,min(-rx,max(w+rx-W,x)),min(-ry,max(h+ry-H,y)),W,H);c.restore()
  }
  if(!live){c.fillStyle='#02050a';c.fillRect(0,0,w,h);
  }
  const cold=id>=13&&id<=19,body=id>=20&&id<25;
  const tint=cold?'#228e89':body?'#ae331b':id===9||id===10||id===3?'#395d91':'#cf6126';
  if(!live){
  const air=fog(dream?6:leaf?9:env[id]);
  if(air){
   c.save();c.globalAlpha=(id===17?.84:.49)*(1-look*.7)*(dream?1-cool:1);
   c.drawImage(air,-w*(.18+.065*continuum),-.16*h,1.42*w,1.32*h);c.restore()
  }
  if(dream){
    light(cx+.14*m,cy-.12*m,m*.78,'#cf6126',.42*(1-cool));
    light(cx+.14*m,cy-.12*m,m*.78,'#395d91',.42*cool)
  }else light(cx+.14*m,cy-.12*m,m*.78,tint,.42);
  if([2,3,8,9,10,11,25].includes(id)){
   const im=request('stars');if(im.naturalWidth){
    const W=max(w,h*1.78)*(1.08+.09*continuum);
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=(dream?.55*cool:.28)*(1-look);
    c.drawImage(im,(w-W)/2,(h-W/1.78)/2,W,W/1.78);c.restore()
   }
  }
  const environment=dream?12:leaf?9:({6:8,7:8,9:12,10:12,22:1,24:4})[id];
  if(environment!==undefined){
    const reflection=field(environment);
    if(reflection){
      c.save();c.translate(cx,cy);
      c.rotate((continuum-.5)*.28+sin(v.yaw)*.12+.011*sin(.26*t));
      c.globalCompositeOperation='screen';
      c.globalAlpha=(1-look*.81)*(dream?.19+.13*cool:id===22?.42:.49);
      const size=max(w*1.55,h*2.1)*(1+.12*continuum);
      c.drawImage(reflection,-size*.58,-size*.35,size,size*.75);c.restore()
    }
  }
  }
  let clear=1-sm(0,.24,look);
  if(live&&id===5){
    light(cx,cy,.62*m,'#ff9d19',.61+.11*sin(t*.53));
    light(cx,cy,.31*m,'#fff0a9',.54);
    light(cx,cy,1.07*m,'#ffdf95',.32,.023)
  }
  if(live&&id===8){
    light(cx,cy,m*(.28+.72*u),'#ffaf54',.41*(1-u));
    light(cx,cy,m*.64,'#ffcf70',.21,.052)
  }
  if(id===10&&u>.42&&u<.75){
    const q=sm(.42,.59,u)*(1-sm(.59,.75,u))*(1-look);
    light(cx,cy,.48*m,'#85ceff',.54*q)
  }
  if([1,9,10,19,22].includes(id))clear*=1-sm(0,.43,amount);
  if(id===16)clear*=.84;
  if(id===11)clear*=.38;
  if(!live&&id===17){
    // Look down through the water column; the rock face takes the screen
    // from below as the light from the surface is lost.
    plate(17,u,clear);
    const level=sm(.09,.94,u),waterline=h*(1.19-level*1.46);
    const drift=m*.07*sin(phase*PI);
    c.save();c.beginPath();c.moveTo(0,h);
    for(let j=0;j<=96;j++){
      const r=j/96;
      c.lineTo(r*w,waterline+drift*(.41*sin(13*r+u)+.22*sin(28*r+u)+.10*sin(53*r)-1.66*r))
    }
    c.lineTo(w,h);c.closePath();
    // Extinction in the water column softens the advancing sediment edge.
    c.save();c.globalAlpha=clear*drift/(.07*m);c.shadowBlur=.062*m;
    c.shadowColor='#113630';c.fillStyle='#102f2f';c.fill();c.restore();c.clip();
    plate(18,u,clear,[.68,.74,.66,.62,1.92,1.46,-3]);
    const veil=c.createLinearGradient(0,waterline-.12*m,0,h+.1*m);
    veil.addColorStop(0,'#125051e6');veil.addColorStop(1,'#03131944');
    c.globalAlpha=clear*(1-sm(.52,.98,u));c.fillStyle=veil;c.fillRect(0,0,w,h);c.restore();
    if(drift>0){light(cx,waterline-.06*m,m*.95,'#488d89',clear*.20*sin(phase*PI),.14)}
  }else if(id===25){
   const frames=[5,10,12,26],marks=[0,.224,.447,.658,1];
   for(let n=0;n<4;n++){
    const k=frames[n],q=cl((u-marks[n])/(marks[n+1]-marks[n]));
    const opacity=(n?sm(marks[n]-.058,marks[n]+.058,u):1)*(n===3?1:1-sm(marks[n+1],marks[n+1]+.064,u));
    plate(k,q,clear*opacity,k===26?[.685,.454,.694,.432,1.25,1.93,-3]:plates[k]);
   }
  }else plate(id,u,clear);
  if(id===1||id===26||id===25&&u>.66){
    const q=id===1?u:id===25?sm(.66,1,u):1-u;
    light(cx,cy+.025*m,.23*m,'#ffad47',(.09+.17*sm(.5,1,q))*clear,.34)
  }
  if(id===0||id===27){
   const s=id===0?phase:1-phase;
   light(cx-.14*m,cy+.025*m,.25*m,'#ffd09b',.09+.09*s,.32);
  }
  if(id===1||id===2||id===3){
   const q=id===1?u-1:id===2?u:1+u;
   light(cx+.06*m,cy-.04*m,.48*m,'#ffad55',.33*sm(-.5,0,q)*(1-sm(.37,1.4,q)));
   if(id===3)light(cx,cy,.077*m,'#ffeac3',sm(.68,1,u))
  }
  if(id===6||id===7||id===14||id===15||id===24){
   const hit=id===6?.63:id===7?.32:id===14?.54:id===15?.41:.69;
   const flash=exp(-(((u-hit)*13)**2))*(1-look),col=cold?'#c8ffee':'#ffb450';
   light(cx,cy,m*.83,col,.06+.48*flash);light(cx,cy,m*.71,col,.46*flash,.028);
   if(id===7){const q=sm(.31,.67,u);light(cx+q*m*.65,cy-q*m*.31,m*.067,'#fffbe3',sin(PI*q))}
  }
  if(id===5||id===13||id===20||id===21||id===23){
    const q=sm(.05,.94,u),beat=.5-.5*cos(q*PI*4);
    const color=id===13?'#b4e983':id===5?'#ffd652':'#ff8346';
    light(cx+m*(.2-.35*q),cy+m*(.16-.26*q),m*(.22+beat*.12),color,clear*(.08+.16*beat),.68)
  }
  if(cold){
   c.save();c.globalCompositeOperation='screen';
   for(let j=0;j<5;j++){
    const x=cx+m*(.18+.07*j+.03*sin(.27*t+j)),y=cy-.64*m;
    const g=c.createLinearGradient(x,y,x-m*.43,y+m*1.13);
    g.addColorStop(0,'#8ce8ce');g.addColorStop(1,'#07334800');
    c.globalAlpha=(.045+.024*cos(j*4+t*.31))*(1-look)*(id===17?1-sm(.56,1,u):1);c.fillStyle=g;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+m*.045,y);c.lineTo(x-m*.27,y+m*1.28);c.lineTo(x-m*.52,y+m*1.28);c.fill();
   }c.restore()
  }
  const g=portrait?c.createLinearGradient(0,h*.36,0,h*.9):c.createLinearGradient(0,0,w*.69,0);
  g.addColorStop(0,portrait?'transparent':'#01030ab0');g.addColorStop(.5,portrait?'#01030a64':'#01030a47');g.addColorStop(1,portrait?'#01030aca':'transparent');
  c.globalAlpha=1-look*.8;c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1
 }
 return {key,draw,visibility,prepare}
};
