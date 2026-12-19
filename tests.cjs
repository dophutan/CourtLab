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
