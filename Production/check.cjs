const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=x=>fs.readFileSync('dist/'+x,'utf8');
const THREE=require('./dist/vendor/three.min.js'),window={};
const origin=read('index.html'),film=read('film/director.js'),stage=read('film/scenes.js');
for (const [,asset] of origin.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert(fs.existsSync('dist/'+asset),asset);
  if(asset.endsWith('.js'))new vm.Script(read(asset),{filename:asset});
}
for(const [,asset] of read('film/screen.css').matchAll(/url\(([^)]+)\)/g))
  assert(fs.existsSync('dist/film/'+asset),asset);
const embedded=JSON.parse(origin.match(/<script id="fileMaps">window.localMaps=(.*?);<\/script>/)?.[1]||'{}');
for(const [,asset] of stage.matchAll(/'((?:film|assets)\/[^']+\.(?:jpg|webp))'/g))
  if(!fs.existsSync('dist/'+asset)){
    const uri=embedded[asset.split('/').pop().split('.')[0]];
    assert(uri?.startsWith('data:image/jpeg;base64,/9j/')&&uri.length>1000,asset);
  }
for(const [,id] of film.matchAll(/\$\('([^']+)'\)/g))
  assert(origin.includes('id="'+id+'"'),id);
const context={window:{}};
vm.runInNewContext(read('film/story.js'),context);
vm.runInNewContext(read('film/score-bank.js'),context);
for(const name of ['voice-bank','hindi-bank','subtitles'])vm.runInNewContext(read('film/'+name+'.js'),context);
const {scenes,acts,reading,originsBank,voiceBank,hindiBank,subtitles}=context.window;
assert.equal(hindiBank.length,29);
for(const [i,eng] of voiceBank.entries()){
  const hi=hindiBank[i];
  assert.equal(eng[0],hi[0]);
  assert(hi[0]+hi[1]<(hindiBank[i+1]?.[0]??346.2));
  const audio=Buffer.from(hi[3],'base64');
  assert(audio[0]===255&&(audio[1]&224)===224&&audio.length>=hi[1]*7800);
  for(const [track,cues] of [[eng,subtitles[i]],[hi,hi[6]]]){
    assert.equal(cues.map(x=>x[2]).join(' '),eng[2]);
    assert.equal(cues.map(x=>x[3]).join(' '),hi[2]);
    let last=0;
    for(const [a,b,en,hn] of cues){
      assert(a>=last&&b<=track[1]&&b-a>=1&&en&&hn,[i,a,b,en,hn]);
      last=b;
    }
    assert(cues.some(x=>Math.abs(x[0]-track[5])<.002));
    assert(cues.some(x=>Math.abs(x[1]-track[4])<.002));
  }
}
console.log('All four audio/subtitle pairings have complete, ordered cues.');
assert.equal(acts.length,7);
assert.equal(scenes.length,29);
assert.equal(originsBank.length,scenes.length);
for(const [age,title,line,note,reference,picture] of scenes.slice(1)){
  assert(age&&title&&line&&note&&reading[reference],title);
  if(picture)assert(stage.includes(picture+':'),picture);
}
for(const encoding of originsBank){
  const bytes=Buffer.from(encoding,'base64');
  assert(bytes.length>143000&&bytes[0]===255&&(bytes[1]&224)===224);
}
console.log('Verified film scripts, scene references, assets and all 29 audio segments.');

// Title timing and reverse seeks are independent of the renderer.
const titleContext={window:{},acts};
vm.runInNewContext(read('film/titles.js'),titleContext);
const art=titleContext.window.titleArt,values={};
const mock={style:{setProperty(key,v){assert(Number.isFinite(+v));values[key]=+v}},setAttribute(){}};
const symbols=new Set();
for(let i=1;i<=28;i++){
  const h={textContent:scenes[i][1]},label={};
  art.set(i,mock,h,label);
  assert.equal(h.innerHTML.replace(/<[^>]+>/g,''),scenes[i][1]);
  assert(label.innerHTML.includes(acts[Math.floor((i-1)/4)]));
  symbols.add(label.innerHTML);
  const edge=i-.5+(i>17&&i<=21?.09:0);
  art.pose(mock,edge+.07,i,0,false);
  const entering={...values};
  assert(entering['--rise']<1);
  assert(art.pose(mock,i,i,0,false));
  assert.equal(values['--rise'],1);assert.equal(values['--gone'],0);
  art.pose(mock,edge+.07,i,0,false);
  assert.deepStrictEqual(values,entering);
  assert(art.pose(mock,edge,i,0,true));
  assert.equal(values['--text'],1);
}
assert.equal(symbols.size,28);
console.log('28 unique markers, word order, reverse seeks and reduced motion passed.');

// Exercise the real timeline against a small, deterministic layout and clock.
function playTest(width,height,reduce,step,audio,text) {
  let stamp=0,frame,drawn=0,view,frozen=false;
  const dom={},listeners={},screen={scrollHeight:Math.round(height*66.8)};
  function el(name){return {name,focus(){},setPointerCapture(){},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
    setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},append(){},click(){this.onclick()},
    showModal(){this.open=true},close(){this.open=false;this.onclose?.()},querySelector:()=>el('child')};}
  const env={originsBank,voiceBank,hindiBank,subtitles,innerWidth:width,innerHeight:height,scrollY:0,
    requestAnimationFrame:cb=>frame=cb,matchMedia:()=>({matches:reduce,addEventListener(){}}),
    scrollTo(x,y){env.scrollY=y},performance:{now:()=>stamp},
    document:{getElementById:id=>dom[id]??(dom[id]=el(id)),body:el('body'),
      addEventListener(){},createElement:el,documentElement:screen,
      querySelectorAll:s=>s==='dialog'?[dom.menu,dom.detail]:[]},
    addEventListener:(k,cb)=>listeners[k]=cb,
    cinematography:()=>({draw(p,t,x,y,v){drawn=p;view=v},loaded:15,lower(){}}),
    music:{enable:async()=>true,cue(){},update(){},hold(value){frozen=value}}
  };
  env.window=env;
  vm.runInNewContext(read('film/story.js'),env);
  vm.runInNewContext(read('film/titles.js'),env);
  vm.runInNewContext(film,env);
  function tick(ms){stamp+=ms;frame(stamp)}
  tick(20);dom[audio+'Audio'].click();dom[text+'Text'].click();dom.watch.click();
  const rendered=[];
  const expected=(audio==='hi'?hindiBank.map(clip=>clip[6]):subtitles).flat().map(row=>row[text==='hi'?3:2]);
  const visited=new Set();
  for(let ms=0;ms<347000;ms+=step){
    tick(step);assert(Number.isFinite(drawn)&&drawn>=0&&drawn<=28.85);
    if(!dom.spoken.hidden&&dom.spokenLine.textContent!==rendered.at(-1))rendered.push(dom.spokenLine.textContent);
    if(!dom.card.hidden)visited.add(dom.scene.textContent);
  }
  assert.deepStrictEqual(rendered,Array.from(expected));
  console.log(audio+' audio / '+text+' subtitles: '+rendered.length+' lines in order');
  assert.equal(visited.size,28);
  assert.equal(dom.outro.hidden,false);assert.equal(dom.clock.textContent,'05:46');
  dom.again.click();tick(100);assert(drawn<.2);
  dom.transport.click();tick(100);let paused=drawn;tick(220);assert.equal(drawn,paused);
  assert(frozen,'Pause must hold audio');
  dom.scrub.onpointerdown();dom.scrub.onpointerup();assert(frozen);
  listeners.wheel({target:{}});assert(frozen,'Wheel must not resume audio');
  dom.chapters.click();dom.menu.close();assert(frozen);
  dom.hiAudio.click();assert(frozen);dom.enAudio.click();assert(frozen);
  const beforeResume=Number(dom.scrub.value);dom.transport.click();tick(120);assert(!frozen&&Number(dom.scrub.value)>beforeResume);
  dom.transport.click();tick(110);assert(frozen);
  dom.scrub.value=199;dom.scrub.oninput();tick(45);assert.equal(dom.scene.textContent,'The first oceans');assert(frozen,'Seek must preserve Pause');
  for(const audio of ['en','hi']){
    dom[audio+'Audio'].click();assert.equal(env.dub,audio);
    dom.scrub.value=205;dom.scrub.oninput();tick(40);
    for(const lang of ['en','hi']){
      dom[lang+'Text'].click();tick(40);
      assert.equal(dom.spokenLine.lang,lang);
      assert(!dom.spoken.hidden&&dom.spokenLine.textContent.length>0);
      dom.story.click();tick(40);assert(dom.card.hidden&&!dom.spoken.hidden);
      dom.story.click();dom.sub.click();tick(40);assert(dom.spoken.hidden&&!dom.card.hidden);
      dom.sub.click();tick(40);assert.equal(dom.spokenLine.lang,lang);
    }
  }
  dom.noText.click();assert(dom.spoken.hidden);
  dom.scrub.value=12*13;dom.scrub.oninput();tick(45);assert.equal(dom.scene.textContent,'Our Sun');
  dom.inspect.click();tick(125);
  assert.equal(dom.orbitUI.hidden,false);
  const start=drawn;
  dom.movie.onpointerdown({pointerId:3,button:0,clientX:80,clientY:40});
  dom.movie.onpointermove({pointerId:3,clientX:140,clientY:92});
  dom.movie.onpointerup({pointerId:3});dom.more.click();tick(33);
  assert(view.yaw<0&&view.pitch>0&&view.zoom>1&&view.focus>0);
  assert.equal(drawn,start);
  dom.recenter.click();for(let i=0;i<35;i++)tick(40);
  assert.equal(view.yaw,0);assert.equal(view.zoom,1);
  dom.exitView.click();tick(120);assert(dom.orbitUI.hidden);
  dom.scrub.value=12*27;dom.scrub.oninput();tick(40);dom.inspect.click();tick(150);
  assert.equal(dom.massControl.hidden,false);
  dom.mass.value=0;dom.mass.oninput();tick(40);assert.equal(view.mass,0);
  dom.recenter.click();tick(40);assert.equal(view.mass,1);
  dom.exitView.click();tick(120);
  dom.transport.click();tick(120);listeners.wheel({target:{}});tick(100);assert.equal(dom.transport['aria-label'],'Play');assert(frozen,'Scroll takeover must freeze the soundtrack');
}
playTest(1440,900,false,33,'en','en');
playTest(390,844,false,150,'hi','hi');
playTest(360,740,true,50,'en','hi');
playTest(740,346,false,100,'hi','en');
console.log('Passed end-to-end, pause, replay, seek and scroll tests at four simulated frame rates.');

