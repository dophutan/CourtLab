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
 const catalog=(typeof CourtShots!=='undefined'?CourtShots:require('./shots.js')).shots;
 const defaultFacing=i=>norm([i<2?1:-1,0,.28]);
 const contactPhase=shot=>catalog[shot]?.contact||.23;
 function flightProgress(shot,u){let t=clamp((u-contactPhase(shot))/(1-contactPhase(shot)));return t**(catalog[shot]?.power||1);}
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
 // Additional named techniques use their own key targets; still illustrative.
 Object.assign(shots,{
  net_pull:[key([.43,1.13,.24],[.75,.2,.62],-.19,[-.35,1.08,.17],.27,.14),key([.13,1.06,.66],[-.48,.10,.87],.22,[-.42,.95,-.15],.58,.23),key([-.13,1.08,.49],[-.85,.12,.52],.38,[-.38,1.03,-.13],.44,.17)],
  net_spin:[key([.33,1.13,.43],[.24,.17,.94],-.08,[-.31,1.04,.19],.32,.19),key([.22,1.09,.67],[-.26,.52,.81],.06,[-.41,.94,-.15],.58,.25),key([.17,1.18,.59],[-.70,.38,.60],.15,[-.38,.95,-.1],.47,.20)],
  net_cross:[key([.44,1.12,.38],[.25,.28,.9],-.21,[-.36,1.07,.16],.25,.13),key([.16,1.13,.68],[-.78,.26,.56],.28,[-.40,.93,-.16],.60,.23),key([-.20,1.18,.48],[-.95,.10,.3],.45,[-.34,1.01,-.17],.44,.16)],
  net_kill:[key([.39,1.53,.40],[.05,.93,.33],-.1,[-.34,1.15,.25],.24,.06),key([.32,1.58,.65],[.02,.48,.87],.14,[-.42,1.06,-.1],.50,.10),key([.27,1.19,.59],[-.12,-.68,.72],.30,[-.39,.97,-.13],.42,.16)],
  net_push:[key([.35,1.19,.25],[.16,.31,.94],-.04,[-.31,1.13,.24],.19,.10),key([.37,1.29,.69],[.12,.14,.98],.12,[-.39,1,-.16],.48,.16),key([.33,1.32,.72],[.08,.42,.91],.20,[-.41,1.00,-.17],.34,.11)],
  lob:[key([.40,.69,-.16],[.09,-.91,-.41],-.27,[-.39,1.12,.28],.28,.25),key([.31,.89,.49],[.08,.29,.95],.18,[-.39,1.02,-.12],.43,.20),key([.19,1.68,.43],[-.15,.96,.22],.34,[-.38,1.13,-.16],.25,.07)],
  counter:[key([.29,1.33,.19],[.21,.76,.63],-.27,[-.36,1.12,.23],.03,.11),key([.40,1.40,.54],[.78,.11,.61],.19,[-.35,1.04,-.08],.21,.10),key([.05,1.26,.60],[-.64,.35,.69],.34,[-.41,1.01,-.18],.22,.08)],
  brush:[key([.42,1.06,.08],[.52,-.30,-.80],-.28,[-.41,1.10,.22],.10,.18),key([.23,1.13,.61],[-.53,.32,.78],.23,[-.42,1,-.14],.34,.20),key([-.09,1.32,.52],[-.75,.43,.50],.39,[-.38,.98,-.16],.27,.12)],
  slice:[key([.46,1.77,-.19],[.34,.24,-.91],-.5,[-.23,1.57,.36],-.13,.08),key([.29,1.93,.26],[-.39,.83,.41],.18,[-.37,1.18,.22],.10,.02),key([.03,1.28,.58],[-.68,.08,.73],.40,[-.39,1.04,-.13],.19,.06)],
  jump_smash:[key([.48,1.72,-.30],[.25,.18,-.95],-.56,[-.21,1.67,.35],-.15,.11),key([.40,2.00,.22],[.09,.97,.22],.11,[-.43,1.14,.24],.02,0),key([-.25,1.02,.54],[-.66,-.64,.39],.58,[-.42,1.03,-.14],.28,.10)],
  half_smash:[key([.36,1.68,-.15],[.12,.31,-.94],-.30,[-.24,1.47,.33],-.09,.05),key([.31,1.90,.25],[.08,.91,.40],.10,[-.38,1.22,.19],.08,.02),key([-.03,1.22,.43],[-.43,-.22,.87],.29,[-.38,1.06,-.12],.15,.05)],
  high_serve:[key([.44,.75,-.28],[.12,-.79,-.60],-.40,[-.10,1.07,.44],-.08,.06),key([.25,.91,.45],[.10,.33,.94],.16,[-.13,1.02,.03],.08,.05),key([.09,1.55,.41],[-.15,.96,.23],.42,[-.33,1.03,-.10],.14,.03)],
  flick_serve:[key([.28,.94,.13],[.04,-.50,.85],-.11,[-.15,1.05,.42],.01,.03),key([.27,1.00,.49],[.05,.31,.95],.15,[-.20,1.04,.04],.11,.04),key([.25,1.37,.39],[-.12,.94,.32],.26,[-.36,1.04,-.09],.13,.02)],
  drive_serve:[key([.33,.94,-.18],[.11,-.36,-.93],-.22,[-.13,1.04,.43],.02,.04),key([.31,1.06,.57],[.18,.08,.98],.20,[-.20,1.02,.04],.11,.05),key([.08,1.14,.56],[-.50,.07,.86],.31,[-.32,1.01,-.11],.13,.04)]
 });
 function blend(a,b,t){return {hand:lerp(a.hand,b.hand,t),racket:norm(lerp(a.racket,b.racket,t)),twist:mix(a.twist,b.twist,t),off:lerp(a.off,b.off,t),reach:mix(a.reach,b.reach,t),crouch:mix(a.crouch,b.crouch,t)};}
 function strikingPose(shot,u,stroke='forehand'){const c=contactPhase(shot),raw=shots[shot]||shots.drive,back=k=>({...k,hand:[-.30-k.hand[0]*.28,k.hand[1]-.035,Math.max(.18,k.hand[2])],racket:norm([-k.racket[0]-.12,k.racket[1],Math.max(.12,k.racket[2])]),twist:-k.twist*.75-.12,off:[-.42,k.off[1],-.07]});
 const [load,contact,follow]=stroke==='backhand'?raw.map(back):raw,keys=[[0,ready],[c*.49,load],[c,contact],[Math.min(.72,c+.18),follow],[.84,ready],[1,ready]];for(let i=1;i<keys.length;i++){if(u<=keys[i][0])return blend(keys[i-1][1],keys[i][1],smooth((u-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));}return ready;}
 function motion(i,from,to,t=0,shot='drive',striker='',duration=1,route=null,receiver='',stroke='forehand'){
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
  const jump=actor&&['smash','jump_smash'].includes(shot)?(shot==='jump_smash'?.48:.31)*Math.sin(Math.PI*clamp((u-.08)/.43))**2:0;
  const pose=actor?strikingPose(shot,u,stroke):ready;
  const swing=actor?Math.sin(Math.PI*clamp(u/.64)):0;
  const capture=actor&&typeof ClayCapture!=='undefined'?ClayCapture.forMotion(shot,u,contactPhase(shot)):null;
  return {facing,active,gait,travel,capture,cycle:(travel*cycles)%1,stepAmount,bob,jump:capture?0:jump,swing,shot,stroke,actor,receive,pose,phase:u,duration};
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
  const u=p.phase||0,overhead=catalog[p.shot]?.group==='rear',landing=p.actor&&['smash','jump_smash'].includes(p.shot)?Math.sin(Math.PI*clamp((u-.46)/.22))**2:0;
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
 function visualRoute(route,shot,index,duration=1,stroke='forehand'){
  if(!route?.a||!route?.b||!route?.c)return route;
  const p=motion(index,null,null,contactPhase(shot),shot,String(index),duration,route,'',stroke),s=skeleton(p),local=add(s.arms[1].hand,mul(s.racket,.485)),f=p.facing,r=[f[2],0,-f[0]];
  const offset=[(r[0]*local[0]+f[0]*local[2])/13.4,(r[2]*local[0]+f[2]*local[2])/6.1];
  return {...route,a:add(route.a,offset),c:add(route.c,mul(offset,.5)),startHeight:local[1]};
 }
 function animationSkeleton(p){const s=skeleton(p);if(p.capture)return s;return {...s,headUp:norm(sub(s.head,s.neck)),hipYaw:s.twist*.45,arms:s.arms.map(a=>({...a,handDir:norm(sub(a.hand,a.elbow))})),feet:s.legs.map(l=>norm([l.k*.025,.16*s.jump+(Math.max(0,(p.gait||0)*l.k)*.20)+.08*Math.max(0,p.pose?.reach||0)*(l.k===1?1:-.35)-.015,.23]))};}
 return {motion,skeleton,animationSkeleton,solve,contactPhase,flightProgress,travelProgress,visualRoute,defaultFacing,ready,clamp,add,sub,mul,dot,cross,norm,len,lerp};
})();
if(typeof module!=='undefined')module.exports=ClayRig;
