// Local smoke-test: create a visible contact sheet from the film's actual draw function.
import fs from 'node:fs'
const page=fs.readFileSync('dist/index.html','utf8').split('<script src="film/director.js">')[0]
const test=`<style>#screen,#runway{display:none}#report{font:14px monospace;margin:1rem}#sheet{width:100%}</style><div id="report">Testing the 57 cues</div><canvas id="sheet" width="1280" height="880"></canvas>
<script>
const report=document.querySelector('#report'),sheet=document.querySelector('#sheet').getContext('2d')
async function audit(){
 const movie=document.querySelector('#movie'),layer=document.querySelector('#universe')
 const stage=cinematography(movie),v={yaw:0,pitch:0,zoom:1,focus:0,mass:1}
 stage.lower()
 let errors=0,draws=0
 const error=console.error
 console.error=(...args)=>{error(...args);errors++}
 for(let pass=0;pass<2;pass++)for(let k=0;k<57;k++){
  await new Promise(requestAnimationFrame)
  const x=k%8*160,y=Math.floor(k/8)*110
  if(pass&&k<56){stage.draw(k+.5,k,0,0,v);draws++}
  stage.draw(k,k*1.24,0,0,v);draws++
  sheet.drawImage(movie,x,y,160,104)
  if(!layer.hidden)sheet.drawImage(layer,x,y,160,104)
  sheet.fillStyle='white';sheet.fillText(k,x+5,y+14)
  report.textContent='Frame '+draws+' / 170 · '+errors+' draw errors'
 }
 report.textContent+=' · complete'
}
audit().catch(e=>report.textContent=e.stack)
</script></body></html>`
fs.writeFileSync('dist/test-contact.html',page+test)