// Traverse both orientations and reverse direction with the bundled Three.js.
const T=THREE;global.window=window;global.innerHeight=900;global.innerWidth=1440;global.devicePixelRatio=1;
let shaders=[];
for(const [name,start,end] of [['Dawn',.45,8.7],['Tide',16.55,20.9],['Orbits',11.4,16.55],['Home',27.46,28.85],['Stellar',8.3,11.6]]){
  require('./dist/film/'+name.toLowerCase()+'.js');
  const root=new T.Group();
  const run=window['build'+name](T,root,{texture:()=>new T.Texture(),glow:(size,color,opacity)=>{let s=new T.Sprite(new T.SpriteMaterial({color,opacity}));s.scale.setScalar(size);return s;}});
  const startN=shaders.length;
  let n=0;
  root.traverse(obj=>{
    if(!obj.material?.isShaderMaterial)return;
    const m=obj.material,g=obj.geometry;
    shaders.push({name,id:n++,vs:m.vertexShader,fs:T.ShaderChunk.colorspace_pars_fragment+'vec4 linearToOutputTexel(vec4 x){return sRGBTransferOETF(x);}'+m.fragmentShader.replace('#include <colorspace_fragment>',T.ShaderChunk.colorspace_fragment)});
    for(const [k,a] of Object.entries(g.attributes)) {
      assert(a.array.every(Number.isFinite),[name,k]);if(!a.isInstancedBufferAttribute)assert(a.count>=g.attributes.position.count);
    }
    if(g.index)assert(g.index.array.every(i=>i>=0&&i<g.attributes.position.count));
  });
  if(name==='Orbits'){
    for(const mobile of [true,false])for(let i=0;i<=1000;i++){
      const p=15.73+.82*i/1000;
      run({p,t:i*.41,mobile,low:mobile});
      const a=root.getObjectByName('Young Earth'),b=root.getObjectByName('New Moon');
      assert(a.position.distanceTo(b.position)>a.scale.x+b.scale.x+.54,'Lunar intersection at '+p);
    }
  }
  let checks=0,empty=[];
  for(const mobile of [true,false])for(let i=0;i<=500;i++){
    const p=start+(end-start)*(mobile?i:500-i)/500;
    global.innerHeight=mobile?844:900;global.innerWidth=mobile?390:1440;
    run({p,t:100+i*.1,mobile,low:mobile,yaw:Math.sin(i),pitch:Math.cos(i),zoom:1});
    root.updateMatrixWorld(true);checks++;
    let nc=0;
    root.traverseVisible(obj=>{
      assert(obj.matrixWorld.elements.every(Number.isFinite));
      if(!obj.material)return;nc++;
      for(const [k,{value}] of Object.entries(obj.material.uniforms||{})){
        if(typeof value==='number') assert(Number.isFinite(value),k);
        else if(value?.toArray)assert(value.toArray().every(Number.isFinite),k);
        else if(value==null)throw Error('null '+k);
      }
    });if(nc===0)empty.push(p);
  }
  console.log(name,n,checks,'frames; empty',empty.length,empty.slice(0,4));
}
assert.equal(shaders.length,58);
console.log('3D motion, mesh and GPU input checks passed.');

