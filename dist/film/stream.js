/* The subtitle and timing arrays always exist, even if the network fails. */
(()=>{
 const full=new Map();
 function bank(part,i){
   const tag={en:'voice',hi:'hindi',score:'score'}[part];
   if(!full.has(part))full.set(part,new Promise((resolve,reject)=>{
     const el=document.createElement('script');
     const prop=(part==='score'?'origins':tag)+'Bank',metadata=window[prop];
     el.onload=()=>{const fullRows=window[prop];window[prop]=metadata;resolve(fullRows)};
     el.onerror=()=>{full.delete(part);reject(Error('Audio bank failed'))};
     el.src='film/'+tag+'-bank.js';document.head.append(el);
   }));
   return full.get(part).then(rows=>Uint8Array.from(atob(part==='score'?rows[i]:rows[i][3]),x=>x.charCodeAt(0)).buffer);
 }
 window.cueData=async(part,i)=>{
   if(location.protocol==='file:'||full.has(part))return bank(part,i);
   const ctl=new AbortController(),deadline=setTimeout(()=>ctl.abort(),6500);
   try{
     const r=await fetch('sound/'+part+String(i).padStart(2,'0')+'.mp3',{signal:ctl.signal});
     if(!r.ok)throw Error('Missing cue');
     const data=await r.arrayBuffer();
     if(data.byteLength<1024||new Uint8Array(data)[0]!==255)throw Error('Invalid cue');
     return data;
   }catch{
     window.dispatchEvent(new CustomEvent('bankretry',{detail:part}));
     return bank(part,i);
   }finally{clearTimeout(deadline)}
 };
})();
