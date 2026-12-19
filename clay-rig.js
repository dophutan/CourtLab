'use strict';
// Deterministic, original articulated badminton rig. Dimensions in metres.
// Diagnostic poses are illustrative, not motion-capture or biomechanical measurements.
const ClayRig=(()=>{
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const len=v=>Math.hypot(...v),norm=(v,f=[0,1,0])=>len(v)>1e-7?mul(v,1/len(v)):f;
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
 const phase={serve:.25,clear:.25,lift:.25,smash:.29,drop:.25,drive:.19,net:.23,block:.17};
 const defaultFacing=i=>norm([i<2?1:-1,0,.28]);
 const contactPhase=shot=>phase[shot]||.23;
 function flightProgress(shot,u){let t=clamp((u-contactPhase(shot))/(1-contactPhase(shot)));return shot==='smash'?t**.75:shot==='drop'?t*t:t;}
 function travelProgress(shot,u,actor){if(actor)u=clamp((u-contactPhase(shot))/(1-contactPhase(shot)));return smooth(u);}
 // Local right-hand target, forearm/racket pointing direction, torso rotation,
 // non-racket hand, right-foot reach, vertical crouch. Four key poses per shot.
 // Pose data distinguish overhead, underhand, drives, serves and blocks.
 const ready={hand:[.38,1.13,.30],racket:[.04,.80,.60],twist:0,off:[-.37,1.07,.25],reach:0,crouch:.055};
 const key=(hand,racket,twist,off,reach=0,crouch=0)=>({hand,racket,twist,off,reach,crouch});
 const overhead=[
  key([.41,1.68,-.22],[.20,.15,-.98],-.44,[-.20,1.61,.42],-.13,.09),
  key([.36,1.98,.15],[.05,.99,.14],.06,[-.39,1.22,.30],.10,0),
  key([-.12,1.04,.48],[-.56,-.55,.64],.46,[-.36,1.02,-.12],.23,.08)
 ];
 const shots={
  smash:overhead,
  clear:[overhead[0],key([.34,1.94,.13],[.03,.99,.12],.07,[-.36,1.28,.31],.05),key([-.10,1.12,.40],[-.51,-.44,.74],.35,[-.37,1.06,-.05],.13,.04)],
  drop:[overhead[0],key([.35,1.96,.12],[.05,.97,.20],.06,[-.36,1.30,.32],.06),key([.12,1.39,.42],[-.28,.25,.92],.20,[-.37,1.08,.04],.12,.035)],
  lift:[key([.39,.76,-.09],[.08,-.85,-.51],-.19,[-.37,1.12,.32],.34,.22),key([.36,.78,.61],[.04,.08,.99],.11,[-.42,.91,-.09],.55,.25),key([.26,1.55,.48],[-.11,.89,.44],.22,[-.35,1.02,-.18],.38,.13)],
  net:[key([.37,1.00,.30],[.04,.24,.97],-.06,[-.35,1.09,.15],.24,.15),key([.28,1.03,.66],[.04,.13,.99],.05,[-.42,.93,-.17],.62,.24),key([.28,1.13,.59],[.03,.45,.89],.10,[-.40,.96,-.08],.48,.18)],
  serve:[key([.37,.92,-.15],[.10,-.68,-.73],-.17,[-.12,1.03,.43],.02,.03),key([.18,.92,.45],[-.08,-.34,.94],.08,[-.19,1.04,.02],.10,.04),key([.15,1.17,.47],[-.10,.56,.82],.17,[-.33,1.00,.01],.12,.02)],
  drive:[key([.42,1.35,-.22],[.32,.45,-.83],-.38,[-.40,1.08,.25],-.08,.06),key([.44,1.36,.48],[.90,.06,.43],.15,[-.37,1.02,-.08],.17,.05),key([-.12,1.22,.45],[-.88,.16,.45],.40,[-.38,1.04,-.12],.20,.05)],
  block:[key([.34,1.19,.31],[.03,.79,.59],-.06,[-.37,1.04,.20],.06,.09),key([.27,1.20,.59],[.01,.70,.72],.03,[-.37,1.01,.02],.18,.13),key([.22,1.17,.41],[-.03,.58,.81],.07,[-.37,1.02,.13],.09,.08)]
 };
 function blend(a,b,t){return {hand:lerp(a.hand,b.hand,t),racket:norm(lerp(a.racket,b.racket,t)),twist:mix(a.twist,b.twist,t),off:lerp(a.off,b.off,t),reach:mix(a.reach,b.reach,t),crouch:mix(a.crouch,b.crouch,t)};}
 function strikingPose(shot,u){const c=contactPhase(shot),[load,contact,follow]=shots[shot]||shots.drive,keys=[[0,ready],[c*.49,load],[c,contact],[Math.min(.72,c+.18),follow],[.84,ready],[1,ready]];for(let i=1;i<keys.length;i++){if(u<=keys[i][0])return blend(keys[i-1][1],keys[i][1],smooth((u-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));}return ready;}
 function motion(i,from,to,t=0,shot='drive',striker='',duration=1,route=null,receiver=''){
  const u=clamp(t),neutral=defaultFacing(i),actor=striker!==''&&Number(striker)===i,receive=receiver!==''&&Number(receiver)===i;
  const delta=from&&to?[(to[0]-from[0])*13.4,0,(to[1]-from[1])*6.1]:[0,0,0],distance=len(delta);
  const travel=actor?clamp((u-contactPhase(shot))/(1-contactPhase(shot))):u;
  const active=distance>.10&&travel>0&&travel<1,move=norm(delta,neutral),envelope=active?Math.sin(Math.PI*travel)**.55:0;
  let aim=neutral;if(route?.a&&route?.b){aim=norm([(route.b[0]-route.a[0])*13.4,0,(route.b[1]-route.a[1])*6.1],neutral);if(!actor&&((i<2)===(aim[0]>0)))aim=neutral;else if(!actor)aim=mul(aim,-1);}
  const hit=actor?Math.sin(Math.PI*clamp(u/.84)):0;
  let facing=actor?norm(lerp(neutral,aim,smooth(Math.min(u/.09,(1-u)/.1))),neutral):neutral;
  if(active){const influence=actor?1-hit:receive?.52:.85;facing=norm(lerp(facing,move,envelope*influence),facing);}
  const cycles=clamp(distance/1.15,.7,4.5),gait=active?Math.sin(travel*2*Math.PI*cycles)*envelope:0;
  const stepAmount=Math.min(.27,distance*.16)*envelope,bob=active?.035*Math.abs(gait):0;
  const jump=actor&&shot==='smash'?.31*Math.sin(Math.PI*clamp((u-.08)/.43))**2:0;
  const pose=actor?strikingPose(shot,u):ready;
  const swing=actor?Math.sin(Math.PI*clamp(u/.64)):0;
  const capture=actor&&typeof ClayCapture!=='undefined'?ClayCapture.forMotion(shot,u,contactPhase(shot)):null;
  return {facing,active,gait,travel,capture,cycle:(travel*cycles)%1,stepAmount,bob,jump:capture?0:jump,swing,shot,actor,receive,pose,phase:u,duration};
 }
 // Joint solving for fixed-length limbs: target is clamped to reach, pole sets bend plane.
 function solve(a,target,l1,l2,pole){
  const direction=norm(sub(target,a),[0,-1,0]),d=clamp(len(sub(target,a)),Math.abs(l1-l2)+.0001,l1+l2-.0001);
  const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along)),b=norm(sub(pole,mul(direction,dot(pole,direction))),[1,0,0]);
  return {joint:add(a,add(mul(direction,along),mul(b,height))),end:add(a,mul(direction,d))};
 }
 function skeleton(p){
  if(p.capture)return p.capture;
  const q=p.pose||ready,reach=q.reach||0,crouch=q.crouch||0,step=p.stepAmount||0,gait=p.gait||0,jump=p.jump||0;
  const u=p.phase||0,overhead=['smash','clear','drop'].includes(p.shot),landing=p.actor&&p.shot==='smash'?Math.sin(Math.PI*clamp((u-.46)/.22))**2:0;
  const load=p.actor?Math.sin(Math.PI*clamp(u/(contactPhase(p.shot)||.23))):0,shift=p.actor?.055*q.twist+.055*reach:0,runLean=p.active&&!p.actor?.05*Math.abs(gait):0;
  const pelvis=[.035*reach+shift+(p.active&&!p.actor?.036*gait:0),.80-crouch+(p.bob||0)+jump-.10*landing,.10*reach-(overhead?.045*load:0)];
  const torso=[pelvis[0]+q.twist*.08,pelvis[1]+.32-.02*landing,.065+crouch*.36+.10*reach+runLean+(overhead?.04*load:0)];
  const yaw=q.twist||0,rotate=v=>[v[0]*Math.cos(yaw)+v[2]*Math.sin(yaw),v[1],v[2]*Math.cos(yaw)-v[0]*Math.sin(yaw)];
  const shoulder=k=>add(torso,rotate([k*.225,.15+k*q.twist*.047,0]));
  const legs=[-1,1].map(k=>{
    const hip=add(pelvis,[k*.13,0,0]),lift=Math.max(0,k*gait)*.115;
    const foot=[k*(.31+Math.max(0,reach)*.055),.12+lift+jump*.94,k*.09+k*gait*step+(k===1?reach*.65:-reach*.16)];
    const leg=solve(hip,foot,.385,.37,[k*.38,-.12,.96]);return {hip,knee:leg.joint,ankle:leg.end,k};
  });
  const upper=torso[1]-1.14,adjust=v=>[v[0]+torso[0],v[1]+upper*.42+jump*.58,v[2]+torso[2]-.065];
  const arms=[-1,1].map(k=>{
    const a=shoulder(k),desired=adjust(k===1?q.hand:q.off);
    if(p.active&&!p.actor)desired[2]-=k*gait*.15;
    const arm=solve(a,desired,.303,.295,[k*.95,-.32,-.25]);return {shoulder:a,elbow:arm.joint,hand:arm.end,k};
  });
  const neck=add(torso,[q.twist*.025,.25,.015+reach*.035]),head=add(neck,[-q.twist*.014,.30,.008+reach*.035]);
  return {pelvis,torso,neck,head,legs,arms,racket:norm(q.racket),twist:yaw,jump};
 }
 // Only the rendered 3D route is offset to the actual string-bed contact;
 // saved coordinates and 2D tactical routes remain unchanged.
 function visualRoute(route,shot,index,duration=1){
  if(!route?.a||!route?.b||!route?.c)return route;
  const p=motion(index,null,null,contactPhase(shot),shot,String(index),duration,route),s=skeleton(p),local=add(s.arms[1].hand,mul(s.racket,.485)),f=p.facing,r=[f[2],0,-f[0]];
  const offset=[(r[0]*local[0]+f[0]*local[2])/13.4,(r[2]*local[0]+f[2]*local[2])/6.1];
  return {...route,a:add(route.a,offset),c:add(route.c,mul(offset,.5)),startHeight:local[1]};
 }
 return {motion,skeleton,solve,contactPhase,flightProgress,travelProgress,visualRoute,defaultFacing,ready,clamp,add,sub,mul,dot,cross,norm,len,lerp};
})();
if(typeof module!=='undefined')module.exports=ClayRig;
