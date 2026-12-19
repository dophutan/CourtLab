// Regenerate deterministic 30 fps source keyframes for the original Blender GLB assets.
const fs=require('node:fs'),path=require('node:path'),R=require('./clay-rig.js');
const get=p=>({...R.skeleton(p),gait:p.gait||0,phase:p.phase||0,active:p.active||false,actor:p.actor||false,shot:p.shot,pose:p.pose});
const data={ready:get(R.motion(0)),clips:{}};
for(const shot of ['serve','clear','lift','smash','drop','drive','net','block']){
 data.clips[shot]=Array.from({length:43},(_,i)=>get(R.motion(0,null,null,i/42,shot,'0',1,null)));
}
data.clips.run=Array.from({length:33},(_,i)=>{const t=i/32,gait=Math.sin(Math.PI*2*t);return get({...R.motion(0),gait,stepAmount:.27,bob:.035*Math.abs(gait),active:true,phase:t});});
data.clips.ready=Array.from({length:25},(_,i)=>get({...R.motion(0),bob:.012*Math.sin(Math.PI*2*i/24),phase:i/24}));
fs.writeFileSync(path.join(__dirname,'studio-poses.json'),JSON.stringify(data));
