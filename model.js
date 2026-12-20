'use strict';
// Pure model and validated, versioned document format (used by browser and node tests).
const CourtModel = (() => {
  const colors=['#56adff','#70e0bd','#ffb965','#fa82a5'], ids=['A1','A2','B1','B2'];
  const presets=[
    {id:'free',name:'Tự do',desc:'Bố trí theo ý bạn',p:[[.24,.27],[.24,.73],[.76,.27],[.76,.73]]},
    {id:'attack',name:'Tấn công trước – sau',desc:'Đội A tấn công',p:[[.39,.46],[.13,.58],[.77,.26],[.77,.74]]},
    {id:'defense',name:'Phòng thủ song song',desc:'Đội A phòng thủ',p:[[.22,.25],[.22,.75],[.61,.47],[.88,.54]]},
    {id:'serve',name:'Giao cầu ngắn',desc:'Vị trí giao và đỡ cầu',p:[[.335,.70],[.13,.45],[.67,.30],[.87,.56]]},
    {id:'rotation',name:'Xoay vòng vị trí',desc:'Chuyển đổi đội hình',p:[[.33,.71],[.16,.29],[.76,.24],[.76,.76]]}
  ];
  const catalogue=typeof CourtShots!=='undefined'?CourtShots:require('./shots.js'),SHOTS=catalogue.shots;
  const MAX_STEPS=100, MAX_PATHS=250, clone=v=>JSON.parse(JSON.stringify(v)), clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  const defaultNames=()=>ids.map((_,i)=>'Người chơi '+(i+1));
  const defaultPhotos=()=>ids.map(()=>null);
  const defaultAvatars=()=>['male','female','male','female'];
  const validPhoto=v=>typeof v==='string'&&v.length<=80000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:null;
  // Camera orientation never changes stored tactical coordinates.
  const orient=(p,orientation)=>orientation==='vertical'?[1-p[1],p[0]]:[...p];
  const unorient=(p,orientation)=>orientation==='vertical'?[p[1],1-p[0]]:[...p];
  const fresh=()=>({p:clone(presets[0].p),ball:null,paths:[],formation:'free',zones:false});
  const coord=v=>Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
  const point=v=>coord(v)?v.map(x=>clamp(x)):null;
  const short=(s,max,fallback='')=>typeof s==='string'?s.trim().slice(0,max)||fallback:fallback;
  const actor=v=>v!=null&&v!==''&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=3?String(Number(v)):'';
  function meta(m={}){
    const shot=Object.hasOwn(SHOTS,m.shot)?m.shot:'serve', dur=Number(m.duration);
    return {shot,stroke:m.stroke==='backhand'?'backhand':'forehand',duration:clamp(Number.isFinite(dur)&&dur>0?dur:SHOTS[shot].duration,.2,10),
      trajectory:['auto','straight','curve-up','curve-down'].includes(m.trajectory)?m.trajectory:'auto',note:short(m.note,280),
      striker:actor(m.striker),receiver:actor(m.receiver),contact:m.contact==='player'?'player':'ball',target:m.target==='player'?'player':'ball'};
  }
  function board(v){
    if(!v||!Array.isArray(v.p)||v.p.length!==4||!v.p.every(coord))throw Error('Vị trí người chơi không hợp lệ');
    return {p:v.p.map(point),ball:point(v.ball),paths:Array.isArray(v.paths)?v.paths.slice(0,MAX_PATHS).filter(p=>p&&['arrow','shot'].includes(p.type)&&coord(p.a)&&coord(p.b)).map(p=>({type:p.type,a:point(p.a),b:point(p.b)})):[],
      formation:presets.some(p=>p.id===v.formation)?v.formation:'free',zones:!!v.zones};
  }
  function normalize(v){
    if(!v||typeof v!=='object')throw Error('Tệp chiến thuật không hợp lệ');
    const raw=v.state||v.board; const state=board(raw);
    if(!Array.isArray(v.steps||[])||(v.steps||[]).length>MAX_STEPS)throw Error('Chuỗi bước không hợp lệ (tối đa '+MAX_STEPS+')');
    const steps=(v.steps||[]).map(s=>({board:board(s.board||s),...meta(s.board?s:{shot:'drive',duration:.9})}));
    const names=(v.names||raw.names||defaultNames()); if(!Array.isArray(names))throw Error('Danh sách người chơi không hợp lệ');
    const selectedStep=steps.length?clamp(Number.isInteger(v.selectedStep)?v.selectedStep:0,0,steps.length-1):-1;
    return {version:3,state,steps,names:ids.map((id,i)=>short(names[i],24,id)),photos:ids.map((_,i)=>validPhoto(Array.isArray(v.photos)?v.photos[i]:null)),avatars:defaultAvatars().map((fallback,i)=>Array.isArray(v.avatars)&&['male','female'].includes(v.avatars[i])?v.avatars[i]:fallback),orientation:v.orientation==='vertical'?'vertical':'horizontal',selectedStep,dirty:!!v.dirty,editor:meta(v.editor||steps[selectedStep]||{}),
      mode:steps.length&&v.mode==='next'?'next':'edit',projectChanged:!!v.projectChanged,rallyTitle:short(v.rallyTitle,80,'Pha cầu tự do'),category:short(v.category,40,'Tự do'),projectId:typeof v.projectId==='string'?v.projectId.slice(0,100):null};
  }
  function routeFor(a,b,m){
    if(!a||!b)return null;
    const curve=m.trajectory==='straight'?0:m.trajectory==='curve-up'?-.18:m.trajectory==='curve-down'?.18:(SHOTS[m.shot]?.curve||0)*(a[1]+b[1]>.95?-1:1);
    return {a:clone(a),b:clone(b),c:[(a[0]+b[0])/2,clamp((a[1]+b[1])/2+curve,.025,.975)]};
  }
  function endpoints(a,b,m){return {a:m.contact==='player'&&m.striker!==''?a.p[Number(m.striker)]:a.ball,
    b:m.target==='player'&&m.receiver!==''?b.p[Number(m.receiver)]:b.ball};}
  function shotRoute(a,b,m){const e=endpoints(a,b,m);return routeFor(e.a,e.b,m);}
  function routePoint(r,t){return r.a.map((a,i)=>(1-t)**2*a+2*(1-t)*t*r.c[i]+t*t*r.b[i]);}
  function times(steps){let t=0;return steps.map((s,i)=>i?(t+=s.duration):0);}
  function interpolate(steps,t){
    const ts=times(steps);if(!ts.length)return null;
    t=clamp(t,0,ts.at(-1));let i=t<=.000001?0:ts.findIndex((v,j)=>j>0&&v>=t-.000001);
    if(i<0)i=steps.length-1; const a=steps[Math.max(0,i-1)],b=steps[i],u=i===0?1:clamp((t-ts[i-1])/b.duration),ease=u*u*(3-2*u),state=clone(b.board);
    if(i&&u<1)state.p=a.board.p.map((p,j)=>p.map((v,k)=>v+(b.board.p[j][k]-v)*ease));
    const flight=i?shotRoute(a.board,b.board,b):null;
    // Keep the shuttle at its contact position during the visible preparation phase.
    const phase=typeof ClayRig!=='undefined'?ClayRig:typeof require==='function'?require('./clay-rig.js'):null;
    if(i&&u<1&&phase&&b.striker!=='')state.p[Number(b.striker)]=a.board.p[Number(b.striker)].map((v,k)=>v+(b.board.p[Number(b.striker)][k]-v)*phase.travelProgress(b.shot,u,true));
    const flightT=phase&&b.striker!==''?phase.flightProgress(b.shot,u):u**(SHOTS[b.shot]?.power||1);
    if(flight)state.ball=routePoint(flight,flightT);
    else if(i&&u<.5)state.ball=clone(a.board.ball);
    return {i,state,flight,flightT,interpolated:i>0&&u<.999999,t};
  }
  function reorder(steps,from,to){if(!Number.isInteger(from)||!Number.isInteger(to)||from<=0||to<=0||from>=steps.length||to>=steps.length||from===to)return false;steps.splice(to,0,steps.splice(from,1)[0]);return true;}
  function closest(p,players){if(!p)return '';return String(players.reduce((best,q,i)=>Math.hypot(p[0]-q[0],p[1]-q[1])<Math.hypot(p[0]-players[best][0],p[1]-players[best][1])?i:best,0));}
  // Auto next is a suggestion, independent of saved player positions.
  function suggestNext(board,previous={},shot='drive',lane=null,strikerOverride=null){
    shot=Object.hasOwn(SHOTS,shot)?shot:'drive';const spec=SHOTS[shot],prev=meta(previous);
    const striker=actor(strikerOverride)||prev.receiver||closest(board.ball,board.p)||'0',i=Number(striker),from=board.p[i],direction=i<2?1:-1;
    const y=lane||spec.lane,ball=[clamp(.5+direction*spec.depth,.035,.965),clamp(y==='cross'?1-from[1]:y==='middle'?.5:from[1],.08,.92)];
    const receiver=(i<2?[2,3]:[0,1]).reduce((best,k)=>Math.hypot(ball[0]-board.p[k][0],ball[1]-board.p[k][1])<Math.hypot(ball[0]-board.p[best][0],ball[1]-board.p[best][1])?k:best);
    return {ball,editor:meta({shot,striker,receiver:String(receiver),contact:board.ball?'ball':'player',target:'ball'})};
  }
  return {colors,ids,presets,SHOTS,suggestNext,MAX_STEPS,MAX_PATHS,clone,clamp,defaultNames,defaultPhotos,defaultAvatars,validPhoto,orient,unorient,fresh,meta,board,normalize,routeFor,shotRoute,routePoint,times,interpolate,reorder,closest};
})();
if(typeof module!=='undefined')module.exports=CourtModel;