// Run the same speech scheduler used by Web Audio with a deterministic clock.
vm.runInNewContext(read('film/voice-bank.js'),context);
vm.runInNewContext(read('film/dialogue.js'),context);
const bank=context.window.voiceBank;
assert.equal(bank.length,29);
for(const [i,[start,duration,words,encoded]] of bank.entries()){
  if(i<28){
    const minRest=({6:2.2,9:3,16:3.4,22:2.5,25:2,27:1.9})[i]??.68;
    for(const dub of [bank,hindiBank]){
      const rest=dub[i+1][0]-start-dub[i][1]+.45;
      assert(rest>=minRest&&rest<4.2, 'Gap at cue '+i+' = '+rest);
      if([0,5,10,17,23].includes(i))
        assert(dub[i][5]-dub[i][4]>=(i===10||i===23?2:1));
    }
  }
  assert(bank[i][4]>0&&bank[i][4]<bank[i][5]&&bank[i][5]<duration);
  assert(duration>1&&words.length>7);
  assert(start+duration<(bank[i+1]?.[0]??346.2));
  const audio=Buffer.from(encoded,'base64');
  assert(audio[0]===255&&(audio[1]&224)===224&&audio.length>=duration*7800);
}
async function checkDialogue(lang){
  context.window.dub=lang;
  const calls=[],clock={
    currentTime:0,
    decodeAudioData:async()=>({}),
    createGain:()=>({gain:{setTargetAtTime(){}},connect(){}}),
    createBufferSource:()=>({start(t){calls.push(t)},stop(){},connect(){}})
  };
  const ctx={window:context.window,atob};
  vm.runInNewContext(read('film/dialogue.js'),ctx);
  const d=ctx.window.createDialogue(clock,{});
  for(let n=0;n<8244;n++){
    let t=n*.042,q=t/12;
    clock.currentTime=t;
    const scene=Math.min(28,Math.round(q-(q>17.3&&q<21.6?.09:0)));
    const duck=d.tick(t,scene,'film',true);
    if(t>119.8&&t<120.3||t>275.7&&t<276.4)assert(!duck);
    await Promise.resolve();
  }
  assert.equal(calls.length,29);
  calls.forEach((time,i)=>assert(Math.abs(time-bank[i][0])<.065));
  for(let step=0;step<100;step++){
    clock.currentTime+=.042;
    d.tick(84,7,step<50?'seek':'manual',true);
    await Promise.resolve();
  }
  assert.equal(calls.length,30);
  assert(!d.tick(84,7,'manual',false));
  const slow=ctx.window.createDialogue(clock,{});
  calls.length=0;
  for(let n=0;n<3462;n++){
    const t=n/10;
    clock.currentTime=t;
    slow.tick(t,Math.min(28,Math.floor(t/12)),'film',true);
    await Promise.resolve();
  }
  assert.equal(calls.length,29);
  calls.forEach((time,i)=>assert(Math.abs(time-bank[i][0])<.065));
  for(let n=0;n<5;n++){
    clock.currentTime+=.042;
    slow.tick(288+n*.042,24,'film',true);
    await Promise.resolve();
  }
  assert.equal(calls.length,30);
  assert(calls[29]<clock.currentTime+.8);
  console.log('All 29 lines triggered once on time. Seek, settle, voice mute and impact break passed.');
}
checkDialogue('en').then(()=>checkDialogue('hi')).catch(e=>{console.error(e);process.exitCode=1});

