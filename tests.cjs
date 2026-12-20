'use strict';
const assert=require('node:assert/strict'),M=require('./model.js');
let passed=0;function test(name,fn){fn();console.log('PASS',name);passed++;}
const first={board:{...M.fresh(),ball:[.2,.2]},...M.meta()},second={board:{...M.fresh(),ball:[.8,.8]},...M.meta({shot:'smash',duration:.55})};
const base={state:first.board,steps:[first,second],selectedStep:1,editor:second,names:['Tan','A2','B1','B2'],rallyTitle:'QA'};
test('validates and preserves names, draft and version',()=>{const v=M.normalize({...base,projectChanged:true,dirty:true,mode:'next'});assert.equal(v.version,3);assert.equal(v.names[0],'Tan');assert.equal(v.mode,'next');assert.equal(v.dirty,true);assert.equal(v.projectChanged,true);});
test('v2 migration reads board names and board snapshots',()=>{const v=M.normalize({...base,names:undefined,state:{...base.state,names:['Old','A2','B1','B2']}});assert.equal(v.names[0],'Old');assert.equal(v.steps.length,2);});
test('reject invalid board and step limits',()=>{assert.throws(()=>M.normalize({state:{p:[1,2]}}));assert.throws(()=>M.normalize({...base,steps:Array(101).fill(first)}));});
test('bounds coordinates and duration',()=>{assert.deepEqual(M.board({...first.board,ball:[2,-1]}).ball,[1,0]);assert.equal(M.meta({duration:99}).duration,10);assert.equal(M.meta({duration:-1}).duration,.65);assert.equal(M.meta({shot:'__proto__'}).shot,'serve');});
test('interpolates at exact requested time',()=>{const f=M.interpolate([first,second],.275);assert.equal(f.i,1);assert.equal(f.t,.275);assert.ok(f.state.ball[0]>.2&&f.state.ball[0]<.8);assert.deepEqual(M.interpolate([first,second],.55).state.ball,[.8,.8]);});
test('shot endpoint selected actor is consistent',()=>{const r=M.shotRoute(first.board,second.board,M.meta({striker:'0',receiver:'3',contact:'player',target:'player',trajectory:'straight'}));assert.deepEqual(r.a,first.board.p[0]);assert.deepEqual(r.b,second.board.p[3]);});
test('reorder cannot move initial position',()=>{const st=[first,second,{...second,note:'third'}];assert.equal(M.reorder(st,0,2),false);assert.equal(M.reorder(st,2,1),true);assert.equal(st[1].note,'third');assert.deepEqual(M.times(st),[0,.55,1.1]);});
test('snapshot cloning does not mutate source',()=>{const v=M.normalize(base);v.state.p[0][0]=.99;assert.notEqual(base.state.p[0][0],.99);});
console.log(passed+' model tests passed');
const C=require('./court3d.js');
test('perspective projection and inverse ground mapping agree across 360°',()=>{for(const yaw of [-180,-90,-18,0,90,179])for(const elev of [25,40,75]){const camera=C.camera(900,580,yaw,elev);for(const p of [[0,0],[1,1],[.2,.75],[.5,.5]]){const screen=camera.project(C.world(p)),mapped=camera.ground(screen[0],screen[1]);assert.ok(Math.abs(p[0]-mapped[0])<1e-9&&Math.abs(p[1]-mapped[1])<1e-9);}}});
test('shot heights distinguish clear, smash and net shots',()=>{assert.ok(C.height('clear',.5)>C.height('smash',.5));assert.ok(C.height('smash',0)>C.height('smash',1));assert.ok(C.height('lift',.5)>C.height('net',.5));});
test('playback reports flight fraction for 3D animation',()=>{const frame=M.interpolate([first,second],.275);assert.ok(frame.flightT>0&&frame.flightT<1);assert.equal(M.interpolate([first,second],.55).flightT,1);});
console.log(passed+' total model and camera tests passed');
test('vertical orientation is a reversible view of tactical coordinates',()=>{for(const p of [[0,0],[1,1],[.2,.8],[.5,.5]]){const v=M.orient(p,'vertical');assert.ok(Math.abs(v[0]-(1-p[1]))<1e-9);assert.ok(M.unorient(v,'vertical').every((n,i)=>Math.abs(n-p[i])<1e-9));}assert.deepEqual(M.orient([.2,.8],'horizontal'),[.2,.8]);});
test('player identity and court orientation survive storage normalization',()=>{const photo='data:image/jpeg;base64,AAAA';const d=M.normalize({...base,photos:[photo,null,null,null],orientation:'vertical'});assert.deepEqual(d.photos,[photo,null,null,null]);assert.equal(d.orientation,'vertical');assert.deepEqual(d.steps[0].board.p,base.steps[0].board.p);assert.equal(M.normalize(base).orientation,'horizontal');assert.deepEqual(M.normalize(base).photos,[null,null,null,null]);});
test('imported photos reject URLs, SVG and overlarge payloads',()=>{assert.equal(M.validPhoto('https://example.com/portrait.png'),null);assert.equal(M.validPhoto('data:image/svg+xml;base64,AAAA'),null);assert.equal(M.validPhoto('data:image/jpeg;base64,'+'A'.repeat(80000)),null);});
console.log(passed+' total tests including orientation and portraits passed');
const Clay=require('./clay-player.js');
test('clay avatar choice is editable, serialized and backward compatible',()=>{assert.deepEqual(M.normalize(base).avatars,M.defaultAvatars());assert.deepEqual(M.normalize({...base,avatars:['female','male','invalid','female']}).avatars,['female','male','male','female']);});
test('clay motion follows travel direction and returns to neutral at endpoints',()=>{const m=Clay.motion(0,[.3,.3],[.3,.8],.35);assert.ok(m.active&&m.facing[2]>.99);assert.ok(Number.isFinite(m.gait));assert.equal(Clay.motion(0,[.3,.3],[.3,.8],1).active,false);});
test('only a smash striker jumps and swings; no residual jump at shot end',()=>{const a=Clay.motion(0,[.3,.3],[.3,.3],.23,'smash','0'),b=Clay.motion(1,[.3,.3],[.3,.3],.23,'smash','0');assert.ok(a.jump>.2&&a.swing>.2);assert.equal(b.jump,0);assert.equal(b.swing,0);assert.ok(Math.abs(Clay.motion(0,[.3,.3],[.3,.3],1,'smash','0').jump)<1e-8);});
console.log(passed+' total tests including clay character settings and animation passed');
const Rig=require('./clay-rig.js');
test('each of 22 shot styles has a different key contact or follow-through posture',()=>{
 const poses=Object.keys(M.SHOTS).map(shot=>Rig.motion(0,[.3,.4],[.3,.4],Rig.contactPhase(shot),shot,'0').pose);
 assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,22);
});
test('fixed-length limb joints stay valid through shot and movement cycles',()=>{
 for(const shot of Object.keys(M.SHOTS))for(let j=0;j<=20;j++)for(const i of [0,1]){
  const p=Rig.motion(i,[.25,.25],[.42,.65],j/20,shot,'0',1,null,'1'),s=Rig.skeleton(p);
  for(const l of s.legs){assert.ok(Math.abs(Rig.len(Rig.sub(l.hip,l.knee))-.385)<1e-6);assert.ok(Math.abs(Rig.len(Rig.sub(l.knee,l.ankle))-.37)<1e-6);}
  for(const a of s.arms){assert.ok(Math.abs(Rig.len(Rig.sub(a.shoulder,a.elbow))-.303)<1e-6);assert.ok(Math.abs(Rig.len(Rig.sub(a.elbow,a.hand))-.295)<1e-6);}
  assert.ok(s.racket.every(Number.isFinite));
 }
});
test('preparation holds the selected striker and shuttle until contact; preserves endpoints',()=>{
 const a={...first},b={...second,striker:'0',contact:'player',shot:'smash',duration:1,board:{...second.board,p:[[.46,.28],...second.board.p.slice(1)]}};
 const prep=M.interpolate([a,b],.12),contact=M.interpolate([a,b],Rig.contactPhase('smash')),end=M.interpolate([a,b],1);
 assert.equal(prep.flightT,0);assert.equal(contact.flightT,0);assert.deepEqual(prep.state.p[0],a.board.p[0]);assert.deepEqual(end.state.p,b.board.p);assert.equal(end.flightT,1);
});
test('smash is a bounded jump, clear/drop remain grounded, actors return to ready',()=>{
 const p=Rig.motion(0,null,null,.29,'smash','0');assert.ok(p.jump>.2);
 for(const shot of ['clear','drop','net','serve','drive','block','lift'])assert.equal(Rig.motion(0,null,null,.29,shot,'0').jump,0);
 for(const shot of Object.keys(M.SHOTS)){const p=Rig.motion(0,null,null,1,shot,'0');assert.ok(p.jump<1e-9);assert.deepEqual(p.pose.hand,Rig.ready.hand);}
});
global.ClayRig=Rig;const Mesh=require('./clay-mesh.js');
test('original clay meshes have finite, indexed geometry at every tested camera/pose',()=>{
 for(const style of ['male','female'])for(const shot of ['smash','net','drive']){
  const p=Rig.motion(0,null,null,Rig.contactPhase(shot),shot,'0'),m=Mesh.build(Mesh.closeCamera(550,400,25),[0,0,0],'#56adff',0,style,p,true);
  assert.ok(m.verts.length>1000&&m.verts.length/9<65536);assert.ok(m.verts.every(Number.isFinite));assert.ok(m.indices.every(v=>v>=0&&v<m.verts.length/9));assert.ok(m.bounds.every(Number.isFinite));
 }
});
console.log(passed+' total tests including articulated meshes, shot timing, and transitions passed');
test('3D visual racket contact offsets only the rendering route and keeps the tactical endpoint',()=>{
 const route={a:[.22,.4],b:[.82,.62],c:[.52,.5]},copy=M.clone(route);for(const shot of Object.keys(M.SHOTS)){const path=Rig.visualRoute(route,shot,0);assert.notDeepEqual(path.a,route.a);assert.deepEqual(path.b,route.b);assert.ok(path.startHeight>.3&&path.startHeight<3.2);assert.equal(C.height(shot,0,path.startHeight),path.startHeight);}
 assert.deepEqual(route,copy);
});
console.log(passed+' total tests passed');
const Asset=require('./clay-asset.js'),fs=require('node:fs'),path=require('node:path');
const readAsset=name=>{const b=fs.readFileSync(path.join(__dirname,name));return Asset.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
test('four original Blender GLBs contain skin weights, 16 bones and 10 named animations',()=>{
 for(const style of ['male','female'])for(const level of ['court','studio']){
  const a=readAsset('softclay-'+style+'-'+level+'.glb');assert.equal(a.skinJoints.length,16);
  assert.deepEqual(a.clipNames.slice().sort(),['block','clear','drive','drop','lift','net','ready','run','serve','smash']);assert.ok(a.count>3000&&a.count<65536);
  assert.ok(a.positions.every(Number.isFinite)&&a.normals.every(Number.isFinite));assert.ok(a.indices.every(i=>i<a.count));
  for(let i=0;i<a.count;i++){const x=i*4;assert.ok(Math.abs(a.weights[x]+a.weights[x+1]+a.weights[x+2]+a.weights[x+3]-1)<1e-4);}
 }
});
test('Blender rest transforms agree with the GLB inverse bind matrices',()=>{
 const a=readAsset('softclay-male-court.glb'),m=Asset.skinMatrices(a,Rig.motion(0));
 for(const bone of m)for(let j=0;j<16;j++)assert.ok(Math.abs(bone[j]-([0,5,10,15].includes(j)?1:0))<1e-3);
});
test('each real GLB clip produces distinct finite skinning and returns to ready',()=>{
 const a=readAsset('softclay-male-court.glb'),rest=Asset.skinMatrices(a,Rig.motion(0));
 for(const shot of Object.keys(M.SHOTS)){
  const mid=Asset.skinMatrices(a,Rig.motion(0,null,null,Rig.contactPhase(shot),shot,'0')),end=Asset.skinMatrices(a,Rig.motion(0,null,null,1,shot,'0'));
  assert.ok(mid.some((m,i)=>m.some((v,j)=>Math.abs(v-rest[i][j])>.05)));for(const mat of mid)assert.ok(mat.every(Number.isFinite));
  for(let i=0;i<end.length;i++)for(let j=0;j<16;j++)assert.ok(Math.abs(end[i][j]-rest[i][j])<.002);
 }
});
test('GLB court and studio variants share motion and project a finite model at all camera angles',()=>{
 for(const style of ['male','female']){
 const low=readAsset('softclay-'+style+'-court.glb'),high=readAsset('softclay-'+style+'-studio.glb');assert.ok(high.count>low.count*2);
 const p=Rig.motion(0,null,null,.29,'smash','0');
 for(const yaw of [-180,-70,0,70,180]){const cam=C.camera(900,600,yaw,40),g=Asset.projectAsset(low,cam,[0,0,0],'#56adff',p);assert.ok(g.verts.every(Number.isFinite));assert.ok(g.bounds[2]>g.bounds[0]&&g.bounds[3]>g.bounds[1]);}
 }
});
console.log(passed+' total tests including original GLB assets and skin animation passed');
// Synthetic pose fixture tests. These are mathematical test joints, NEVER real athlete motion.
const Capture=require('./clay-capture.js');
function captureFixture(){
 const frames=Array.from({length:21},(_,i)=>{
  const t=i/20,raise=Math.sin(Math.PI*t),P=Array.from({length:33},()=>[0,-1.5,.05,1]),set=(i,x,y,z=0)=>P[i]=[x,-y,z,1];
  set(23,-.14,.82);set(24,.14,.82);set(11,-.23,1.38,.04);set(12,.23,1.38,.04);set(7,-.09,1.65,.07);set(8,.09,1.65,.07);
  set(13,-.41,1.16,.1);set(15,-.37,1.04,.3);set(19,-.36,1.06,.45);set(17,-.38,1.03,.46);
  set(14,.4,1.15+.40*raise,.14);set(16,.41,1.13+.75*raise,.38);set(20,.42,1.16+.82*raise,.50);set(18,.40,1.15+.82*raise,.50);
  for(const [x,k,a,b,c,d,e] of [[-.25,-1,25,27,29,31,23],[.25,1,26,28,30,32,24]]){set(a,x,.44,.14*k);set(b,x,.1,.12*k);set(c,x,.05,.1*k);set(d,x,.05,.3+.12*k);}
  return {t,landmarks:P};
 });
 return {version:1,source:'mediapipe-world',shot:'smash',duration:1,hand:'right',contact:.5,frames};
}
test('capture validates schema, rejects bad or sparse landmark data',()=>{
 const f=captureFixture();assert.equal(Capture.prepare(f).quality,100);
 assert.throws(()=>Capture.prepare({...f,frames:f.frames.slice(0,3)}));assert.throws(()=>Capture.prepare({...f,shot:'__proto__'}));
 const missed=structuredClone(f);missed.frames.forEach(p=>p.landmarks.forEach(x=>x[3]=0));assert.throws(()=>Capture.prepare(missed));
});
test('captured pose uses fixed limb lengths, stable ground contact and distinct overhead motion',()=>{
 const p=Capture.prepare(captureFixture()),a=Capture.sample(p,0),b=Capture.sample(p,.5);
 assert.ok(b.arms[1].hand[1]>a.arms[1].hand[1]+.3);
 for(const s of [a,b,Capture.sample(p,1)]){
  assert.ok(Math.abs(Math.min(...s.legs.map(l=>l.ankle[1]))-.12)<1e-6);
  for(const l of s.legs){assert.ok(Math.abs(Rig.len(Rig.sub(l.hip,l.knee))-.385)<1e-6);assert.ok(Math.abs(Rig.len(Rig.sub(l.knee,l.ankle))-.37)<1e-6);}
  for(const arm of s.arms){assert.ok(Math.abs(Rig.len(Rig.sub(arm.shoulder,arm.elbow))-.303)<1e-6);assert.ok(Math.abs(Rig.len(Rig.sub(arm.elbow,arm.hand))-.295)<1e-6);}
 }
 const left=Capture.prepare({...captureFixture(),hand:'left'});assert.ok(Capture.sample(left,.5).arms[0].hand[1]>Capture.sample(left,0).arms[0].hand[1]+.3);
});
test('contact retiming preserves start, impact and endpoint',()=>{assert.equal(Capture.mapPhase(0,.6,.29),0);assert.equal(Capture.mapPhase(.29,.6,.29),.6);assert.equal(Capture.mapPhase(1,.6,.29),1);});
test('retargeted pose drives all four GLBs and has finite skinning',()=>{
 const p=Capture.prepare(captureFixture()),capture=Capture.sample(p,.5);
 for(const style of ['male','female'])for(const level of ['court','studio']){
  const a=readAsset('softclay-'+style+'-'+level+'.glb'),motion={...Rig.motion(0),capture,capturePreview:true},m=Asset.skinMatrices(a,motion),d=Asset.capturedPose(a,capture);
  assert.ok(m.every(x=>x.every(Number.isFinite)));
  const i=a.nodeNames.indexOf('hand.R');assert.deepEqual(d[i].translation,capture.arms[1].hand);
  assert.ok(d[i].rotation.every(Number.isFinite));
  const g=Asset.projectAsset(a,Mesh.closeCamera(600,400),[0,0,0],'#56adff',motion);assert.ok(g.verts.every(Number.isFinite)&&g.bounds.every(Number.isFinite));
 }
});
test('saved capture can enable/disable board motion without changing tactical coordinates',()=>{
 const store=new Map();global.localStorage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)||null};global.ClayCapture=Capture;
 const p=Capture.prepare(captureFixture()),route={a:[.3,.3],b:[.7,.6],c:[.5,.5]};Capture.commit('smash',p,true);
 const a=Rig.motion(0,null,null,.29,'smash','0',1,route),b=Rig.motion(1,null,null,.29,'smash','0',1,route);
 assert.ok(a.capture);assert.equal(a.jump,0);assert.equal(b.capture,null);assert.deepEqual(Rig.visualRoute(route,'smash',0).b,route.b);
 Capture.commit('smash',p,false);assert.equal(Rig.motion(0,null,null,.29,'smash','0').capture,null);
 Capture.remove('smash');assert.equal(Capture.get('smash'),null);delete global.localStorage;delete global.ClayCapture;
});
console.log(passed+' total tests including motion capture retargeting and activation passed');
const Catalogue=require('./shots.js');
test('V3.7 contains 22 unique techniques in four nonempty groups',()=>{
 assert.equal(Object.keys(Catalogue.shots).length,22);assert.equal(Catalogue.groups.length,4);
 assert.deepEqual(Catalogue.groups.map(([g])=>Object.values(M.SHOTS).filter(s=>s.group===g).length),[6,6,6,4]);
 for(const id of Object.keys(M.SHOTS)){assert.equal(M.meta({shot:id}).shot,id);assert.ok(M.SHOTS[id].duration>=.2);}
});
test('suggestion inherits the previous receiver, targets the opposing team and leaves positions unchanged',()=>{
 const b=M.fresh();b.ball=[.78,.69];const orig=M.clone(b);
 for(const shot of Object.keys(M.SHOTS))for(const striker of ['0','1','2','3']){
  const n=M.suggestNext(b,{receiver:striker},shot,'cross');assert.equal(n.editor.striker,striker);
  assert.notEqual(Number(n.editor.receiver)<2,Number(striker)<2);assert.equal(n.ball[0]>.5,Number(striker)<2);
  assert.equal(n.editor.duration,M.SHOTS[shot].duration);assert.deepEqual(b,orig);
  assert.ok(Math.abs(n.ball[1]-(1-b.p[striker][1]))<.001);
 }
});
test('new shot and backhand survive V3 document migration and export',()=>{
 const d=M.normalize({...base,steps:[first,{...second,shot:'net_spin',stroke:'backhand'}]});assert.equal(d.steps[1].shot,'net_spin');assert.equal(d.steps[1].stroke,'backhand');assert.equal(d.steps[0].stroke,'forehand');
});
test('new authored techniques and forehand/backhand yield finite, distinct skin transforms',()=>{
 const a=readAsset('softclay-female-court.glb');const poses=[];
 for(const shot of Object.keys(M.SHOTS)){const t=Rig.contactPhase(shot),f=Asset.skinMatrices(a,Rig.motion(0,null,null,t,shot,'0')),b=Asset.skinMatrices(a,Rig.motion(0,null,null,t,shot,'0',1,null,'','backhand'));assert.ok(b.every(m=>m.every(Number.isFinite)));assert.ok(b.some((mat,i)=>mat.some((v,j)=>Math.abs(v-f[i][j])>.04)));poses.push(JSON.stringify(f));}
 assert.equal(new Set(poses).size,22);
});
test('new techniques accept per-technique pose clips',()=>{for(const shot of Object.keys(M.SHOTS))assert.equal(Capture.prepare({...captureFixture(),shot}).clip.shot,shot);});
console.log(passed+' total tests for CourtLab V3.7 passed');

