/* High uses pre-rendered 48 kHz binaural stereo. Normal retains the original MP3s. */
window.cinemaAudio=(()=>{
 'use strict';
 const $=id=>document.getElementById(id), local=location.protocol==='file:';
 let ctx,high=false,epoch=0,files=null;
 let state=null,active=0,failed='',settle=0,signature='';
 const cache=new Map();
 const normal=$('normalQuality'),hq=$('highQuality'),msg=$('qualityStatus');
 const key=(part,i)=>part+String(i).padStart(2,'0');
 function ui(){
   normal.setAttribute('aria-pressed',!high);hq.setAttribute('aria-pressed',high);
   $('pickAudio').hidden=!local||!!files;
   const text=failed||(!high?'High adds up to 209 MB with one dub':!ctx?'48 kHz / 24-bit FLAC · Loads on playback':
   !state||!state.current.length?'48 kHz / 24-bit FLAC · Waiting for playback':state.current.every(k=>cache.get(k)?.audio)?
   '48 kHz / 24-bit FLAC · '+(ctx.sampleRate/1000)+' kHz browser mix':
   'Loading 48 kHz / 24-bit FLAC…');
   if(msg.textContent!==text)msg.textContent=text;
 }
 function clear(){
   epoch++; for(const r of cache.values())r.controller.abort();
   cache.clear();signature='';state=null;
 }
 function select(on,reason=''){
   clear();high=on;failed=reason;
   ui();
 }
 function fallback(){
   select(false,'FLAC unavailable · Playing original MP3');
 }
 normal.onclick=()=>select(false);
 hq.onclick=()=>{
   if(local&&!files){$('audioFolder').click();return}
   if(!high)select(true);
 };
 $('pickAudio').onclick=()=>$('audioFolder').click();
 $('audioFolder').onchange=e=>{
   const m=new Map(Array.from(e.target.files).filter(f=>/^(en|hi|score)\d\d\.flac$/.test(f.name)).map(f=>[f.name.slice(0,-5),f]));
   if(m.size!==87){files=null;e.target.value='';select(false,'Choose the extracted dist/hq folder');return}
   files=m;select(true);
 };
 // The companion host serves identical English, Hindi and score FLACs for original scenes 8 to 28. Keep decoded buffers,
 // fades, prefetch, timeouts, voice tracks and the local MP3 fallback here.
 const scoreOrigin='https://origins-3d-audio.scalyblade128.chatgpt.site';
 const transfers=new Map();
 let host,connected,seq=0;
 addEventListener('message',event=>{
   if(!host||event.origin!==scoreOrigin||event.source!==host.contentWindow)return;
   const {id,key,bytes}=event.data||{};
   const q=transfers.get(id);
   if(!q||q.key!==key)return;
   if(bytes instanceof ArrayBuffer)q.done(bytes);
   else q.fail(Error('Audio unavailable'));
 });
 function sharedScore(key,signal){
   if(!host){
     host=document.createElement('iframe');host.hidden=true;host.title='Origins audio';host.tabIndex=-1;
     connected=new Promise(resolve=>host.onload=resolve);
     host.src=scoreOrigin+'/score-source.html';document.body.append(host)
   }
   return new Promise((resolve,reject)=>{
     const id=++seq;
     function finish(fn,value){transfers.delete(id);signal.removeEventListener('abort',abort);fn(value)}
     function abort(){
       host.contentWindow.postMessage({key,id,cancel:true},scoreOrigin);
       finish(reject,Error('Cancelled'))
     }
     transfers.set(id,{key,done:x=>finish(resolve,x),fail:e=>finish(reject,e)});
     signal.addEventListener('abort',abort,{once:true});
     connected.then(()=>{if(!signal.aborted)host.contentWindow.postMessage({key,id},scoreOrigin)})
   })
 }
 async function load(k){
   active++;
   const rec={controller:new AbortController()},id=epoch;
   cache.set(k,rec);
   const timeout=setTimeout(()=>rec.controller.abort(),25000);
   try{
     let data;
     if(local)data=await files.get(k).arrayBuffer();
     else if(cut.rows[+k.slice(-2)].extra){
       const res=await fetch(cut.path(k.slice(0,-2),+k.slice(-2),'flac'),{signal:rec.controller.signal});
       if(!res.ok)throw Error('Missing cue');
       data=await res.arrayBuffer();
     }
     else if(cut.rows[+k.slice(-2)].id>=8)data=await sharedScore(key(k.slice(0,-2),cut.rows[+k.slice(-2)].id),rec.controller.signal);
     else{
       const res=await fetch(cut.path(k.slice(0,-2),+k.slice(-2),'flac'),{signal:rec.controller.signal});
       if(!res.ok)throw Error('Missing audio');
       data=await res.arrayBuffer();
     }
     if(cache.get(k)!==rec)return;
     // Inspect STREAMINFO before decoding resamples the source to the context rate.
     const header=new DataView(data);
     if(header.getUint32(0)!==0x664c6143 || (header.getUint8(4)&127)!==0 ||
        (header.getUint32(18)>>>4)!==((48000<<8)|(1<<5)|23))
        throw Error('Expected a 48 kHz, 24-bit stereo FLAC');
     const a=await ctx.decodeAudioData(data);
     if(cache.get(k)!==rec)return;
     const index=Number(k.slice(-2));
     const expected=k.startsWith('score')?14.5:(k.startsWith('hi')?window.hindiBank:window.voiceBank)[index][1];
     if(a.numberOfChannels!==2||Math.abs(a.duration-expected)>.003)throw Error('Unexpected FLAC format');
     rec.audio=a;
   }catch(err){if(id===epoch&&cache.get(k)===rec)fallback()}
   finally{clearTimeout(timeout);active--;ui()}
 }
 function tick(p,scene,mode,mix){
   if(!high||!ctx)return;
   const bank=window.dub==='hi'?window.hindiBank:window.voiceBank;
   if(!bank)return;
   const i=cut.bar(p);
   let j=scene;
   if(mode==='film'){j=bank.findIndex(row=>row[0]+row[1]>p*12);if(j<0)j=56}
   const current=[],next=[];
   for(const [enabled,part,n] of [[mix.voice,window.dub,j],[mix.music,'score',i]]){
     if(enabled){current.push(key(part,n));if(n<56&&mode==='film')next.push(key(part,n+1))}
   }
   const keys=current.concat(next),sig=keys.join('/');
   if(signature!==sig){
     signature=sig;state={current};
     for(const [k,r] of cache)if(!keys.includes(k)){r.controller.abort();cache.delete(k)}
     settle=performance.now()+(mode==='film'?0:300);ui()
   }
   if(mode==='seek'||performance.now()<settle)return;
   for(const k of keys)if(active<2&&!cache.has(k))load(k);
 }
 async function prime(p,scene,mode,mix){
   if(!high||mode!=='film'||p>.02)return;
   const until=performance.now()+15000,version=epoch;
   while(version===epoch&&high&&performance.now()<until&&ctx.state==='running'){
     tick(p,scene,mode,mix);
     if(state?.current.every(k=>cache.get(k)?.audio))return;
     await new Promise(resolve=>setTimeout(resolve,45));
   }
   if(version===epoch&&performance.now()>=until)fallback();
 }
 return {tick,prime,init(c){ctx=c;ui()},
   get(part,i){return high?cache.get(key(part,i))?.audio??null:null},
   get high(){return high}};
})();
