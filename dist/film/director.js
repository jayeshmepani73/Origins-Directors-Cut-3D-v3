(()=>{
'use strict';
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q));
$('finalStars').innerHTML=titleArt.chart(13,3);
const stage=cinematography($('movie')),duration=724.2/12,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
// Keep the original timebase for all body cues and legacy shared links.
const first=-openingTimes.end/12,span=duration-first,elapsedAt=q=>(q-first)*12;
const opening=$('northStar'),north=northStar(opening,stage);
let northRevision=-1;
const fmt=n=>String(n).padStart(2,'0'),time=p=>{const sec=Math.floor(elapsedAt(p)+1e-7);return fmt(Math.floor(sec/60))+':'+fmt(sec%60)};
const media=matchMedia('(prefers-reduced-motion: reduce)');
const smooth=(a,b,t)=>{const f=clamp((t-a)/(b-a));return f*f*(3-2*f)};
const at=cut.at,maxScroll=()=>document.documentElement.scrollHeight-innerHeight;
const menu=$('menu'),detail=$('detail'),scrub=$('scrub');
let paused=false;
let reduced=media.matches,play=false,enabled=false,captions=true,held=false;
let p=first+clamp(scrollY/maxScroll())*span,target=p,jump=null,scene=-1,t=0,last=0,drawTime=-1,changed=0,pending=-1,slow=0;
let mx=0,my=0,tx=0,ty=0,touched=0,dragging=false,dirty=true,ended=false,position=-1;
// Native vertical scrolling and an inertial orbit share a single playhead.
const view={mass:1,yaw:0,pitch:0,zoom:1,focus:0};
let az=0,el=0,lens=1,inspect=false,finger=null,spin=0,grab=false,restorePlay=false;
const surface=$('movie');
function massChange(){view.mass=Number($('mass').value)/100;$('massText').textContent=$('mass').value+'%';dirty=true}
$('mass').oninput=massChange;
function reset(){$('mass').value=$('mass').max==='100'?0:100;massChange();az=el=spin=0;lens=1;dirty=true}
function orbitMode(on,resume=true){
 if(on===inspect||on&&p<0&&p!==first)return;
 if(on){restorePlay=play;scrollMode();if(at(p)===cut.lens)p=cut.mid(cut.lens);target=p;sync()}
 else {reset();finger=null}
 inspect=on;dirty=true;
 document.body.classList.toggle('inspecting',on);
 $('orbitUI').hidden=!on;
 $('orbitTitle').textContent=at(p)?scenes[at(p)][1]:'The black hole';
 const r=cut.rows[at(p)],isLens=at(p)===cut.lens;
 const expandable=r.extra&&![0,4,8,12,25,27].includes(r.id);
 $('massControl').hidden=!on||!(expandable||isLens);
 $('amountLabel').textContent=isLens?'Lens mass':'Separate';
 $('mass').setAttribute('aria-label',isLens?'Relative lens mass':'Separate model components');
 $('mass').max=isLens?160:100;
 $('mass').value=isLens?100:0;massChange();
 $('guidance').textContent=at(p)===cut.lens?'Drag to shift the alignment':(stage.hardware||r.extra&&cut.is3D(at(p)))?'Drag to orbit':'Drag to explore';
 if(on)$('exitView').focus({preventScroll:true});
 else if(resume){$('inspect').focus({preventScroll:true});if(restorePlay)playback(true)}
}
$('inspect').onclick=()=>orbitMode(true);
$('exitView').onclick=()=>orbitMode(false);
$('more').onclick=()=>{lens=clamp(lens*1.25,.63,2.6);dirty=true};
$('less').onclick=()=>{lens=clamp(lens/1.25,.63,2.6);dirty=true};
$('recenter').onclick=reset;
surface.onpointerdown=e=>{
 if(e.button!==0||finger)return;
 finger={x:e.clientX,y:e.clientY,id:e.pointerId};spin=0;grab=false;
 surface.setPointerCapture(e.pointerId)
};
surface.onpointermove=e=>{
 if(!finger||finger.id!==e.pointerId)return;
 const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
 if(!grab&&Math.abs(dx)+Math.abs(dy)<4)return;
 if(!inspect&&e.pointerType==='touch'&&!grab&&Math.abs(dy)>Math.abs(dx))return;
 if(!grab){scrollMode();document.body.classList.add('grabbing')}
 grab=true;finger.x=e.clientX;finger.y=e.clientY;
 const unit=4.45/Math.min(innerWidth,innerHeight);
 spin=clamp(-dx*unit,-.09,.09);az-=dx*unit;
 el=clamp(el+dy*unit,-1.22,1.22);dirty=true
};
surface.onlostpointercapture=surface.onpointerup=surface.onpointercancel=e=>{
 if(finger?.id!==e.pointerId)return;
 finger=null;grab=false;document.body.classList.remove('grabbing')
};
surface.ondblclick=reset;
function orbitStep(dt){
 const k=reduced?1:1-Math.exp(-dt/97);
 const before=view.yaw,was=view.yaw!==az||view.pitch!==el||view.focus!==+inspect||view.zoom!==lens;
 if(!finger&&!reduced&&Math.abs(spin)>.0002){az+=spin*dt/17;spin*=Math.exp(-dt/168)}
 const go=(a,b)=>Math.abs(a-b)<.0005?b:a+(b-a)*k;
 view.focus=go(view.focus,+inspect);view.zoom=go(view.zoom,lens);
 view.yaw=go(view.yaw,az);view.pitch=go(view.pitch,el);
 window.music?.orbit?.(Math.min(1,Math.abs(before-view.yaw)*215/Math.max(dt,1)));
 if(was||view.focus!==+inspect||view.zoom!==lens||view.yaw!==az||view.pitch!==el)dirty=true;
}
const links=[];
const credit={
 galaxy:'M81 • NASA, ESA and The Hubble Heritage Team (STScI/AURA)',
 nova:'Crab Nebula • NASA, ESA, CSA, STScI, Tea Temim (Princeton University). Processing by Joseph DePasquale (STScI).',
 nebula:'Cosmic Cliffs • NASA, ESA, CSA, STScI',
 sun:'Solar Dynamics Observatory • NASA/GSFC/SDO',moon:'Lunar Reconnaissance Orbiter • NASA/GSFC/Arizona State University',
 earth:'Europe at night • NASA, Expedition 70, ISS Crew Earth Observations and the Earth Science and Remote Sensing Unit, Johnson Space Center',
 maps:'Earth maps • NASA Earth Observatory, Blue Marble and Black Marble',blue:'Blue Marble • NASA, Suomi NPP',
 giants:'Artistic reconstruction of a Jurassic floodplain • AI illustration',
 survivor:'An imagined early mammal • AI illustration',
 tracks:'An imagined trail inspired by Laetoli • AI illustration'
};
function wake(){touched=performance.now();document.body.classList.remove('quiet')}
function say(text){$('toast').textContent=text;clearTimeout(say.timer);say.timer=setTimeout(()=>$('toast').textContent='',2900)}
const mixer=$('mixer'),musicLevel=$('musicLevel');
window.dub='en';
let subs='off',preferred='en';
let narration=true,instrumental=true,level=86,muted=false,loading=false,audioRequest=0;
function soundUI(){
 $('audio').setAttribute('data-active',enabled&&!held);
 $('soundText').textContent=muted||(!narration&&!instrumental)?'Muted':window.dub==='hi'?'हिन्दी':'Sound';
 $('narration').setAttribute('aria-checked',narration);
 $('instrumental').setAttribute('aria-checked',instrumental);
 $('levelValue').textContent=level+'%';
 musicLevel.disabled=!instrumental;
 musicLevel.style.setProperty('--vol',level+'%');
 $('mixHelp').textContent=narration&&instrumental?'Music softens automatically while the narrator speaks.':narration?'Only the narrator will be heard.':instrumental?'Music and sound effects only.':'Both tracks are off.';
 $('mixAction').textContent=muted?'Unmute':!play&&p<.22?'Play film':enabled?'Mute all':'Enable sound';
 $('mixAction').disabled=!(instrumental||narration)&&!(p<.22&&!play);
}
function panel(open,focus=false){
 mixer.hidden=!open;$('audio').setAttribute('aria-expanded',open);wake();soundUI();
 if(open)$(window.cinemaAudio.high?'highQuality':'normalQuality').focus({preventScroll:true});else if(focus)$('audio').focus({preventScroll:true});
}
function transportMode(){return dragging||jump?'seek':play?'film':'manual'}
function setSound(on){
 enabled=!!(on&&!muted&&(narration||instrumental));
 soundUI();
 if(!window.music)return;
 music.update(p,at(p),transportMode());
 music.mix?.(instrumental,narration,level/100);
 const id=++audioRequest;
 loading=enabled&&play&&!!window.cueData&&!paused;
 $('watch').hidden=play;
 if(loading&&p<.22)say(window.cinemaAudio?.high?'Preparing lossless audio…':'Loading sound…');
 music.enable(enabled).then(ok=>{
   if(id!==audioRequest)return;
   if(loading){last=performance.now();loading=false;say('')}
   if(enabled&&!ok){enabled=false;soundUI();say('Sound is unavailable. Try again.')}
 })
}
function changeMix(){
 muted=false;soundUI();
 music.mix?.(instrumental,narration,level/100);
 if(play||enabled||p>.22)setSound(true);
}
function toggleMute(){
 if(!narration&&!instrumental){narration=instrumental=true;muted=false}
 else muted=enabled&&!muted;
 setSound(!muted);
}
$('audio').onclick=()=>panel(mixer.hidden);
$('mixClose').onclick=()=>panel(false,true);
$('narration').onclick=()=>{narration=!narration;changeMix()};
$('instrumental').onclick=()=>{instrumental=!instrumental;changeMix()};
musicLevel.oninput=()=>{level=+musicLevel.value;soundUI();music.mix?.(instrumental,narration,level/100)};
$('mixAction').onclick=()=>{
 if(!play&&p<.22&&!muted){panel(false);playback(true)}
 else toggleMute()
};
addEventListener('bankretry',e=>say('Retrying '+({score:'music',hi:'Hindi narration',en:'English narration'})[e.detail]+'…'));
addEventListener('scoreerror',()=>{instrumental=false;changeMix();say('Music unavailable. Toggle Music to retry.')});
addEventListener('voiceerror',()=>{narration=false;changeMix();say('Narration unavailable')});
addEventListener('pointerdown',e=>{if(!mixer.hidden&&!e.target.closest('#mixer,#audio'))panel(false)});
addEventListener('focusin',e=>{if(!mixer.hidden&&!e.target.closest('#mixer,#audio'))panel(false)});
soundUI();
function hold(value){held=value;soundUI();window.music?.hold(held);wake()}
function playback(on){
 const resuming=paused;
 paused=!on&&!ended;
 if(inspect)orbitMode(false,false);if(on)reset();play=on;dirty=true;last=performance.now();wake();
 document.body.classList.toggle('screening',on);
 $('transport').classList.toggle('playing',on);
 $('transport').setAttribute('aria-label',on?'Pause':'Play');
 $('watch').hidden=on;
 if(on){

   if(p>=duration-.02){p=target=first;sync()}
   jump=null;ended=false;
   if(!enabled&&!muted||!window.originsBank&&enabled)setSound(true);
   window.music?.update(p,at(p),'film');hold(false);if(!resuming&&p>=0)window.music?.cue('play');
 }else {
   loading=false;jump=null;target=p;
   if(paused){hold(true);sync()}
 }
 soundUI();
}
function sync(){window.scrollTo(0,Math.round(maxScroll()*(p-first)/span))}
function seek(q,snap=false){
 if(inspect)orbitMode(false,false);reset();
 hold(paused);jump=null;ended=false;wake();q=clamp(q,first,duration);changed=performance.now();
 if(snap||reduced||Math.abs(q-p)>3.6){
   p=target=q;sync();dirty=true;
 }else jump={from:p,to:q,start:performance.now(),ms:Math.min(2350,780+Math.abs(q-p)*425)};
}
function scrollMode(){
 if(menu.open||detail.open)return;
 if(play)playback(false);
 else if(jump){jump=null;target=p;sync()}
 if(held&&!paused)hold(false);wake();
}
function movement(){document.body.classList.toggle('reduce',reduced);$('motion').textContent=reduced?'Enable motion':'Reduce motion';dirty=true}
media.addEventListener('change',()=>{reduced=media.matches;movement()});
movement();$('motion').onclick=()=>{reduced=!reduced;movement()};