const Tactics=require('./tactics.js');
test('coverage grid is bounded and assigns each cell to its own team',()=>{
 const grid=Tactics.coverage(M.fresh());
 assert.equal(grid.length,112);for(const g of grid){const [x,y,w,h]=g.rect;assert.ok(x>=0&&y>=0&&x+w<=1.000001&&y+h<=1.000001);assert.equal(g.player<2,x<.5);assert.equal(typeof g.gap,'boolean');}
 assert.ok(grid.some(g=>g.gap)&&grid.some(g=>!g.gap));
});
test('smart target stays on opponent court with valid receiver and shot-appropriate depth',()=>{
 const state=M.fresh(),before=M.clone(state);
 for(const shot of Object.keys(M.SHOTS))for(let i=0;i<4;i++){const x=Tactics.smartTarget(state,i,shot);assert.equal(x.point[0]>.5,i<2);assert.notEqual(Number(x.receiver)<2,i<2);assert.ok(x.point.every(v=>v>.02&&v<.98));assert.ok(Math.abs(Math.abs(x.point[0]-.5)-M.SHOTS[shot].depth)<=.091);}
 assert.deepEqual(state,before);
});
test('zoom and pan limits avoid showing blank edges',()=>{
 assert.deepEqual(Tactics.panBounds(320,640,1,20,-30),[0,0]);assert.deepEqual(Tactics.panBounds(320,640,2,500,-800),[160,-320]);assert.deepEqual(Tactics.panBounds(320,640,2,12,-12),[12,-12]);
});
test('3D quality tiers choose bounded pixel densities and mesh fallback',()=>{
 assert.deepEqual(Tactics.quality('eco',3),{dpr:1,mesh:false});assert.deepEqual(Tactics.quality('balanced',3),{dpr:1.5,mesh:true});assert.deepEqual(Tactics.quality('detail',3),{dpr:2,mesh:true});
});
test('V3.8.1 service worker manifest covers all local script and stylesheet URLs',()=>{
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8'),manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.webmanifest'),'utf8'));
 for(const match of html.matchAll(/(?:src|href)="([^"]+\?v=3\.8\.1)"/g)){assert.ok(sw.includes("'"+match[1]+"'"),match[1]);assert.ok(fs.existsSync(path.join(__dirname,match[1].split('?')[0])));}
 assert.equal(manifest.scope,'./');for(const icon of manifest.icons)assert.ok(fs.existsSync(path.join(__dirname,icon.src)));
});
test('persistent shot dock is not restricted to mobile or board intersection',()=>{
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),app=fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'style.css'),'utf8');
 assert.match(html,/id="mobile-shot">\+ Thêm cú đánh/);assert.match(app, /mobile-shot'\)\.onclick=\(\)=>commitStep\(true\)/);
 assert.doesNotMatch(app,/IntersectionObserver.*mobile-action/);assert.match(css,/\.boardpanel \.shot-dock\{display:flex;position:fixed/);
});
console.log(passed+' total tests for CourtLab V3.8.1 passed');
