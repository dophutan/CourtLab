'use strict';
const CourtTactics=(()=>{
 const dist=(a,b)=>Math.hypot((a[0]-b[0])*13.4,(a[1]-b[1])*6.1);
 // Illustrative nearest-player grid, not measured reaction/footwork range.
 function coverage(board,cols=14,rows=8,radius=2.35){
  const out=[];for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){const p=[(x+.5)/cols,(y+.5)/rows],team=p[0]<.5?[0,1]:[2,3],nearest=team.reduce((a,b)=>dist(p,board.p[a])<=dist(p,board.p[b])?a:b);out.push({rect:[x/cols,y/rows,1/cols,1/rows],player:nearest,gap:dist(p,board.p[nearest])>radius});}return out;
 }
 function smartTarget(board,striker,shot){
  const S=typeof CourtShots!=='undefined'?CourtShots:require('./shots.js'),spec=S.shots[shot]||S.shots.drive,i=Number(striker),side=i<2?1:-1,opponents=i<2?[2,3]:[0,1];let best=null;
  const min=Math.max(.06,spec.depth-.09),max=Math.min(.46,spec.depth+.09);
  for(let j=0;j<5;j++)for(let k=0;k<9;k++){
   const x=.5+side*(min+(max-min)*j/4),y=.09+.82*k/8,p=[x,y],d=Math.min(...opponents.map(n=>dist(p,board.p[n]))),score=d-.42*Math.abs(Math.abs(x-.5)-spec.depth)*13.4;
   if(!best||score>best.score)best={point:p,score,receiver:String(opponents.reduce((a,b)=>dist(p,board.p[a])<=dist(p,board.p[b])?a:b))};
  }return best;
 }
 const quality=(mode,dpr=1)=>({eco:{dpr:Math.min(dpr,1),mesh:false},balanced:{dpr:Math.min(dpr,1.5),mesh:true},detail:{dpr:Math.min(dpr,2),mesh:true}}[mode]||{dpr:Math.min(dpr,1.5),mesh:true});
 const panBounds=(w,h,zoom,x,y)=>zoom<=1?[0,0]:[Math.max(-w*(zoom-1)/2,Math.min(w*(zoom-1)/2,x)),Math.max(-h*(zoom-1)/2,Math.min(h*(zoom-1)/2,y))];
 return {coverage,smartTarget,quality,panBounds,dist};
})();
if(typeof module!=='undefined')module.exports=CourtTactics;