let fast=0,totalFrames=0,slowFrames=0;
$('watch').onclick=()=>playback(true);
$('again').onclick=()=>{seek(first,true);playback(true)};
$('transport').onclick=()=>playback(!play);
$('brand').onclick=()=>{playback(false);paused=false;seek(first,true);if(enabled)setSound(false)};
function step(dir){
 if(dir>0&&p<0)return seek(0,true);
 if(dir<0&&p<=0)return seek(first,true);
 seek(cut.mid(at(p)+dir));
}
$('skipOpening').onclick=()=>seek(0,true);
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
$('scroll').onclick=()=>seek(cut.mid(1));
$('story').onclick=()=>{
 captions=!captions;dirty=true;
 $('story').setAttribute('aria-pressed',captions);
 $('story').title=captions?'Hide story text':'Show story text';
 $('story').setAttribute('aria-label',$('story').title)
};
const spoken=$('spoken'),lineNode=$('spokenLine');
function readAlong(){
 const track=window.dub==='hi'?window.hindiBank:window.voiceBank;
 let text='';
 if(p>=0&&subs!=='off'&&!inspect&&track){
   const follow=!paused&&enabled&&narration&&!dragging&&!jump&&window.music?.voiceTime;
   const live=follow ? window.music.voiceTime() : null;
   // In manual exploration, clear the last cue once the narrator finishes.
   const stamp=live??(follow&&!play&&!held ? -1 : p*12);
   let i=track.length-1;
   while(i>=0&&track[i][0]>stamp)i--;
   if(i>=0){
     const age=stamp-track[i][0];
     const rows=track[i][6]||window.subtitles[i];
     const cue=rows.find(([a,b])=>age>=a&&age<b);
     if(cue)text=cue[subs==='hi'?3:2];
   }
 }
 if(lineNode.textContent!==text)lineNode.textContent=text;
 if(spoken.hidden!==!text)spoken.hidden=!text;
}
function subtitleLanguage(lang){
 subs=lang;
 if(lang!=='off')preferred=lang;
 for(const [id,value] of [['noText','off'],['enText','en'],['hiText','hi']])$(id).setAttribute('aria-pressed',lang===value);
 $('sub').setAttribute('aria-pressed',lang!=='off');
 $('sub').title=lang==='off'?'Show subtitles':lang==='hi'?'Hide Hindi subtitles':'Hide English subtitles';
 $('sub').setAttribute('aria-label',$('sub').title);
 $('screen').classList.toggle('subtitled',lang!=='off');
 lineNode.lang=lang==='hi'?'hi':'en';
 readAlong();dirty=true;wake();
}
function audioLanguage(lang,restore=false){
 window.dub=lang;
 $('enAudio').setAttribute('aria-pressed',lang==='en');
 $('hiAudio').setAttribute('aria-pressed',lang==='hi');
 if(!narration)narration=true;
 if(!restore&&!muted)changeMix();else soundUI();
 readAlong();
}
$('enAudio').onclick=()=>audioLanguage('en');
$('hiAudio').onclick=()=>audioLanguage('hi');
$('noText').onclick=()=>subtitleLanguage('off');
$('enText').onclick=()=>subtitleLanguage('en');
$('hiText').onclick=()=>subtitleLanguage('hi');
$('sub').onclick=()=>subtitleLanguage(subs==='off'?preferred:'off');
const full=$('full');
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('Full screen unavailable in this window')}};
document.addEventListener('fullscreenchange',()=>{full.title=document.fullscreenElement?'Exit full screen':'Full screen';full.setAttribute('aria-label',full.title)});
const entries=acts.map((name,a)=>{
 const section=document.createElement('section');
 section.innerHTML='<h3><small>'+titleArt.roman[a]+'</small>'+name+'</h3>';
 for(let j=0;j<4;j++){
   const n=1+a*4+j,b=document.createElement('button');
   b.innerHTML='<span>'+fmt(n)+'</span>'+scenes[n][1];
   b.onclick=()=>{heldBeforeDialog=paused;menu.close();seek(play&&window.voiceBank ? ((window.dub==='hi'?window.hindiBank:window.voiceBank)[n][0]-.2)/12 : cut.mid(n),true)};
   section.append(b);links[n]=b;
   const tick=document.createElement('i');tick.style.left=(cut.start[n]-first)/span*100+'%';if(j===0)tick.className='act';$('marks').append(tick)
 }
 return section;
});
$('acts').append(...entries);
let heldBeforeDialog=false;
function modal(el,keepCue=false){if(!menu.open&&!detail.open)heldBeforeDialog=held;if(!keepCue)hold(true);jump=null;el.showModal();el.scrollTop=0}
$('chapters').onclick=()=>{modal(menu);if(scene>0&&innerWidth<700)menu.scrollTop=0};
all('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.onclick=e=>{if(e.target===d)d.close()};
 d.onclose=()=>{if(!menu.open&&!detail.open){last=performance.now();hold(paused||heldBeforeDialog);dirty=true}}
});
function notes(id){
 const [age,title,,note,source,pic]=scenes[id];
 const [name,url]=reading[source];
 const tab=pic,spoken=(window.dub==='hi'?window.hindiBank:window.voiceBank)?.[id]?.[2];
 $('noteBody').innerHTML='<div class="legend">'+titleArt.legend(id)+'</div><h2 id="noteTitle">'+title+'</h2><div class="dateline">'+age+'</div>'+
 (tab?'<img src="'+stage.request(tab).src+'" alt="'+title+'">':'')+
 '<h3>Field notes &nbsp; / &nbsp; '+fmt(id)+'</h3><p>'+note+'</p>'+(id===cut.lens?'<p>Dark energy is a separate mystery. Measurements of distant supernovae showed that the expansion of the universe is accelerating. Dark energy is the name given to whatever drives that acceleration.</p><a href="'+reading.energy[1]+'" target="_blank" rel="noopener">NASA · Dark energy</a>':'')+
 (spoken?'<h3>Narration</h3><blockquote lang="'+window.dub+'">“'+spoken+'”</blockquote>':'')+
 '<h3>Sources</h3><small>'+(tab?credit[pic]:'Artistic reconstruction. Time, distance and size are compressed.')+'</small>'+
 '<a href="'+url+'" target="_blank" rel="noopener">'+name+'</a>';
 modal(detail)
}
$('notes').onclick=()=>{if(scene>0)notes(scene)};
all('.creditsLink').forEach(b=>b.onclick=()=>{
 const wasHeld=heldBeforeDialog;
 if(menu.open)menu.close();
 $('noteBody').innerHTML='<div class="legend">'+titleArt.chart(13,3)+' Origins &nbsp; / &nbsp; Production</div><h2 id="noteTitle">Credits</h2>'+
 '<p>An independent visual history of the universe. The scenes are arranged for storytelling. Time runs at different speeds and some processes overlap.</p>'+
 '<h3>Image &amp; animation</h3><p>Epoch Pictures presents Origins, a film by Jayesh Mepani. The North Star opening uses live 3D geometry, Earth maps, an AI-generated sky and an original AI-generated orchestral cue. The black hole on the welcome screen is a stylized rendering, a visual prologue to the story of light. The nebula backdrop, ancient ocean, backup reef, forest, dinosaurs, mammal, footprints and observer are AI-generated illustrations. Early cosmic structure, stellar fusion, planet formation, cellular life, the impact and gravitational lensing are animated interpretations.</p><h3>Music &amp; voice</h3><p>The film traces one possible journey of an oxygen atom. The Cambrian swimmer and sponge garden are an interpretive reconstruction built in Blender. The molecular and anatomical sequences use interactive geometry. The hands in the opening and closing scenes use illustrations. The film uses spatial filters derived from the MIT Media Laboratory KEMAR measurements by Bill Gardner and Keith Martin. The original score combines recorded strings, brass and percussion from Versilian Studios’ Community Edition with synthesized choir, keys and bass. The English and Hindi narrations are AI-generated with Kokoro and mixed separately from the music.</p>'+
 '<h3>Observations</h3>'+Object.values(credit).map(x=>'<small>'+x+'</small>').join('')+
 '<h3>Further reading</h3>'+Object.values(reading).map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+label+'</a>').join('')+
 '<h3>Technology &amp; type</h3><p>The 3D scenes use Three.js. Devices without WebGL 2 use a lighter software renderer.</p><p>Set in Cinzel, Bodoni Moda, Manrope, Noto Sans Devanagari and IBM Plex Mono.</p>';
 modal(detail);heldBeforeDialog=wasHeld
});
scrub.oninput=()=>seek(first+ +scrub.value/12,true);
scrub.onpointerdown=()=>{dragging=true;hold(paused)};
scrub.onlostpointercapture=scrub.onpointerup=scrub.onpointercancel=()=>{dragging=false;$('peek').textContent=''};
scrub.onpointermove=e=>{
 const box=scrub.getBoundingClientRect(),f=clamp((e.clientX-box.x)/box.width),n=first+f*span;
 $('peek').textContent=time(n)+'   '+(n<0?'Opening':scenes[at(n)][1]);$('peek').style.left=clamp(f*box.width,min(box.width*.45,139),max(box.width*.55,box.width-139))+'px'
};
scrub.onpointerleave=()=>$('peek').textContent='';
function display(q){
 // Let one shot establish itself before the next caption takes over.
 const i=at(q),arrival=smooth(.04,.49,q),finish=smooth(duration-.37,duration-.03,q);
 if(i!==scene){
   if(scene!==-1&&!inspect)reset();
   if(links[scene])links[scene].removeAttribute('aria-current');
   if(links[i])links[i].setAttribute('aria-current','true');
   scene=i;
   if(i){
     const [age,title,line]=scenes[i];$('when').textContent=age;$('scene').textContent=title;$('sentence').textContent=line;
     $('announce').textContent=age+' · '+title+'. '+line;
     titleArt.set(i,$('card'),$('scene'),$('legend'));
   }
 }
 const poster=p===first&&!play&&!dragging,show=p<0&&!poster;
 if(opening.hidden===show){
   opening.hidden=!show;
   if(!show)north.release();
   else $('announce').textContent='Epoch Pictures presents a film by Jayesh Mepani. Origins, Director’s Cut';
 }
 $('skipOpening').hidden=!show;
 $('inspect').hidden=show||play||inspect||q>duration-.31||q>.18&&q<.66;
 $('inspect').querySelector('span').textContent=i===cut.lens?'Explore lens':(stage.hardware||cut.rows[i].extra)&&cut.is3D(i)?'Explore 3D':'Explore scene';
 $('inspect').title='Move the camera';$('inspect').setAttribute('aria-label',$('inspect').querySelector('span').textContent||'Explore scene');
 $('intro').hidden=!poster;$('intro').style.opacity=1-arrival;
 $('intro').style.setProperty('--depart',arrival);
 $('scroll').hidden=!poster;
 $('intro').inert=play||q>.3;
 $('clock').textContent=time(p);$('transport').title=play?'Pause':'Play';
 $('prev').disabled=p===first;$('next').disabled=i===56;
 $('screen').style.setProperty('--played',(p-first)/span*100+'%');
 if(!dragging)scrub.value=elapsedAt(p);
 scrub.setAttribute('aria-valuetext',time(p)+' · '+(p<0?'Opening':scenes[i][1]));
 $('outro').hidden=finish<.01;
 $('outro').inert=finish<.5;
 $('outro').style.opacity=finish;

 $('card').hidden=!captions||!i||q>=duration-.35;
 const rest=play||jump?0:smooth(100,470,performance.now()-changed);
 if(i&&captions){
   const ready=titleArt.pose($('card'),cut.frame(q),i,rest,reduced);
   $('card').inert=!ready||q>duration-.40;
 }
 $('outro').style.setProperty('--reveal',finish);
 $('screen').style.setProperty('--scene',(captions?1:.04)*arrival*(1-finish));
}
const {min,max,abs}=Math;
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||detail.open||menu.open||loading&&play){last=now;return}
 // Honor elapsed film time even when a complicated frame takes longer to draw.
 const elapsed=Math.max(0,now-last),dt=Math.min(100,elapsed);
 if(dt<14&&!dirty)return;
 last=now;
 if(jump){
   const u=(now-jump.start)/jump.ms;
   p=target=jump.from+(jump.to-jump.from)*smooth(0,1,u);
   if(u>=1)jump=null;
   sync()
 }else if(play&&!dragging){
   p=target=clamp(p+elapsed/12000,first,duration);sync();
   if(p>=duration){ended=true;playback(false);window.music?.cue('end');}
 }else if(!dragging){
   const y=inspect?p:first+clamp(scrollY/maxScroll())*span;
   if(abs(target-y)>Math.max(.00075,.51*span/maxScroll())){target=y;changed=now;ended=false}
   if(reduced||abs(target-p)<.0005)p=target;else p+=(target-p)*(1-Math.exp(-dt/88));
 }
 if(play&&mixer.hidden&&now-touched>2900)document.body.classList.add('quiet');
 const q=p<0?0:reduced?(p>duration-.35?duration:cut.mid(at(p))):p;
 orbitStep(dt);
 if(dirty||position!==p||now-changed<520){
  display(q);position=p
 }
 window.music?.update(p,at(p),transportMode());
 if(subs!=='off')readAlong();
 if(play&&Math.floor(p*12)!==savedSecond){savedSecond=Math.floor(p*12);if(savedSecond%3===0)remember(p)}
 if(ended&&savedSecond!==-1){savedSecond=-1;remember(first)}
 if(!opening.hidden){
   const age=elapsedAt(p),stamp=reduced?(age<openingTimes.credit?-3:age<openingTimes.title?-2:-1):age;
   if(dirty||drawTime!==stamp||northRevision!==north.revision){
     if(!reduced&&!held){
       mx+=(tx-mx)*(1-Math.exp(-dt/230));my+=(ty-my)*(1-Math.exp(-dt/230))
     }
     // Run the first lens shot under the outgoing sunrise, including on a seek.
     if(age>openingTimes.handoff&&!reduced)stage.draw(0,t+age-openingTimes.end,mx,my,view);
     north.draw(age,reduced,$('fidelity').value==='eco'||stage.soft,reduced?0:mx,reduced?0:my);
     drawTime=stamp;northRevision=north.revision;dirty=false;
   }
   return;
 }
 if(!dirty&&!inspect&&!finger&&(reduced||held)&&drawTime===q&&pending===stage.loaded)return;
 drawTime=q;pending=stage.loaded;dirty=false;
 if(!reduced&&(!held||inspect)){t+=dt*.001;mx+=(tx-mx)*.075;my+=(ty-my)*.075}
 stage.draw(cut.frame(q),reduced?0:t,reduced?0:mx,reduced?0:my,view);
 if($('fidelity').value==='auto'&&!reduced&&!held){
    totalFrames++;if(dt>39)slowFrames++;
    if(totalFrames===90){
      if(slowFrames>25){stage.lower();fast=0}
      else if(slowFrames<4){if(++fast===5){stage.restore();fast=0}}
      else fast=0;
      totalFrames=slowFrames=0;
    }
 }
}
addEventListener('wheel',e=>{
 if(!mixer.hidden&&e.target.closest?.('#mixer'))return;
 if(inspect){e.preventDefault();lens=clamp(lens*Math.exp(-e.deltaY*.0016),.63,2.6);dirty=true}
 else scrollMode()
},{passive:false});
addEventListener('touchmove',e=>{if(!inspect&&!e.target.closest('button,a,input,dialog,#mixer'))scrollMode();wake()},{passive:true});
addEventListener('pointerdown',wake);
addEventListener('pointermove',e=>{wake();tx=e.clientX*2/innerWidth-1;ty=e.clientY*2/innerHeight-1});
addEventListener('resize',()=>{stage.resize();sync();dirty=true});
addEventListener('keydown',e=>{

 if(!mixer.hidden&&e.key==='Escape'){e.preventDefault();panel(false,true);return}
 if(e.target===$('mass')&&e.key!=='Escape'||e.target===musicLevel||menu.open||detail.open||e.ctrlKey||e.metaKey||e.altKey||e.target===scrub)return;
 wake();
 if(inspect){
   const keys={ArrowRight:()=>az+=.24,ArrowLeft:()=>az-=.24,ArrowUp:()=>el=clamp(el+.19,-1.22,1.22),ArrowDown:()=>el=clamp(el-.19,-1.22,1.22),'+':()=>$('more').click(),'=':()=>$('more').click(),'-':()=>$('less').click(),r:reset,Escape:()=>orbitMode(false)};
   if(keys[e.key]){e.preventDefault();keys[e.key]();dirty=true}
   return
 }
 if(e.key===' '&&e.target.tagName!=='BUTTON'){playback(!play);e.preventDefault();return}
 const actions={ArrowRight:()=>step(1),ArrowLeft:()=>step(-1),PageDown:()=>step(1),PageUp:()=>step(-1),Home:()=>seek(first,true),End:()=>seek(duration,true),m:toggleMute,c:()=>$('sub').click(),t:()=>$('story').click(),f:()=>full.click()};
 if(actions[e.key]){e.preventDefault();actions[e.key]()}
 else if(e.key==='ArrowUp'||e.key==='ArrowDown')scrollMode();
});
document.addEventListener('visibilitychange',()=>{last=performance.now();dirty=true});
const store=(k,x)=>{try{localStorage.setItem('origins.feature.'+k,JSON.stringify(x))}catch{}};
function get(k){try{return JSON.parse(localStorage.getItem('origins.feature.'+k))}catch{return null}}
let savedSecond=-1;
function remember(n){
 store('position',n);const b=$('resumeCut');b.hidden=!(n>first+.3&&n<duration-.15);
 b.textContent='Resume '+time(n);
 b.onclick=()=>{menu.close();seek(n,true);playback(true)}
}
remember(clamp(+get('position')||first,first,duration));
const prefs=get('prefs')||{};
$('fidelity').onchange=()=>{if($('fidelity').value==='eco')stage.lower();else stage.restore();dirty=true;save()};
$('fontScale').onchange=()=>{document.documentElement.style.setProperty('--subScale',$('fontScale').value);save()};
function save(){store('prefs',{lang:window.dub,subs,level,graphics:$('fidelity').value,size:$('fontScale').value,captions})}
// Restore controls without requesting an AudioContext before the first gesture.
if(prefs.lang==='hi')audioLanguage('hi',true);
if(['en','hi'].includes(prefs.subs))subtitleLanguage(prefs.subs);
if(Number.isFinite(prefs.level))musicLevel.value=level=clamp(prefs.level,0,100);
if(prefs.captions===false)$('story').click();
if(['eco','full'].includes(prefs.graphics))$('fidelity').value=prefs.graphics;
if(['1.22','1.42'].includes(prefs.size))$('fontScale').value=prefs.size;
$('fontScale').onchange();$('fidelity').onchange();soundUI();
mixer.addEventListener('click',save);musicLevel.addEventListener('change',save);
$('sub').addEventListener('click',save);$('story').addEventListener('click',save);
$('shareCut').hidden=location.protocol==='file:';
$('shareCut').onclick=async()=>{
 const url=new URL(location.href);url.hash=p<0?'opening='+Math.round(elapsedAt(p)):'t='+Math.round(p*12);
 try{await navigator.clipboard.writeText(url.href);$('shareCut').textContent='Link copied';setTimeout(()=>$('shareCut').textContent='Copy scene link',1900)}
 catch{prompt('Copy scene link',url.href)}
};
function linked(){const o=location.hash.match(/^#opening=(\d+)$/);if(o)return seek(first+Number(o[1])/12,true);const m=location.hash.match(/^#t=(\d+)$/);if(m)seek(+m[1]/12,true)}
linked();addEventListener('hashchange',linked);
requestAnimationFrame(frame);
})();
