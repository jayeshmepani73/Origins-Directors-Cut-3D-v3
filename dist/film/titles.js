/* One drawing per act. These are navigation marks, not maps of the night sky.
   The four stars are the four shots. Paths are traced in reading order. */
window.titleArt=(()=>{
 const patterns=[
   [[9,25],[34,10],[57,19],[82,6]],
   [[9,9],[33,23],[53,7],[82,18]],
   [[9,20],[29,6],[49,26],[82,13]],
   [[9,22],[28,10],[53,12],[82,25]],
   [[9,16],[32,25],[60,7],[82,15]],
   [[9,24],[31,7],[48,20],[82,11]],
   [[9,21],[33,9],[56,24],[82,7]]
 ];
 const roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV'];
 const split={1:1,2:3,3:2,4:1,5:2,7:3,8:2,10:2,12:2,14:1,15:2,17:2,18:1,19:2,20:2,21:1,22:2,23:2,24:1,25:1,27:2,28:2};
 function chart(index,lit){
   const points=patterns[index%7];
   return '<svg class="chart" viewBox="0 0 92 32" fill="none" aria-hidden="true">'+
     '<path class="thread" pathLength="1" stroke="currentColor" stroke-width=".85" d="M'+points.join(' L')+'"/>'+
     points.map(([x,y],k)=>k===lit?
     '<g transform="translate('+x+' '+y+')"><circle r="8.5" stroke="currentColor" stroke-width=".65" opacity=".56"/><path class="beacon" fill="currentColor" d="M0 -12 Q.6 -.6 10 0 Q.6 .6 0 12 Q-.6 .6 -10 0 Q-.6 -.6 0 -12"/></g>':
     '<circle cx="'+x+'" cy="'+y+'" r="'+(k<lit?2.35:1.8)+'" fill="currentColor" opacity="'+(k<lit?1:.65)+'"/>').join('')+'</svg>';
 }
 function legend(i){
   const a=Math.floor((i-1)/4);
   return chart(a,(i-1)%4)+'<span>Act '+roman[a]+'</span><b></b>'+acts[a];
 }
 function set(i,card,heading,legendNode){
   legendNode.innerHTML=legend(i);
   const act=Math.floor((i-1)/4);
   const mode=i===cut.impact?'shadow':['expand','ignite','drift','assemble','tide','rise','resolve'][[0,0,1,1,2,2,3,3,4,4,5,6,4,6][act]];
   card.setAttribute('data-move',mode);
   const words=heading.textContent.split(' ');
   const row=window.cut.rows[i];
   const division=row.extra?({4:1,5:1,6:1,7:1,10:2,11:1,12:2,13:2,14:1,15:1,16:2,19:2,21:1,23:2,24:1,25:2,26:2})[row.id]:split[row.id];
   card.setAttribute('data-shot',row.extra?([3,4,9,10,12,16,17,19].includes(row.id)?5:[13,14,15].includes(row.id)?21:0):row.id);
   card.setAttribute('data-lines',division?2:1);
   card.setAttribute('data-width',Math.max(words.slice(0,division).join(' ').length,division?words.slice(division).join(' ').length:0)>9?'wide':'standard');
   heading.innerHTML=words.map((word,k)=>{
     const order=k/(words.length-1||1);
     const delay=(order*.30).toFixed(3);
     return (k===division?'<br>':'')+'<span class="word" style="--lag:'+delay+';--side:'+(k%2?1:-1)+'">'+word+'</span>';
   }).join(' ');
 }
 // All the motion inside a shot is a pure function of film position. There
 // are no delayed callbacks to fire out of order after seeks or reversals.
 let settled=false;
 function pose(card,q,i,rest,reduced){
   const edge=n=>n+.5;
   const u=(q-edge(i-1))/(edge(i)-edge(i-1));
   const sat=x=>Math.max(0,Math.min(1,x));
   const ease=x=>1-Math.pow(1-sat(x),3);
   const begin=(i-1)%4===0;
   const age=reduced ? .5 : u+(.5-u)*(i===56&&q>56.25?0:rest);
   const entry=age/(begin ? .225 : i===cut.impact ? .13 : .18);
   const exit=1-ease((1-age)/(i===56?.19:.125));
   const props={
     trace:ease(entry*1.4), rise:sat((entry-.09)*1.29), gone:exit,
     text:ease((entry-.47)*1.68), link:ease((entry-.62)*1.49),
     title:ease((entry-.25)*1.62), light:Math.sin(Math.PI*sat(entry))
   };
   // Avoid invalidating the entire set of inherited properties on a hold.
   const hold=entry>=1.3&&exit===0;
   if(!hold||!settled){
     for(const [key,value] of Object.entries(props))card.style.setProperty('--'+key,value.toFixed(4));
   }
   settled=hold;
   return props.link>.6&&exit<.4;
 }
 return {chart,legend,set,pose,roman};
})();
