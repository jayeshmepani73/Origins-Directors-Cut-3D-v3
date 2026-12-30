/* ORIGINS | Near-field sound design. All voices share the film's transport,
   compressor and mute. This layer is an interpretation, not recorded space audio.
   Clock units are 12 seconds. Short one-shots are scheduled on the audio clock. */
window.buildAmbience = function buildAmbience(c, effects) {
  'use strict';
  const {min, max, abs, sin, sqrt, exp} = Math;
  const clamp = x => max(0,min(1,x));
  const smooth = x => (x=clamp(x), x*x*(3-2*x));
  const link = (node,out) => {node.connect(out); return node;};
  function gain(value,out=effects) {
    const n = link(c.createGain(),out);
    n.gain.value=value;
    return n;
  }
  function band(freq,q,out) {
    const n=link(c.createBiquadFilter(),out);
    n.type='bandpass';
    n.frequency.value=freq;
    n.Q.value=q;
    return n;
  }
  let seed=0x75416f;
  function rand() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }

  // A single decorrelated, approximately pink pressure field. Different playback
  // rates and independently moving filters keep the two depth planes distinct.
  const rate=18000, length=rate*4, texture=c.createBuffer(2,length,rate);
  for(let k=0;k<2;k++) {
    const data=texture.getChannelData(k);
    let a=0,b=0,d=0,e=0,dc=0;
    for(let j=0;j<length;j++) {
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const w=seed/2147483648-1;
      a+=.007*(w-a);
      b+=.031*(w-b);
      d+=.121*(w-d);
      e+=.47*(w-e);
      const v=.064*(w + 1.8*e + 3.8*d + 8*b + 16*a);
      dc+=.008*(v-dc);
      data[j]=(v-dc)*min(1,j/380,(length-1-j)/380);
    }
  }
  function plane(speed,frequency,q,offset) {
    const level=gain(0), filter=band(frequency,q,level);
    const source=link(c.createBufferSource(),filter);
    source.buffer=texture;
    source.playbackRate.value=speed;
    source.loop=true;
    source.start(c.currentTime,offset);
    return (t,hz,energy) => {
      filter.frequency.setTargetAtTime(hz,t,.098);
      level.gain.setTargetAtTime(energy,t,.109);
    };
  }
  const body=plane(.683,96,.93,0), air=plane(1.126,1560,.79,1.03);

  // The wheel has inertia. A quiet bowed fifth brightens with angular speed.
  // Its low partials extend into the midrange on small phone speakers.
  const bow=gain(0);
  const string=link(c.createOscillator(),bow);
  string.frequency.value=110;
  string.setPeriodicWave(c.createPeriodicWave(
    new Float32Array(7),new Float32Array([0,.92,.3,.25,.14,.053,.038])
  ));
  string.start();
  const pitches=[110,110,110,146.83,130.81,110,98,146.83,110,110,146.83,
    87.31,110,146.83,110,98,130.81,146.83,110,146.83,110,146.83,146.83,73.42,110,146.83,110,146.83,146.83];

  // Two early reflections, no feedback. A hand-sized sound in the foreground
  // leaves a much smaller impression in the opposite ear.
  const near=gain(1);
  for(const [delay,pan,volume] of [[.089,-.54,.16],[.226,.47,.093]]){
    const side=link(c.createStereoPanner(),gain(volume));
    side.pan.value=pan;
    const echo=link(c.createDelay(.3),side);
    echo.delayTime.value=delay;
    near.connect(echo);
  }
  const active=new Set();
  function strike(noise,offset,duration,attack,f0,f1,vol,left,right,q=1.25) {
    if(active.size>=22)return;
    const t=c.currentTime+offset,end=t+duration;
    const pan=link(c.createStereoPanner(),near),env=gain(0,pan);
    pan.pan.setValueAtTime(left,t);
    pan.pan.linearRampToValueAtTime(right,end);
    env.gain.setValueAtTime(0,t);
    env.gain.linearRampToValueAtTime(vol,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,end);
    const filter=noise ? band(f0,q,env) : env;
    const source=link(noise ? c.createBufferSource() : c.createOscillator(),filter);
    const freq=noise ? filter.frequency : source.frequency;
    freq.setValueAtTime(f0,t);
    freq.exponentialRampToValueAtTime(f1,end);
    active.add(source);
    source.onended=()=>active.delete(source);
    if(noise) {
      source.buffer=texture;
      source.start(t,rand()*(texture.duration-duration));
    } else source.start(t);
    source.stop(end+.012);
  }
  const rush=(...args)=>strike(true,...args), note=(...args)=>strike(false,...args);
  function shatter(energy) {
    // A broad impact peels apart into progressively smaller fragments.
    for(let j=0;j<8;j++){
      const r=j/8,f=280+1320*r*r+rand()*90,pan=rand()*1.7-.85;
      const delay=.045+r*r*.94+rand()*.046;
      rush(delay,.68-.46*r,.006,f,f*.46,energy*(1-.46*r),pan*.36,pan,.74);
      if(j<4)note(delay,.48,.009,f*.55,f*.31,.086*energy,pan*.36,pan);
    }
  }
  function droplets(count,power) {
    const base=240+235*rand(),pan=rand()*1.47-.735;
    for(let j=0;j<count;j++) {
      const f=base*(1+.25*j+rand()*.45);
      note(j*.053+rand()*.03,.13+rand()*.12,.01,f,1.95*f,
        power*(.55+.45*rand()),pan,pan*.6);
    }
  }
  // Crossings play forward once. Silences and sustained textures survive a
  // slow reverse scroll without replaying dozens of hits.
  const marks=[
    [.59,()=>rush(0,2.31,.64,58,1140,.39,-.73,.54,.76)],
    [1,()=>{rush(0,2.78,.08,315,46,.57,.49,-.72,.81);note(.01,1.96,.045,84,41,.095,0,0);}],
    [3.89,()=>rush(0,1.55,.31,340,4270,.18,-.72,.81,1.72)],
    [5.98,()=>{rush(0,1.54,.045,4700,477,.19,.31,-.61,.93);note(0,1.17,.042,144,73,.075,.14,.05);}],
    [8.34,()=>rush(0,2.16,.85,1490,80,.26,.8,-.75,.94)],
    [9.76,()=>rush(0,2.53,1.73,92,2680,.29,-.58,.57,1.5)],
    [10,()=>{rush(0,2.1,.037,880,75,.49,.47,-.78,.67);shatter(.14);}],
    [12.73,()=>rush(0,1.7,.37,344,64,.3,-.7,.68,.72)],
    [14.04,()=>shatter(.084)],
    [15.39,()=>rush(0,1.24,.77,1240,95,.42,-.91,.7,.86)],
    [15.5,()=>{rush(0,1.75,.027,296,52,.62,.52,-.31,.69);shatter(.2);}],
    [16.27,()=>rush(0,3.24,1.25,175,1660,.22,-.35,.41,.74)],
    // A smaller wash recedes across the shore as the cloud rush decays.
    [16.48,()=>rush(0,3.68,.84,1830,226,.16,.35,-.58,.86)],
    [17.43,()=>{rush(0,1.78,.085,2310,129,.44,.28,-.23,.65);droplets(7,.035);}],
    [18.29,()=>{note(0,.34,.018,219,419,.048,-.12,-.69);note(.072,.37,.018,327,612,.033,.14,.73);}],
    [20.52,()=>rush(0,2.37,.72,296,2310,.19,-.86,.76,.76)],
    [21.83,()=>note(0,1.42,.085,83,39,.081,.51,.31)],
    [22.09,()=>note(0,1.37,.067,78,38,.069,.26,.11)],
    [22.82,()=>rush(0,2.18,1.92,295,2470,.35,.78,-.44,1.14)],
    [23,()=>{rush(0,2.93,.03,693,45,.56,-.2,.51,.68);shatter(.21);note(0,2.23,.032,108,36,.17,0,0)}],
    [23.86,()=>droplets(6,.024)],
    [24.92,()=>rush(0,.56,.08,280,83,.2,-.32,.01,.9)],
    [25.05,()=>rush(0,.53,.07,292,89,.15,.25,.1,.88)],
    [26.5,()=>rush(0,2.35,.81,2450,91,.135,.72,-.55,.96)],
    [28.04,()=>rush(0,2.75,.84,76,531,.126,-.34,.52,.79)]
  ];
  let previous, nextGrain=0, nextFly=0, force=0,lastTime=0;
  const played=new Map();
  let lastFeature=-1;
  return function tick(p,speed=0,orbit=0,feature=0) {
    const shot=cut.at(feature),row=cut.rows[shot],id=row.extra?row.id:-1;
    const age=(feature-cut.start[shot])*12,deltaFilm=(feature-lastFeature)*12;
    lastFeature=feature;
    if(deltaFilm>0&&deltaFilm<.65&&id>=0){
      const cross=at=>age>=at&&age-deltaFilm<at;
      if((id===0||id===27||id===20)&&cross(1.2))rush(0,3.5,1.4,440,1700,.12,-.38,.36,.8);
      if((id===6||id===7)&&cross(13.5*(id===6?.63:.32))){
        rush(0,1.64,.06,480,75,.28,.53,-.16,1);
        note(.02,2.5,.03,id===6?146.83:220,110,.049,.31,-.26)
      }
      if((id===10||id===15||id===24)&&cross(13.5*(id===15?.41:id===24?.69:.59)))droplets(4,.022);
      // Perspective cues use the same clock as the camera, in both dubs.
      if(id===2&&cross(6.8))rush(0,2.08,.75,1150,260,.115,.65,-.52);
      if(id===3&&cross(5.1))rush(0,2.61,.38,470,1720,.13,-.18,.78);
      if(id===5&&cross(8.1))rush(0,3.14,1.48,750,71,.24,.48,-.42,.71);
      if(id===8&&cross(3.3))rush(0,3.35,.32,102,1780,.21,-.65,.51,.68);
      if(id===14&&cross(7.29))rush(0,1.1,.08,2250,436,.12,.38,-.61);
      if(id===16&&cross(3.1))droplets(3,.018);
      if(id===17&&cross(7.8))rush(0,3.1,1.43,600,89,.15,.47,-.38,.66);
      if(id===19&&cross(8.1))rush(0,3.62,1.81,215,1320,.18,-.45,.64);
      if(id===20&&cross(9.14))rush(0,3.78,1.54,1780,253,.14,.49,-.48,.89);
      if(id===21&&cross(7.8))rush(0,2.4,1.12,184,496,.145,-.64,.49,.74);
      if(id===22&&cross(5.34))rush(0,1.87,.46,660,157,.14,.58,-.35,.64);
      if(id===11&&cross(7.02))shatter(.04);
      if((id===21||id===22||id===23)&&[1,2.1,3.2,4.3,5.4,6.5,7.6,8.7,9.8,10.9,12].some(cross)){
        note(0,.23,.034,83,47,.042,.1,.02);note(.19,.18,.026,71,42,.025,.01,-.12)
      }
    }
    const t=c.currentTime, elapsed=min(.18,max(0,t-lastTime));
    const delta=p-(previous??p), travel=abs(speed);
    const seek=abs(delta)>.16 || travel>37;
    const windowAt=(a,b,d,e)=>smooth((p-a)/(b-a))*smooth((e-p)/(e-d));
    const wave=(a,b)=>.5+.5*sin(a*t+b+sin(.23*t));
    const hot=windowAt(.33,.94,1.31,1.9)+windowAt(5.78,6,6.17,6.63)
             +windowAt(8.53,8.92,9.69,9.96)+windowAt(12.48,12.94,13.29,13.77)
             +windowAt(14.43,14.98,15.46,15.94);
    const debris=windowAt(9.99,10.05,10.32,10.77)+windowAt(13.48,13.9,14.32,14.65)
             +windowAt(15.48,15.58,15.78,16.24);
    const rain=windowAt(16.46,16.97,17.29,17.54)+.3*windowAt(23.49,23.83,24.14,24.52);
    const blue=windowAt(17.34,17.58,20.27,20.66);
    const wind=windowAt(20.38,20.82,22.15,22.58)+windowAt(24.51,24.94,25.31,25.71);
    const shimmer=windowAt(1.65,2.22,3.96,4.59)+windowAt(6.35,6.9,8.13,8.45)
               +windowAt(10.7,11.23,11.9,12.6);
    const sky=windowAt(-.45,-.01,.3,.65)+windowAt(25.42,25.89,26.23,26.59);
    const veil=(1-windowAt(4.43,4.87,5.47,5.97))*(1-windowAt(27.22,27.55,27.96,28.21))
              *smooth((28.79-p)/.36)*(1-.89*windowAt(9.9,9.96,10,10.04));
    force+=(clamp(orbit)-force)*(1-exp(-elapsed*11));
    bow.gain.setTargetAtTime(.050*sqrt(force)*veil,t,.074);
    string.frequency.setTargetAtTime(pitches[min(28,max(0,Math.floor(p)))]*(1+.012*force),t,.16);
    const surge=seek ? 0 : clamp((travel-1.05)/6);
    body(t,70+92*wave(.42,3)+153*blue+75*rain+195*force,
      veil*(.034+.178*hot+.19*debris+.122*blue+.095*wind+.083*rain+.124*surge+.12*force)
      *(.77+.37*wave(1.02,1)));
    air(t,854+1600*wave(.34,.4)+1460*rain+795*force,
      veil*(.012+.03*hot+.05*debris+.099*rain+.043*wind+.02*sky+.046*surge+.045*force)
      *(.48+.54*wave(.95,3)));
    if(seek) {
      // Fade any transients that belong to the shot being left behind.
      near.gain.cancelScheduledValues(t);
      near.gain.setTargetAtTime(0,t,.013);
      for (const src of active) src.stop(t+.075);
      near.gain.setTargetAtTime(1,t+.082,.025);
      nextGrain=t+.22;
    } else {
      if(delta>0 && delta<.12){
        for(const [mark,play] of marks) {
          if(previous<mark && p>=mark && t-(played.get(mark)??-5)>2.6) {
            play();
            played.set(mark,t);
          }
        }
      }
      if(t>=nextFly && (force>.21 || surge>.42) && veil>.73) {
        const side=speed<0 ? -1 : 1;
        rush(0,.87,.116,740+force*1120,95,.127*max(force,surge),-.72*side,.82*side);
        nextFly=t+.89+rand()*.91;
      }
      if(t>=nextGrain) {
        const r=rand(),pan=rand()*1.6-.8;
        const move=max(force,surge), intensity=.54+.46*move;
        let wait=1.07;
        if(blue>.55 || rain>.64) {
          droplets(2+Math.floor(3*r),.021*intensity);
          wait=.73+rand()*2.35;
        } else if(debris>.39 || hot>.53) {
          const f=472+r*r*2700;
          rush(0,.19+.53*r,.012,f,.33*f,.097*intensity,pan,pan*.57,.98);
          wait=.21+rand()*.62;
        } else if(shimmer>.35 || force>.38 && veil>.84) {
          const h=[587.33,880,1174.66,1318.51,1760][Math.floor(5*r)];
          note(0,1.73,.056,h*1.003,h,.014*intensity,pan,-pan*.22);
          note(.036,.99,.031,h*2.01,h*2,.003*intensity,pan,pan*.64);
          wait=.83+rand()*1.43;
        } else if(p>25.63 && p<26.27) {
          // The first call belongs to the present-day observer.
          note(0,.26,.045,1730,2420,.009,pan,pan);
          note(.145,.33,.048,2310,1630,.006,pan,pan);
          wait=5+rand()*3;
        }
        nextGrain=t+wait*(1-.38*move);
      }
    }
    previous=p; lastTime=t;
  };
};
