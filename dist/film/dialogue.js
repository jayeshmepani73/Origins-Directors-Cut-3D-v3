/* Spoken lines are discrete performances on the same AudioContext as the
   instruments. Never stretch a voice to follow the user's scroll velocity. */
window.createDialogue = function(c,output){
 let bank=window.voiceBank;
 const clips=new Map();
 let active=null,prev=-1,played=-1,settled=0,hadSound=false,mode='',chapter=-1;
 function fetchLine(i){
   if(!bank?.[i]||clips.has(i))return clips.get(i)?.ready;
   for(const n of clips.keys())if(Math.abs(n-i)>2)clips.delete(n);
   const item={};
   clips.set(i,item);
   const audio=window.cueData?window.cueData(window.dub,i).then(bytes=>c.decodeAudioData(bytes)):
     c.decodeAudioData(Uint8Array.from(atob(bank[i][3]),b=>b.charCodeAt(0)).buffer);
   item.ready=audio.then(buffer=>{item.buffer=buffer}).catch(()=>{
     if(clips.get(i)!==item)return;
     clips.delete(i);item.error=true;
     window.dispatchEvent(new Event('voiceerror'));
   });
   return item.ready;
 }
 function fade(){
   if(!active)return;
   const t=c.currentTime;
   active.level.gain.setTargetAtTime(0,t,.014);
   active.src.stop(t+.09);
   active=null;
 }
 let previousClock=0;
 function speak(i,delay=.115,offset=0){
   const quality=window.cinemaAudio,lossless=quality?.get(window.dub,i);
   const buffer=lossless||clips.get(i)?.buffer;
   if(!buffer)return;
   fade();
   const src=c.createBufferSource(),level=c.createGain(),t=c.currentTime;
   src.buffer=buffer;src.connect(level);
   level.connect(output);
   const start=t+delay-offset;
   if(offset){
     level.gain.value=0;
     level.gain.setTargetAtTime(1,t+delay,.01);
   }
   src.start(t+delay,(lossless||cut.rows[i].extra?0:1105/24000)+offset);
   played=i;
   active={src,level,start,i,lossless,end:start+bank[i][1]};
 }
 function position(){
   if(!active)return null;
   return bank[active.i][0]+c.currentTime-active.start;
 }
 function tick(time,scene,transport,sound){
   const requested=window.dub==='hi'?window.hindiBank:window.voiceBank;
   if(requested!==bank){
     fade();clips.clear();played=-1;bank=requested;
   }
   const t=c.currentTime,delta=time-prev,dt=t-previousClock;
   previousClock=t;
   const scrub=transport==='seek',running=transport==='film';
   const relocated=Math.abs(delta-(running?dt:0))>.72||delta<-.08;
   if(!sound||scrub||relocated||(!running&&scene!==chapter)){
     fade();played=-1;settled=t;
   }
   if(!hadSound||mode!==transport||Math.abs(delta)>.035&&!running)settled=t;
   hadSound=sound;mode=transport;prev=time;chapter=scene;
   if(!sound||!bank||scrub||time>=724.15){fade();return false}
   if(active&&t>=active.end)active=null;
   if(active&&window.cinemaAudio){
     const a=active,age=t-a.start;
     if(a.lossless!==window.cinemaAudio.get(window.dub,a.i)){
       if(age<bank[a.i][1]-.08)speak(a.i,Math.max(0,-age),Math.max(0,age));
     }
   }
   if(running){
     // The camera can cut either side of the narrator's entrance.
     let i=bank.length-1;
     while(i>=0&&bank[i][0]>time+.18)i--;
     fetchLine(i);fetchLine(i+1);
     if(!active&&i>=0&&played!==i){
       const [at,length,,,,second]=bank[i],late=time-at;
       const room=(bank[i+1]?.[0]??724.2)-time;
       if(room>length+.12)speak(i,Math.max(.04,-late));
       else if(late>=second-.8&&late<second+.5)speak(i,Math.max(.08,second-late),second);
       else if(late<length-1.2)speak(i,.08,late+.08);
     }
   }else{
     fetchLine(scene);fetchLine(scene+1);
     if(!active&&played!==scene&&t-settled>.36&&time<721)speak(scene);
   }
   if(!active)return false;
   const age=t-active.start,i=active.i;
   // Deliberately release the score during the two impact beats.
   return !((i===cut.nova||i===cut.impact)&&age>bank[i][4]+.06&&age<bank[i][5]-.21);
 }
 return {tick,fade,position,prepare(time,scene,mode){
   const requested=window.dub==='hi'?window.hindiBank:window.voiceBank;
   if(requested!==bank){fade();clips.clear();played=-1;bank=requested}
   return fetchLine(mode==='film'?bank.findIndex(row=>row[0]+row[1]>time):scene);
 }};
};
