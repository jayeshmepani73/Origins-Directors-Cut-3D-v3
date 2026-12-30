window.openingTimes=Object.freeze({credit:16,title:21,handoff:26.55,end:29});
window.cut=(()=>{
const sources=[
  ['NHLBI · Gas exchange','https://www.nhlbi.nih.gov/health/lungs/breathing-benefits'],
  ['US Department of Energy · Oxygen formation','https://www.energy.gov/science/henp/articles/oxygen-formation-light-gamma-beams'],
  ['NASA · Webb and star formation','https://science.nasa.gov/mission/webb/science-overview/science-explainers/webbs-star-formation-discoveries/'],
  ['Smithsonian · Early life','https://naturalhistory.si.edu/education/teaching-resources/life-science/early-life-earth-animal-origins'],
  ['NASA · Banded iron formations','https://astrobiology.nasa.gov/news/the-biology-behind-banded-iron-formations/'],
  ['NHLBI · The respiratory system','https://www.nhlbi.nih.gov/health/lungs/respiratory-system'],
  ['NCBI Bookshelf · Electron transport','https://www.ncbi.nlm.nih.gov/books/NBK9885/']
 ];

const names=['Warm air','A faint push','One in five','The pair','Missing oxygen','Inside a star','Three into one','Eight protons','The outflow','Adrift','A coat of ice','First collisions','A hostile shore','A living vessel','Splitting water','Free oxygen','The iron sea','Rust falls','Strata','A tipping point','The airways','One thin wall','Iron again','A working cell','Water returns','One possible path','In your hand','An echo'];
const notes=[
 [
  "Here and now",
  "Your breath warms the air above your palm.",
  "The air on the way out has picked up heat and water along the moist lining of your airways. Your palm registers the change before you have time to put a name to it."
 ],
 [
  "At the skin",
  "The faint pressure on your palm comes from countless molecular collisions.",
  "A single molecule transfers very little momentum. A stream of exhaled air brings so many of these small impacts together that you can feel them. The droplet on the skin gives us a point of entry into that invisible world."
 ],
 [
  "Dry air",
  "Of every five molecules in dry air, about one is oxygen.",
  "The amber pair stands for O₂. Most of the other molecules are nitrogen. Five pairs give a sense of the proportions. A real sample would also include argon, carbon dioxide and small amounts of other gases."
 ],
 [
  "Molecular oxygen",
  "Two atoms share a bond. Each has a history of its own.",
  "We separate the pair in imagination and follow one nucleus. Its electrons and chemical partners can change many times along the way. The colours are a guide for the eye."
 ],
 [
  "Before the first stars",
  "The early universe has hydrogen and helium. Where will the oxygen come from?",
  "The first few minutes left a great abundance of the lightest nuclei. The universe expanded and cooled too quickly to make much heavier material. Gravity would eventually gather gas into places hot enough to continue the work."
 ],
 [
  "Helium burning",
  "Beneath the surface, the star has begun to burn helium.",
  "What astronomers call burning here is nuclear fusion. Hydrogen fusion builds helium. When a stellar core contracts and heats up enough, helium nuclei can take part in a new series of reactions."
 ],
 [
  "The triple-alpha process",
  "Two helium nuclei meet. A third arrives before they can fall apart.",
  "The first pair forms a short-lived nucleus of beryllium-8. If it captures another helium nucleus in time, the result can settle into carbon-12. Each group of four in this view represents two protons and two neutrons."
 ],
 [
  "Oxygen-16",
  "Carbon captures helium. A flash carries the excess energy away.",
  "A carbon nucleus has six protons. A helium nucleus adds two more. The new nucleus can release energy as a gamma ray, represented here by the brief streak leaving the frame."
 ],
 [
  "A stellar remnant",
  "The star’s outer layers carry newly formed elements into space.",
  "Ejected material expands into gas that was already between the stars. The Crab Nebula shows the complexity of a real remnant. We use it to picture a process that happened many times before the Sun formed."
 ],
 [
  "Interstellar space",
  "A long journey can end on a speck of dust.",
  "The space between stars contains both gas and solid grains. An atom that strikes a sufficiently cold grain may stay on its surface and meet other atoms there."
 ],
 [
  "A cold molecular cloud",
  "On a cold grain, hydrogen and oxygen can meet and form water ice.",
  "A dust grain provides a surface where chemical partners can find each other. Water can remain frozen there. The crystal growth is enlarged to show the change in the grain’s surface."
 ],
 [
  "The young Solar System",
  "Some collisions break grains apart. Others build larger bodies.",
  "The outcome depends on the speed of impact and the material involved. Over many encounters, some aggregates grow. This is one possible way that water-bearing material could have reached the early Earth."
 ],
 [
  "Early Earth",
  "The ocean already holds oxygen, bound into water.",
  "The distinction is chemical. Oxygen in H₂O is bound to hydrogen. A breathing animal needs accessible molecular oxygen, O₂. A world covered in water can still have an atmosphere that would suffocate us."
 ],
 [
  "A photosynthetic cell",
  "Inside a living cell, light can change the fate of a water molecule.",
  "Pigments in a membrane absorb light and pass energy into a reaction centre. The folds in this illustration show where the machinery of photosynthesis can be packed into a small volume."
 ],
 [
  "Photosystem II",
  "Light powers a tiny molecular machine that draws electrons from water.",
  "A cluster containing manganese and calcium helps remove electrons from two water molecules. Several steps are needed. The drawing follows the atoms and leaves out the surrounding protein."
 ],
 [
  "Molecular oxygen",
  "The two oxygen atoms leave together as O₂.",
  "The oxygen released by photosynthesis comes from water. Carbon dioxide supplies the carbon that the organism uses to build sugars. These are different parts of the same larger process."
 ],
 [
  "An ancient ocean",
  "Much of the newly made oxygen reacts with dissolved iron.",
  "Before oxygen accumulated widely in the air, many substances could consume it. Dissolved iron was one of them. The bubble is a way to follow the oxygen into this water."
 ],
 [
  "The seafloor",
  "Iron minerals settle out of the water. A little of the sea becomes stone.",
  "Oxidation can turn dissolved iron into forms that are much less soluble. Mineral grains can then fall to the bottom. The descent here compresses a long history of deposition."
 ],
 [
  "Banded iron formations",
  "Bands of iron and silica preserve the record of a vanished sea.",
  "The layers record changes in the material deposited on the seafloor. Burial, heat and pressure altered those sediments. A band is a clue to past conditions, with several possible causes."
 ],
 [
  "The atmosphere",
  "At last, oxygen begins to accumulate in the air.",
  "Oxygen production had to outpace the reactions removing it. That balance changed over long intervals, unevenly across the planet. The brightening sky compresses those events into one moment."
 ],
 [
  "Inside the lungs",
  "Each breath divides among ever narrower airways.",
  "From the windpipe, air enters the bronchi and then the smaller bronchioles. The branches distribute the same breath across an enormous number of tiny air sacs."
 ],
 [
  "The air–blood barrier",
  "Across a thin wall, oxygen passes from air into blood.",
  "A fine network of capillaries surrounds the air sacs, or alveoli. Oxygen diffuses across their thin walls and into the blood. Carbon dioxide travels in the other direction."
 ],
 [
  "Hemoglobin",
  "Iron holds oxygen loosely enough to let it go again.",
  "Inside red blood cells, hemoglobin contains iron-bearing groups called hemes. Oxygen can bind reversibly at these sites. The cell’s flattened centre gives it a distinctive profile as it turns."
 ],
 [
  "Working muscle",
  "A muscle draws oxygen from the blood flowing past it.",
  "Oxygen moves into tissue where it is being consumed. The folded inner membrane of a mitochondrion holds a chain of proteins that helps the cell turn energy from food into a usable form."
 ],
 [
  "Cellular respiration",
  "Oxygen accepts electrons and joins with hydrogen to make water.",
  "At the end of the respiratory chain, oxygen receives electrons and combines with protons. For each molecule of O₂, the reaction produces two molecules of water. The image follows just one of them."
 ],
 [
  "Across scales",
  "A star, a grain of dust, an ocean, a living cell.",
  "Each step is a process that can occur in nature. The sequence connects them into one possible history. Other oxygen nuclei have spent long intervals locked in rock or moved through many generations of living things."
 ],
 [
  "Here and now",
  "We know where oxygen nuclei form. The route to your hand remains a mystery.",
  "The light from stars carries evidence of the elements they contain. Nuclear physics tells us how those elements can be made. Neither gives us the itinerary of an individual atom."
 ],
 [
  "The next breath",
  "In the quiet movement of a breath, the work of a star continues.",
  "The breath that began our journey has already dispersed. The next one brings in another collection of molecules. The star that made any one of their oxygen nuclei may have vanished before Earth existed."
 ]
];
reading.photo=['Photosystem II · Oxygen from water','https://pubmed.ncbi.nlm.nih.gov/18330964/'];
reading.grains=['NASA Webb · Interstellar water','https://science.nasa.gov/missions/webb/nasas-webb-telescope-to-make-a-splash-in-search-for-interstellar-water/'];
const rows=[],start=[],bars=[],insert={0:[0,3],4:[4,4],8:[5,7],10:[8,9],11:[10,10],13:[11,11],17:[12,12],18:[13,15],19:[16,19],27:[20,27]};
let added=0;
for(let id=0;id<29;id++){
 rows.push({id,extra:false,added});
 if(insert[id])for(let j=insert[id][0];j<=insert[id][1];j++){rows.push({id:j,extra:true,anchor:id+.5,added});added+=13.5}
}
const lookup=id=>rows.findIndex(r=>!r.extra&&r.id===id);
let barTime=0;
for(const r of rows){
 bars.push(barTime/12);
 start.push(Math.max(0,barTime-6)/12);
 barTime+=r.extra?13.5:12;
}
start.push(60.35);
function index(arr,p){let i=56;while(i>0&&arr[i]>p)i--;return i}
const at=p=>index(start,p),bar=p=>index(bars,p);
function mid(i){return i<=0?0:i>56?60.35:(start[i]+start[i+1])/2}
function frame(p){let i=at(p);return i===0?p:i===56?56+p-bars[i]:i-.5+(p-start[i])/(start[i+1]-start[i])}
function original(p){let r=rows[at(p)];return r.extra?r.anchor:p-r.added/12}
const originalCues=window.cueData,orig=scenes.slice(),sub=subtitles.slice();
function path(part,i,ext){
 const r=rows[i];return (r.extra?'breath/':ext==='flac'?'hq/':'sound/')+(r.extra&&part==='score'?'m':part)+String(r.id).padStart(2,'0')+'.'+ext
}
window.cueData=async(part,i)=>{
 if(!rows[i].extra)return originalCues(part,rows[i].id);
 const res=await fetch(path(part,i,'mp3'));if(!res.ok)throw Error('Audio missing');return res.arrayBuffer()
};
sources.forEach((v,i)=>reading['detail'+i]=v);
window.scenes=rows.map(({extra,id})=>{
 if(!extra)return orig[id];
 const [where,caption,note]=notes[id];
 const source=['detail0','detail0','detail0','detail0','universe','stars','detail1','detail1','stars','grains','grains','solar','detail3','photo','photo','photo','detail4','detail4','detail4','detail4','detail5','detail0','detail0','detail6','detail6','stars','detail1','stars'][id];
 return [where,names[id],caption,note,source]
});
function caption(id,len){
 const split=s=>{let words=s.split(' '),k=Math.floor(words.length*.5);
 for(let i=1;i<words.length-1;i++)if(Math.abs(i-words.length*.5)<words.length*.23&&/[.?!।,]$/.test(words[i])){k=i+1;break}
 return [words.slice(0,k).join(' '),words.slice(k).join(' ')]};
 let [e,h]=breathText[id].slice(0,2).map(split);
 return [[0,len*.5,e[0],h[0]],[len*.5,len,e[1],h[1]]]
}
function track(bank,lang){return rows.map(({extra,id,added},i)=>{
 if(!extra){let item=bank[id].slice();item[0]+=added;return item}
 const row=breathText[id],len=row[2+lang],offset=Math.min(2.05,(13.5-len)*.55);
 return [start[i]*12+offset,len,row[lang],null,len/2,len/2,caption(id,len)]
})}
window.voiceBank=track(voiceBank,0);window.hindiBank=track(hindiBank,1);
window.subtitles=rows.map(({extra,id},i)=>extra?voiceBank[i][6]:sub[id]);
window.originsBank=rows.map(()=>null);
window.acts=['A single breath','The first light','The long dark','The furnace','After the fire','Stardust','Building a world','The first sea','Living light','The iron sea','Life on land','Witnesses','Inside a breath','The return'];
return {rows,start,bars,at,bar,original,frame,mid,path,lens:lookup(27),nova:lookup(10),impact:lookup(23),is3D:i=>rows[i].extra?![0,27].includes(rows[i].id):rows[i].id<21||rows[i].id===28};
})();
