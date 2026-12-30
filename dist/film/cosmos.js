/*
 * Origins — the first billion years.
 * The projected particle volumes use simulation time from the timeline.
 * Only idle drift and scintillation use the wall clock. Scrubbing backwards
 * restores the same paths, exposure, nucleation and filament geometry.
 */
(() => {
  'use strict';
  const {sin,cos,exp,sqrt,min,max,pow,abs,atan2,PI}=Math, TAU=2*PI;
  let seed=191057;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function bell(){return rnd()+rnd()+rnd()-1.5;}
  const sat=x=>max(0,min(1,x));
  function sm(a,b,x){const f=sat((x-a)/(b-a));return f*f*(3-2*f);}
  const fract=x=>x-Math.floor(x);
  const grain=Float32Array.from({length:65536},rnd);
  const stars=Array.from({length:2100},()=>({
    r:rnd(),a:rnd()*TAU,z:rnd(),u:bell(),v:bell(),s:rnd(),w:rnd(),q:bell()
  }));
  const cache=Object.create(null);

  function tile(id,w,h,draw){
    if(cache[id])return cache[id];
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');
    const old=seed;
    for(let i=0;i<id.length;i++)seed=(Math.imul(seed,31)+id.charCodeAt(i))>>>0;
    draw(g,w,h);
    seed=old;
    cache[id]=c;
    return c;
  }
  function noise(x,y){
    x+=512;y+=512;
    let i=Math.floor(x),j=Math.floor(y); x-=i;y-=j;
    x=x*x*(3-2*x); y=y*y*(3-2*y);
    const a=(i+256*j)&65535;
    return (grain[a]*(1-x)+grain[(a+1)&65535]*x)*(1-y)+
           (grain[(a+256)&65535]*(1-x)+grain[(a+257)&65535]*x)*y;
  }
  function fbm(x,y){
    let f=0,a=.49;
    for(let i=0;i<7;i++){
      f+=a*noise(x,y);const X=1.68*x+1.29*y+3;
      y=1.68*y-1.29*x+7;x=X;a*=.565;
    }
    return f;
  }
  // Turbulent density sheets in several spectra.
  const fields={};
  function density(n,rows=n){
    const field=fields[n]||(fields[n]={data:new Float32Array(n*n),next:0});
    const data=field.data;
    const end=min(data.length,field.next+rows*n);
    for(let i=field.next;i<end;i++){
      const x=(i%n)/n*4.3+3,y=((i/n)|0)/n*4.3;
      const a=fbm(x,y),b=fbm(x+5.4,y+17.3);
      const q=fbm(x+3.2*a,y+3.2*b);
      const f=abs(fbm(x+q*1.75,y+q)-.548);
      data[i]=max(0,1.08*q-.39+.17*exp(-f*27)+.12*(grain[(i*349)&65535]-.5));
    }
    field.next=end;
    return data;
  }
  function atmosphere(id){
    return tile(id,352,352,(g,W,H)=>{
      const image=g.createImageData(W,H),d=image.data,field=density(W);
      for(let i=0;i<W*H;i++){
        const x=(i%W)*2/W-1,y=((i/W)|0)*2/H-1,r=sqrt(x*x+y*y);
        const f=field[i],m=f*f*6,j=4*i;
        if(id==='fire'){d[j]=255;d[j+1]=35+145*m;d[j+2]=12+55*m*m;}
        if(id==='ashes'){d[j]=176+90*f;d[j+1]=61+172*f;d[j+2]=69+102*f;}
        if(id==='ether'){d[j]=66+182*f;d[j+1]=110+167*f;d[j+2]=254;}
        if(id==='afterglow'){
          const q=sm(.05,.48,f);
          d[j]=56+194*q;d[j+1]=113+77*q;d[j+2]=186-91*q;
        }
        d[j+3]=min(255,m*295)*(1-sm(.16,1,r));
      }
      g.putImageData(image,0,0);
    });
  }
  const colors={
    amber:[255,120,32], ember:[245,66,19], gold:[255,193,119], white:[255,251,240],
    ice:[143,201,255], blue:[62,117,247], pearl:[188,201,229], violet:[135,117,250]
  };
  function halo(id){
    return tile('h'+id,96,96,(g,W)=>{
      const a=g.createRadialGradient(48,48,0,48,48,48);
      for(const [r,k] of [[0,1],[.042,.94],[.12,.54],[.28,.255],[.52,.09],[.72,.026],[1,0]])
        a.addColorStop(r,'rgba('+colors[id].join(',')+','+k+')');
      g.fillStyle=a;g.fillRect(0,0,W,W);
    });
  }
  function sphere(kind){
    return tile('s'+kind,256,256,(g,W,H)=>{
      const im=g.createImageData(W,H),d=im.data,field=density(W);
      for(let i=0;i<W*H;i++){
        const x=(i%W-W*.5)*2.3/W,y=((i/W|0)-H*.5)*2.3/H;
        const r=sqrt(x*x+y*y),j=i*4,f=field[i];
        const edge=exp(-abs(1-r)*22);
        const limb=pow(sat(.46-.4*x-.43*y+.1*f),2.3);
        const b=.07+f*(.22+f*2)+limb*(.38+f)*.96;
        const flare=(edge+.19*exp(-abs(1-r)*4))*(.42+f*2.6);
        if(kind==='proton'){
          d[j]=b*385+flare*360+72;d[j+1]=b*94+flare*193;d[j+2]=b*23+flare*71;
        }else if(kind==='neutron'){
          d[j]=b*95+flare*175;d[j+1]=b*173+flare*215;d[j+2]=b*328+flare*258+47;
        }else{
          d[j]=201+56*b+72*edge;d[j+1]=227+42*b+65*edge;d[j+2]=255;
        }
        d[j+3]=255*(1-sm(.982,1.012,r))+flare*278;
      }
      g.putImageData(im,0,0);
    });
  }
  // Multiple offset stellar streams connect each projected pair of nodes.
  function ribbon(n){
    return tile('ribbon'+n,320,112,(g,W,H)=>{
      g.globalCompositeOperation='lighter';
      for(let i=0;i<51;i++){
        const bend=(n%2?1:-1)*(.078+.018*n);
        const a=H*(.5+bell()*.06),b=H*(.5+bell()*.06);
        const x1=W*(.32+bell()*.13),x2=W*(.68+bell()*.13);
        const y1=H*.5+W*bend+bell()*18,y2=H*.5-W*bend*.49+bell()*24;
        g.beginPath();g.moveTo(0,a);g.bezierCurveTo(x1,y1,x2,y2,W,b);
        g.strokeStyle=i<6?'#2d3957':'#6576a6';g.lineWidth=i<6?20:1.1+rnd()*5;
        g.globalAlpha=i<6?.091:.027;
        g.stroke();
        for(let j=0;j<135;j++){
          const t=rnd(),u=1-t;
          const x=3*u*u*t*x1+3*u*t*t*x2+t*t*t*W;
          const y=u*u*u*a+3*u*u*t*y1+3*u*t*t*y2+t*t*t*b+bell()*10;
          const r=.41+rnd()*.92;
          g.fillStyle=j%5?'#c4d5ff':'#f5d3b6';g.globalAlpha=.064+rnd()*.47;
          g.fillRect(x,y,r,r);
        }
      }
    });
  }
  const nodes=[],edges=[];
  for(let z=0;z<4;z++){
    for(let y=-3;y<=3;y++)for(let x=-5;x<=5;x++){
      const core=!x&&!y&&z===1;
      nodes.push({x:core?0:(x+bell()*.73)*.42,y:core?0:(y+bell()*.76)*.38,
        z:core?0:(z-1+bell()*.58)*.58,m:core?1:rnd(),phase:rnd()*TAU});
    }
  }
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i];
    for(let j=i+1;j<nodes.length;j++){
      const b=nodes[j],d=(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
      if(d<.316&&d>.014&&rnd()<.81)edges.push([a,b,(rnd()*6)|0]);
    }
  }
  function galaxy(i){
    return tile('galaxy'+i,160,160,(g,W,H)=>{
      g.translate(80,80);g.globalCompositeOperation='lighter';
      for(let j=0;j<4600;j++){
        const u=rnd(),theta=4*u+TAU*(j%2)*.5+(.13+.7*u)*bell();
        const r=u*65+bell()*14,x=r*cos(theta),y=r*sin(theta);
        g.globalAlpha=rnd()*(1-u*.72);
        g.fillStyle=j%3===0?'#fff0d4':'#92abf5';
        g.fillRect(x,y,.8,.8);
      }
      g.globalAlpha=.85;g.drawImage(halo('pearl'),-71,-71,142,142);
      g.globalAlpha=1;g.drawImage(halo('gold'),-36,-36,72,72);
    });
  }
  if (typeof window.setTimeout==='function') {
    const idle=window.requestIdleCallback
      ? job=>window.requestIdleCallback(job,{timeout:280})
      : job=>window.setTimeout(job,40);
    const queue=[];
    for(let y=0;y<352;y+=18) queue.push(()=>density(352,18));
    for(const id of ['fire','ashes','ether','afterglow']) queue.push(()=>atmosphere(id));
    for(let y=0;y<256;y+=18) queue.push(()=>density(256,18));
    for(const id of ['proton','neutron','star']) queue.push(()=>sphere(id));
    for(let i=0;i<6;i++) queue.push(()=>ribbon(i));
    for(let i=0;i<3;i++) queue.push(()=>galaxy(i));
    function prewarm(){
      queue.shift()();
      if(queue.length) idle(prewarm);
    }
    idle(prewarm);
  }

  window.cosmos=function(ctx,w,h,p,t,mx=0,my=0,view={yaw:0,pitch:0}){
    if(p<=.4||p>=8.25||!w||!h)return;
    const c=ctx,tall=w/h<.92,S=min(w,h),M=max(w,h),drift=sin(t*.17);
    const X=w*(tall?.5:.63)+S*(.011*mx+.006*drift);
    const Y=h*(tall?.35:.42)+S*(.012*my+.004*cos(t*.22));
    const on=(a,b,d,e)=>sm(a,b,p)*(1-sm(d,e,p));
    const box=(x,y,r)=>x>=-r&&x<=w+r&&y>=-r&&y<=h+r;
    const count=tall?890:1540;
    c.save();c.globalCompositeOperation='lighter';
    function sprite(tex,x,y,r,a,sy=r,angle=0){
      if(a<.003||r<.2||!box(x,y,max(r,sy)))return;
      c.globalAlpha=min(a,1);
      if(angle){
        c.save();c.translate(x,y);c.rotate(angle);
        c.drawImage(tex,-r,-sy,r*2,sy*2);c.restore();
      }else c.drawImage(tex,x-r,y-sy,2*r,2*sy);
    }
    function glow(id,x,y,r,a,sy=r,angle=0){sprite(halo(id),x,y,r,a,sy,angle);}
    function flare(x,y,size,a,hue){
      glow(hue,x,y,size,a*.49);
      glow(hue,x,y,size*.43,a*.71);
      glow('white',x,y,size*.163,a);
      glow(hue,x,y,size*1.37,a*.38,size*.018);
      glow('white',x,y,size*.94,a*.58,size*.0037);
      glow('white',x,y,size*.22,a*.61,size*.007,1.34);
    }
    function point(x,y,r,a,col){
      if(a<.004||!box(x,y,2*r))return;
      c.fillStyle=col;c.globalAlpha=min(1,a);c.fillRect(x-r*.5,y-r*.5,r,r);
    }
    function ray(x,y,x2,y2,width,a,color){
      c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=sat(a);
      c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
    }
    function cloud(id,x,y,r,angle,a,scale=.69){
      sprite(atmosphere(id),x,y,r,a,r*scale,angle);
    }
    // The first hot plasma.
    if(p<2.56){
      const burst=on(.43,.84,.84,1.38),rise=sm(.52,.88,p),gas=on(.69,1,1.29,2.28);
      const rot=(p-1)*.66+t*.012;
      const radius=S*(.013+sm(.49,.91,p)**4*.66);
      if(gas>.002){
        for(let i=0;i<8;i++){
          const a=rot*.35+i*2.4;
          const r=(.12+.16*(i%3)+.025*drift)*S;
          const q=S*(.43+.15*sin(i*12+rot)+.12*gas);
          cloud(i%4?'fire':'ashes',X+cos(a)*r,Y+sin(a)*r,q,
            a+1.18-.18*i+.35*rot,gas*(.35+.075*(i%3)),.6);
        }
      }
      glow('ember',X,Y,radius*1.2,gas*.71);
      flare(X,Y,radius,burst,'amber');
      if(p<1.04){
        const flash=exp(-((p-.835)**2)/.0027);
        glow('gold',X,Y,M*1.91,flash);
        glow('white',X,Y,M,flash*.93);
        const ripple=sm(.786,1.035,p);
        c.strokeStyle='#ffe6cd';c.lineWidth=.004*S;c.globalAlpha=.38*flash;
        c.beginPath();c.arc(X,Y,S*(.004+1.33*ripple*ripple),0,TAU);c.stroke();
      }
      const size=rise*(.09+sm(.71,1.2,p)*.98);
      const rush=exp(-((p-.897)**2)/.024);
      if(p>.52&&p<1.99)for(let i=0;i<count;i++){
        const b=stars[i],z=fract(b.z+.38*p+.006*t),sc=1/(.23+1.57*z);
        const r=S*size*(.035+.62*b.r)*sc;
        const angle=b.a+rot*(.6+.16*b.q);
        const x=X+r*cos(angle),y=Y+r*sin(angle);
        const a=rise*(1-sm(1.19,1.99,p))*sm(0,.1,z)*sm(1,.9,z);
        if(!box(x,y,3)||a<.01)continue;
        const k=max(.56,b.s*b.s*sc*1.67);
        const col=b.w>.77?'#fff5d4':b.w>.36?'#ffad62':'#fd663b';
        const streak=.13*rush*b.w+.005*(sc-1);
        if(i%3===0&&streak>.004)ray(x,y,x-(x-X)*streak,y-(y-Y)*streak,k*.51,a*.67,col);
        point(x,y,k,a*.91,col);
        if(b.s>.89)glow(b.w>.6?'gold':'amber',x,y,k*6,a*.65);
      }
    }
    // Intersecting particle streams.
    const plasma=on(1.16,1.8,2.23,3.06);
    if(plasma>.001){
      const twist=p*2.85+t*.119,collapse=sm(2.12,2.92,p);
      const slant=.4+view.pitch+.42*sin(p*2.9)+my*.09,ct=cos(slant),st=sin(slant);
      for(let k=0;k<3;k++){
        const a=twist*.36+TAU*k/3,r=S*(.22-.2*collapse);
        const x=X+r*cos(a),y=Y+r*.6*sin(a);
        cloud(k===1?'ether':'ashes',x,y,S*.36,a+.47,plasma*.41,.56);
        flare(x,y,S*(.17+.05*cos(t*1.6+k)),plasma*.93,k===1?'ice':'gold');
      }
      for(let i=0;i<count;i++){
        const b=stars[i],j=i%3,d=j*2.094+twist*.36;
        const a=b.a+twist*(1.62-b.r*1.23);
        const radius=(.025+pow(b.r,1.8)*.52)*(1-.73*collapse);
        const angle=a+5.5*b.r+.42*b.q;
        const x0=radius*cos(angle)+.22*(1-collapse);
        const y0=radius*sin(angle)+b.u*.029;
        const y1=y0*ct+b.q*.1, z=y0*st+b.v*.32;
        const u=x0*cos(d)-y1*sin(d),v=x0*sin(d)+y1*cos(d);
        const sc=1/(1.04-z),x=X+S*sc*u,y=Y+S*sc*v*.77;
        if(!box(x,y,S*.03))continue;
        const a0=plasma*(.24+.76*b.w)*min(1,sc);
        const r=(.76+2.2*b.s**4)*sc;
        const dx=sin(angle)*cos(d)+cos(angle)*ct*sin(d),dy=sin(angle)*sin(d)-cos(angle)*ct*cos(d);
        const len=S*radius*sc*.16*b.w;
        const color=j===1?'#a2d9ff':j===0?'#ff9961':'#ffe4a9';
        if(i%3===1)ray(x,y,x+dx*len,y+dy*len*.77,max(.5,.45*r),a0*.64,color);
        if(b.s>.82)glow(j===1?'ice':'amber',x,y,r*6,a0*.68);
        point(x,y,r,a0,color);
      }
      flare(X,Y,S*(.19+.04*drift),plasma,'gold');
    }
    // Assemble two protons and two neutrons around a rotating tetrahedron.
    const nucleation=on(2.32,2.85,3.34,3.85);
    if(nucleation>.001){
      const bind=sm(2.44,3.08,p),flight=sm(3.16,3.88,p);
      const a=(p-2.9)*2.45+.53+t*.047+mx*.14+view.yaw,b=(p-3)*.51+.17+my*.18+view.pitch;
      const size=S*(.031+.072*bind)*(1-.88*flight);
      const v=[];
      for(let i=0;i<4;i++){
        const x0=i<2?-1:1,y0=i%2?-1:1,z0=x0*y0;
        const x=cos(a)*x0+sin(a)*z0,z1=cos(a)*z0-sin(a)*x0;
        const y=cos(b)*y0-sin(b)*z1,z=cos(b)*z1+sin(b)*y0;
        const sc=1/(1-z*.124),d=size*sc*(.695+6.25*(1-bind)**2);
        v.push({x:X+x*d,y:Y+y*d,z,r:size*sc,i});
      }
      cloud('ashes',X,Y,.46*S,a*.6,.25*nucleation);
      glow('ice',X,Y,.77*S,nucleation*.18);
      for(let i=0;i<260;i++){
        const q=stars[i],o=v[i%4];
        const phi=q.a+a*(.7+q.r),r=o.r*(1+q.s**2*2.72);
        const x=o.x+cos(phi)*r,y=o.y+sin(phi)*r;
        glow(o.i%2?'amber':'ice',x,y,2+q.w*7,nucleation*.85*(1-q.s*.81));
      }
      v.sort((a,b)=>a.z-b.z);
      for(const o of v){
        const hot=o.i%2;
        glow(hot?'ember':'blue',o.x,o.y,o.r*3.7,nucleation*.9);
        c.globalCompositeOperation='source-over';
        sprite(sphere(hot?'proton':'neutron'),o.x,o.y,o.r*1.15,nucleation,o.r*1.15,a*.7+o.i*1.8);
        c.globalCompositeOperation='lighter';
        const theta=o.i*1.56-1.62+a*.45;
        flare(o.x+cos(theta)*o.r,o.y+sin(theta)*o.r,o.r*.65,nucleation*.51,hot?'amber':'ice');
      }
      flare(X,Y,.53*S,nucleation*exp(-((p-3.06)**2)*112),'gold');
    }
    // Recombination and the first free photons.
    const background=on(3.28,3.92,4.05,4.88);
    if(background>.001){
      const speed=(p-3.2)*.86,stream=on(3.34,3.92,4.04,4.67);
      cloud('afterglow',X,Y,M*(.61+.12*speed),speed*.3-.51,.62*background,.84);
      cloud('ashes',X,Y,M*.53,-speed*.19,.38*background,.42);
      flare(X,Y,S*.7,background*.81,'gold');
      for(let i=0;i<count;i++){
        const q=stars[i],z=fract(q.z+speed+.008*t),sc=1/(.12+1.88*(1-z));
        const x=X+q.u*S*sc*.53,y=Y+q.v*S*sc*.43;
        if(!box(x,y,.1*S))continue;
        const k=background*(.58+.42*q.s)*sm(0,.09,z)*sm(1,.9,z);
        const length=(.017+.31*q.w*q.w)*stream;
        const col=q.s>.78?'#addfff':q.w>.5?'#ffe3aa':'#f58e55';
        const tip=.67+.81*sc*q.w;
        if(q.w>.73)glow(q.s>.78?'ice':'gold',x,y,tip*5,k*.7);
        if(length>.002)ray(x,y,x-(x-X)*length,y-(y-Y)*length,max(.51,tip*.48),k*(.19+q.w*.63),col);
        point(x,y,tip,k*.94,col);
      }
    }
    // The dark ages and collapse of the first gas clouds.
    const hydrogen=on(4.02,4.84,5.89,6.83);
    if(hydrogen>.001){
      const rotation=(p-5)*.33+drift*.043;
      const squeeze=sm(5.05,5.82,p);
      for(let i=0;i<6;i++){
        const a=rotation+i*2.4,r=(.13+.13*(i%3)-.105*squeeze)*S;
        cloud(i%4?'ether':'ashes',X+cos(a)*r,Y+sin(a)*r*.61,
          S*(.59-.17*squeeze+.07*sin(i*31)),a+1.15,
          hydrogen*(.19+.09*squeeze),.43);
      }
      for(let i=0;i<count*.54;i++){
        const q=stars[i],r=(.05+.86*q.r)*(1-.87*squeeze),a=q.a+rotation+.19*drift;
        const x=X+S*r*cos(a),y=Y+S*r*(.44*sin(a)+q.v*.32);
        const k=hydrogen*(.19+.57*q.s**4)*(.78+.22*sin(q.a+t*.8));
        point(x,y,.55+q.w,k,'#7695bd');
        if(i%17===0)glow('blue',x,y,13*q.w+3,k);
      }
      glow('blue',X,Y,.53*S,hydrogen*(.29+.5*squeeze));
    }
    const dawn=on(5.26,5.855,6.3,6.88);
    if(dawn>.001){
      const ignition=sm(5.51,5.97,p);
      const shock=exp(-((p-5.844)**2)*101);
      const retreat=sm(5.99,6.87,p);
      const r=S*(.003+.096*ignition)*(1.05+.016*sin(t*1.91))*(1-.986*retreat);
      for(let i=0;i<7;i++){
        const a=i*2.39+.13*t+(p-6);
        const radius=(1.16+i%3*.63)*r;
        cloud('ether',X+radius*cos(a),Y+radius*sin(a),r*3.42,a+.93,
          dawn*.14,.51+.12*sin(i+t*.29));
      }
      glow('blue',X,Y,r*10,dawn*.68);
      glow('ice',X,Y,r*5,dawn*.54);
      flare(X,Y,r*7.34,dawn*.66,'ice');
      glow('white',X,Y,S*1.42,shock*.63);
      for(let i=0;i<19;i++){
        const q=stars[i],a=q.a+t*.034;
        const l=r*(1.8+q.w*5.9);
        glow('ice',X,Y,l,dawn*(.042+.032*q.s),r*(.06+.32*q.r),a);
      }
      c.globalCompositeOperation='source-over';
      sprite(sphere('star'),X,Y,r*1.15,dawn,r*1.15,t*.042);
      c.globalCompositeOperation='lighter';
      for(let i=0;i<90;i++){
        const q=stars[i],sc=1/(.85+q.w+retreat*1.53);
        const x=X+q.u*S*sc*1.08,y=Y+q.v*S*sc*.89;
        const a=on(5.72+q.z*.41,6.04+q.z*.34,6.68,6.88);
        if(a>0)glow('ice',x,y,S*(.005+.028*q.s**5),a*.88);
      }
    }

    // Fly through the emergent web. A change of focal distance turns stellar
    // nurseries into points along each strand, then separates the galaxies.
    const web=on(5.98,6.84,7.12,7.86);
    if(web>.001){
      const u=(p-7),rot=.73*u+view.yaw+mx*.094+sin(.095*t)*.04;
      const pitch=.39*u+view.pitch+my*.064;
      const distance=2.51-1.23*(u*u);
      const zoom=1+1.26*u*u;
      for(const b of nodes){
        const x=b.x*cos(rot)+b.z*sin(rot),z0=b.z*cos(rot)-b.x*sin(rot);
        const z=z0*cos(pitch)+b.y*sin(pitch),y=b.y*cos(pitch)-z0*sin(pitch);
        const d=distance+z,sc=1.74/max(.15,d);
        b.s=S*sc*zoom*(tall?1.08:1);
        b.px=X+x*b.s; b.py=Y+y*b.s;
        b.a=web*sm(.22,.88,d)*min(1,sc);
      }
      for(const [a,b,k] of edges){
        if(a.a<.04||b.a<.04)continue;
        if(!box(a.px,a.py,.2*S)&&!box(b.px,b.py,.2*S))continue;
        const x=b.px-a.px,y=b.py-a.py,length=sqrt(x*x+y*y);
        if(length<2)continue;
        const alpha=min(a.a,b.a)*(.18+.39*a.m);
        sprite(ribbon(k),a.px+x*.5,a.py+y*.5,length*.53,alpha,
               min(.12*S,length*(.16+.24*b.m)),atan2(y,x));
      }
      for(const b of nodes){
        const x=b.px,y=b.py,r=b.s*(.032+.123*b.m**4);
        if(!box(x,y,r))continue;
        if(b.m>.59)glow('blue',x,y,r*1.8,b.a*.48);
        glow(b.m>.58?'gold':'pearl',x,y,r*.76,b.a*.92);
        if(b.m>.37)glow('white',x,y,r*.21,b.a);
        point(x,y,1+b.m,b.a,'#fff6e1');
      }
    }
    const approach=on(7.27,7.69,7.83,8.25);
    if(approach>.001){
      for(let i=0;i<640;i++){
        const b=stars[i],z=fract(b.z+(p-7.3)*.53+t*.001);
        const sc=1/(1.14-z),spin=.17*(p-7.2);
        const x=X+(b.u*cos(spin)-b.v*sin(spin))*S*.58*sc;
        const y=Y+(b.u*sin(spin)+b.v*cos(spin))*S*.48*sc;
        if(!box(x,y,S*.15))continue;
        const a=approach*sm(0,.15,z)*sm(1,.87,z)*sm(.06,.25,Math.hypot(x-X,y-Y)/S);
        if(i<57){
          const r=S*.037*(.23+b.s)*sc;
          sprite(galaxy(i%3),x,y,r,a,r*(.25+.66*b.w),b.a+spin);
        }else point(x,y,max(.5,b.w*sc),a*.61,'#d4e6ff');
      }
    }
    c.restore();
  };
})();