// Exercise the score's actual master gain and suspend/resume logic with a
// controllable audio clock. A pending decode must never undo a later pause.
async function checkTransport(){
  let output,clock,ticker,visibility;
  const param=()=>({value:0,cancelScheduledValues(){},
    setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}});
  const node=()=>({connect(){},start(){},stop(){}});
  class AudioContext{
    constructor(){clock=this;this.currentTime=0}
    createDynamicsCompressor(){return {...node(),threshold:{},ratio:{},attack:{},release:{},knee:{}}}
    createDelay(){return {...node(),delayTime:{}}}
    createGain(){const gain=param();output??=gain;return {...node(),gain}}
    createStereoPanner(){return {...node(),pan:param()}}
    createBufferSource(){return node()}
    async decodeAudioData(){return {}}
    async suspend(){this.state='suspended'}
    async resume(){this.state='running'}
  }
  const ctx={window:{AudioContext,originsBank,voiceBank,hindiBank},atob,
    document:{hidden:false,addEventListener(name,fn){visibility=fn}},
    setInterval(fn){ticker=fn;return 1},clearInterval(){ticker=null}};
  for(const file of ['dialogue','score'])vm.runInNewContext(read('film/'+file+'.js'),ctx);
  const m=ctx.window.music;
  m.update(.08,0,'film');assert(await m.enable(true));
  await Promise.resolve();ticker();clock.currentTime=.4;ticker();
  const paused=m.voiceTime();assert(paused>0);
  const assertSilent=()=>{assert.equal(output.value,0);assert.equal(clock.state,'suspended');assert(!ticker)};
  m.hold(true);assertSilent();m.mix(true,true,.5);visibility();assertSilent();
  assert.equal(m.voiceTime(),paused);
  m.hold(false);m.hold(true);await new Promise(resolve=>setImmediate(resolve));assertSilent();
  m.hold(false);await new Promise(resolve=>setImmediate(resolve));
  assert(ticker&&output.value>0);assert.equal(clock.state,'running');assert.equal(m.voiceTime(),paused);
  ctx.document.hidden=true;visibility();assertSilent();
  console.log('Master silence, interrupted resume, hidden tab and voice clock passed.');
}
checkTransport().catch(e=>{console.error(e);process.exitCode=1});
