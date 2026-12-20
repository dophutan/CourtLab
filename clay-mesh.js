'use strict';
// Original soft-clay meshes. Real WebGL depth testing, continuous curved surfaces,
// smooth normals, diffuse clay lighting and a transparent compositing layer.
// If WebGL is unavailable Court3D retains the original Canvas renderer.
const ClayMesh=(()=>{
 const {add,sub,mul,dot,cross,norm,len,lerp,clamp,skeleton}=ClayRig,UP=[0,1,0],PI=Math.PI;
 const hex=s=>{const v=s.replace('#','');return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255);};
 const shade=(c,k)=>c.map(v=>clamp(v*k));const warm='#efb48b',skin='#f2bd96',skinShadow='#de9c79',hair='#654031',hairLight='#80523c',cream='#f8f4e9',sock='#e9e9e3',sole='#cfd7d7';
 let gl,canvas,program,vbo,ibo,loc,unavailable=false;
 function compile(g,kind,code){const s=g.createShader(kind);g.shaderSource(s,code);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;}
 function init(){
  if(unavailable)return false;if(gl)return !gl.isContextLost();
  try{
   canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
   gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
   if(!gl)throw Error('WebGL unavailable');
   const vs=compile(gl,gl.VERTEX_SHADER,`
    attribute vec3 aPosition;attribute vec3 aNormal;attribute vec3 aColor;
    uniform vec4 uCrop;uniform vec3 uView;
    varying vec3 n;varying vec3 col;varying vec3 view;
    void main(){float d=aPosition.z;vec2 screen=(aPosition.xy-uCrop.xy)/uCrop.zw;
      gl_Position=vec4((screen.x*2.0-1.0)*d,(1.0-screen.y*2.0)*d,1.002002*d-.2002002,d);
      n=aNormal;col=aColor;view=uView;}
   `);
   const fs=compile(gl,gl.FRAGMENT_SHADER,`
    precision mediump float;varying vec3 n;varying vec3 col;varying vec3 view;
    void main(){vec3 N=normalize(n);vec3 L=normalize(vec3(-.52,.92,.65));
      float diffuse=max(dot(N,L),0.0);float hemi=.48+.20*(N.y*.5+.5);
      float fill=.10*max(dot(N,normalize(vec3(.75,.25,-.85))),0.0);
      vec3 H=normalize(L+normalize(view));float spec=pow(max(dot(N,H),0.0),22.0)*.105;
      float rim=pow(1.0-max(dot(N,normalize(view)),0.0),2.7)*.06;
      vec3 rgb=col*(hemi+diffuse*.43+fill)+vec3(1.0,.91,.80)*(spec+rim);
      gl_FragColor=vec4(clamp(rgb,0.0,1.0),1.0);}
   `);
   program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   gl.deleteShader(vs);gl.deleteShader(fs);vbo=gl.createBuffer();ibo=gl.createBuffer();
   loc={pos:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal'),color:gl.getAttribLocation(program,'aColor'),crop:gl.getUniformLocation(program,'uCrop'),view:gl.getUniformLocation(program,'uView')};
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable=true;gl=null;});
   canvas.addEventListener('webglcontextrestored',()=>{unavailable=false;gl=null;});
   return true;
  }catch(e){unavailable=true;gl=null;return false;}
 }
 // Render a model as one indexed triangle batch. Coordinate conversion uses the
 // court's exact camera; local UV profiles remain smooth at every viewing angle.
 function build(cam,base,color,index,style,p,detail=false){
  const P=cam.project,f=p.facing||ClayRig.defaultFacing(index),r=[f[2],0,-f[0]],verts=[],indices=[],bounds=[Infinity,Infinity,-Infinity,-Infinity];
  const project=v=>P([base[0]+r[0]*v[0]+f[0]*v[2],base[1]+v[1],base[2]+r[2]*v[0]+f[2]*v[2]]);
  const worldNormal=v=>[r[0]*v[0]+f[0]*v[2],v[1],r[2]*v[0]+f[2]*v[2]];
  const push=(v,n,col)=>{const s=project(v),nn=worldNormal(n);bounds[0]=Math.min(bounds[0],s[0]);bounds[1]=Math.min(bounds[1],s[1]);bounds[2]=Math.max(bounds[2],s[0]);bounds[3]=Math.max(bounds[3],s[1]);verts.push(s[0],s[1],s[2],...nn,...col);};
  const grid=(rows,cols,sample)=>{const start=verts.length/9;for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const {v,n,col}=sample(i/rows,j/cols,i,j);push(v,n,col);}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=start+i*(cols+1)+j;indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}};
  const palette=hex(color),shirt=shade(palette,.83),accent=shade(palette,.60),shirtLight=palette;
  const axisY=(a,b)=>{const y=norm(sub(b,a)),x=norm(cross(y,Math.abs(y[2])>.93?[1,0,0]:[0,0,1])),z=norm(cross(x,y));return [x,y,z];};
  const unit=[[1,0,0],UP,[0,0,1]];
  function ell(center,scale,material,axes=unit,quality=0,power=1){
   const col=typeof material==='string'?hex(material):material,rows=quality?Math.max(5,Math.round(quality*(detail?.92:.48))):(detail?9:5),cols=rows*2;
   grid(rows,cols,(t,u)=>{
    const a=t*PI,b=u*PI*2,raw=[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];
    const q=power===1?raw:raw.map(x=>Math.sign(x)*Math.pow(Math.abs(x),power)),a0=q[0]*scale[0],a1=q[1]*scale[1],a2=q[2]*scale[2],n0=raw[0]/scale[0],n1=raw[1]/scale[1],n2=raw[2]/scale[2];const v=[center[0]+axes[0][0]*a0+axes[1][0]*a1+axes[2][0]*a2,center[1]+axes[0][1]*a0+axes[1][1]*a1+axes[2][1]*a2,center[2]+axes[0][2]*a0+axes[1][2]*a1+axes[2][2]*a2];
    const n=norm([axes[0][0]*n0+axes[1][0]*n1+axes[2][0]*n2,axes[0][1]*n0+axes[1][1]*n1+axes[2][1]*n2,axes[0][2]*n0+axes[1][2]*n1+axes[2][2]*n2]);return {v,n,col};
   });
  }
  // Swept rounded tube with Catmull-Rom interpolation and smoothly changing radii.
  function tube(points,radii,material,opts={}){
   const col=typeof material==='string'?hex(material):material,segments=opts.segments?Math.max(2,Math.round(opts.segments*(detail?.75:.48))):(detail?Math.max(5,(points.length-1)*2):Math.max(3,(points.length-1)*2)),sides=opts.sides?Math.max(4,Math.round(opts.sides*(detail?.77:.60))):(detail?9:6);
   function sample(t){const x=clamp(t)*(points.length-1),i=Math.min(points.length-2,Math.floor(x)),u=x-i,p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
    const center=p1.map((v,j)=>.5*((2*v)+(-p0[j]+p2[j])*u+(2*p0[j]-5*v+4*p2[j]-p3[j])*u*u+(-p0[j]+3*v-3*p2[j]+p3[j])*u*u*u));
    const a=Array.isArray(radii[i])?radii[i]:[radii[i],radii[i]],b=Array.isArray(radii[i+1])?radii[i+1]:[radii[i+1],radii[i+1]];return {center,rad:lerp(a,b,u)};
   }
   let cachedT=-1,center,rad,x,z;
   grid(segments,sides,(t,u)=>{if(t!==cachedT){const v=sample(t);center=v.center;rad=v.rad;const tangent=norm(sub(sample(Math.min(1,t+.005)).center,sample(Math.max(0,t-.005)).center)),guide=opts.guide||[0,0,1];x=norm(cross(tangent,Math.abs(dot(tangent,guide))>.96?[1,0,0]:guide));z=norm(cross(x,tangent));cachedT=t;}
    const a=u*PI*2,c=Math.cos(a),s=Math.sin(a),rc=rad[0]*c,rs=rad[1]*s,nc=c/Math.max(rad[0],.002),ns=s/Math.max(rad[1],.002);return {v:[center[0]+x[0]*rc+z[0]*rs,center[1]+x[1]*rc+z[1]*rs,center[2]+x[2]*rc+z[2]*rs],n:norm([x[0]*nc+z[0]*ns,x[1]*nc+z[1]*ns,x[2]*nc+z[2]*ns]),col};
   });
  }
  function between(a,b,width,depth,material){ell(mul(add(a,b),.5),[width,len(sub(b,a))*.5+width*.42,depth],material,axisY(a,b));}
  function line(points,rad,material){tube(points,points.map((_,i)=>i===0||i===points.length-1?rad*.72:rad),material,{sides:6,segments:Math.max(4,points.length*2)});}
  const s=skeleton(p),body=s.torso,hip=s.pelvis,head=s.head;
  const turn=v=>{const a=s.twist;return [v[0]*Math.cos(a)+v[2]*Math.sin(a),v[1],v[2]*Math.cos(a)-v[0]*Math.sin(a)];};
  const B=v=>add(body,turn(v)),H=v=>add(head,v);
  // Tapered sports jersey; smooth continuous silhouette, not overlapping balls.
  tube([B([0,-.29,0]),B([0,-.22,0]),B([0,-.07,.005]),B([0,.10,0]),B([0,.18,0]),B([0,.23,.01])],
   [[.002,.002],[.215,.155],[.223,.164],[.267,.167],[.208,.139],[.075,.068]],shirt,{guide:[0,0,1],segments:detail?20:12,sides:detail?28:16});
  // subtle neckline and curved side accents on the front and back
  line([B([-.10,.211,.105]),B([0,.115,.168]),B([.10,.211,.105])],.018,cream);
  for(const k of [-1,1]){
   line([B([k*.18,.143,.121]),B([k*.195,.055,.145]),B([k*.18,-.10,.151]),B([k*.17,-.205,.121])],.020,shirtLight);
   line([B([k*.09,.20,-.103]),B([k*.18,.152,-.134]),B([k*.218,.11,-.12])],.017,cream);
   line([B([k*.09,.20,.107]),B([k*.18,.152,.13]),B([k*.219,.10,.112])],.017,cream);
  }
  // curved neck, pelvis, and two separately shaped short legs.
  ell(s.neck,[.102,.135,.105],skin);
  ell(add(hip,[0,-.035,0]),[.238,.176,.19],cream,unit,0,.9);
  for(const l of s.legs){
   const {hip:a,knee,ankle,k}=l,hem=lerp(a,knee,.52),skinStart=lerp(a,knee,.43),ankleTop=lerp(knee,ankle,.78),sockBottom=add(ankle,[0,-.015,0]);
   tube([add(a,[0,.06,0]),lerp(a,knee,.22),hem,lerp(a,knee,.59)],[[.105,.105],[.135,.12],[.128,.115],[.119,.106]],cream,{sides:detail?16:12});
   tube([skinStart,lerp(a,knee,.72),knee,lerp(knee,ankle,.24),lerp(knee,ankle,.63),add(ankle,[0,.035,0])],[.111,.104,.097,.101,.086,.065],skin,{sides:detail?16:10});
   tube([ankleTop,lerp(knee,ankle,.88),sockBottom],[.081,.078,.076],sock,{sides:12});
   // small broad court shoes; flattened sole and a tapered, seamless upper.
   const shoe=add(ankle,[0,-.045,.105]),footYaw=k*.12,axes=[[Math.cos(footYaw),0,-Math.sin(footYaw)],UP,[Math.sin(footYaw),0,Math.cos(footYaw)]];
   ell(add(shoe,[0,-.027,0]),[.134,.041,.226],sole,axes,0,.77);
   ell(add(shoe,[0,.021,.01]),[.129,.088,.214],cream,axes,0,.83);
   ell(add(shoe,[0,.063,-.052]),[.108,.097,.122],cream,axes);
   line([add(shoe,[k*.124,.03,-.075]),add(shoe,[k*.127,.041,.045]),add(shoe,[k*.105,.023,.111])],.022,accent);
   for(let j=0;j<3;j++)line([add(shoe,[-.061,.101-j*.007,.015+j*.033]),add(shoe,[.061,.101-j*.007,.023+j*.033])],.011,'#d0d3cb');
  }
  for(const a of s.arms){
   const {shoulder,elbow,hand,k}=a,sleeveEnd=lerp(shoulder,elbow,.41);
   tube([shoulder,lerp(shoulder,elbow,.18),sleeveEnd,lerp(shoulder,elbow,.49)],[.127,.121,.107,.099],shirt,{sides:detail?16:10});
   tube([lerp(shoulder,elbow,.38),lerp(shoulder,elbow,.64),elbow,lerp(elbow,hand,.30),lerp(elbow,hand,.72),hand],[.091,.083,.077,.081,.066,.055],skin,{sides:detail?16:10});
   const wrist=lerp(elbow,hand,.87);
   tube([lerp(elbow,hand,.76),wrist,lerp(elbow,hand,.96)],[.071,.072,.067],cream,{sides:10});
   ell(hand,[.079,.093,.075],skin,axisY(elbow,hand),0,.86);
   const fingerDir=k===1?s.racket:norm(sub(hand,elbow)),side=norm(cross(fingerDir,[0,0,1]),[1,0,0]);
   ell(add(hand,mul(side,-.05)),[.044,.057,.042],warm,axisY(hand,add(hand,fingerDir)));
  }
  // A three-dimensional, wrist-driven racket. Continuous hoop plus actual strings.
  const grip=s.arms[1].hand,d=s.racket;
  const side=norm(cross(d,[0,0,1]),[1,0,0]),face=norm(cross(side,d),[0,0,1]);
  const handleBase=add(grip,mul(d,-.105)),handleTop=add(grip,mul(d,.144)),center=add(grip,mul(d,.485));
  between(handleBase,handleTop,.034,.034,'#3e3630');
  between(handleTop,add(center,mul(d,-.203)),.014,.014,'#e1e5df');
  const ring=Array.from({length:33},(_,i)=>add(center,add(mul(side,.153*Math.cos(i*2*PI/32)),mul(d,.219*Math.sin(i*2*PI/32)))));
  tube(ring,ring.map(()=>.019),accent,{guide:face,segments:detail?64:40,sides:8});
  for(let j=-3;j<=3;j++){
   const k=j/4.4,q=Math.sqrt(1-k*k);
   const a=add(center,mul(side,.153*k)),b=add(center,mul(d,.219*k));
   tube([add(a,mul(d,-.219*q)),add(a,mul(d,.219*q))],[.004,.004],'#f1e7d6',{segments:2,sides:4});
   tube([add(b,mul(side,-.153*q)),add(b,mul(side,.153*q))],[.004,.004],'#f1e7d6',{segments:2,sides:4});
  }
  // Rounded face: cheek-shaped skull, flush sculpted eyes, tiny nose and smile.
  const female=style==='female',hs=female?[.319,.343,.298]:[.333,.351,.306];
  ell(head,hs,skin,unit,detail?28:14,.87);
  for(const k of [-1,1]){
   ell(H([k*.314,-.034,-.007]),[.078,.098,.065],skin,unit,0,.90);
   ell(H([k*.347,-.038,.026]),[.032,.052,.024],skinShadow);
   // Eye whites, dark iris ring, warm iris, pupils and catchlights.
   const x=k*.126,axes=[[.96,0,-k*.28],UP,[k*.28,0,.96]],e=H([x,.014,.266]);
   ell(e,[.076,.093,.043],'#fff5e5',axes,detail?20:12);
   ell(add(e,[k*.009,-.003,.034]),[.053,.068,.024],'#573628',axes,detail?18:10);
   ell(add(e,[k*.007,-.005,.050]),[.036,.052,.013],'#382621',axes,detail?14:10);
   ell(add(e,[-.014,.028,.062]),[.017,.020,.010],'#fffaf0',axes);
   ell(add(e,[.017,-.023,.062]),[.007,.009,.005],'#eac6a4',axes);
   line([H([x-.069,.119,.263]),H([x-.035,.137,.282]),H([x+.023,.137,.284]),H([x+.065,.115,.264])],.019,hair);
   // matte, subtle cheeks
   ell(H([k*.205,-.096,.243]),[.046,.027,.008],'#e9ad88',axes);
  }
  ell(H([0,-.050,.305]),[.045,.050,.048],warm,unit,detail?18:10);
  line([H([-.069,-.137,.270]),H([-.038,-.155,.278]),H([.005,-.164,.283]),H([.047,-.153,.279]),H([.070,-.134,.270])],.010,'#884e3a');
  // Sculpted scalp cap varying its hairline from forehead to nape.
  const capColor=hex(hair),rx=hs[0]*1.12,ry=hs[1]*1.09,rz=hs[2]*1.14;
  grid(detail?16:8,detail?32:16,(t,u)=>{const a=u*2*PI,front=Math.cos(a),boundary=1.85-.50*front,theta=t*boundary;
   const q=[Math.sin(theta)*Math.sin(a),Math.cos(theta),Math.sin(theta)*Math.cos(a)];
   const shaped=q.map(v=>Math.sign(v)*Math.abs(v)**.87);return {v:H([rx*shaped[0],ry*shaped[1]+.018,rz*shaped[2]-.002]),n:norm([q[0]/rx,q[1]/ry,q[2]/rz]),col:capColor};
  });
  // Large tapered locks follow a curved sweep, not individual round beads.
  const lock=(pts,rads,mat=hair)=>tube(pts.map(H),rads,mat,{segments:detail?21:8,sides:detail?19:10,guide:[0,0,1]});
  if(female){
   lock([[-.01,.35,-.22],[.03,.43,-.33],[.09,.36,-.47],[.10,.18,-.55],[.12,-.05,-.56],[.10,-.22,-.49]],[.10,.145,.152,.14,.105,.005],hairLight);
   ell(H([.025,.34,-.31]),[.123,.062,.135],cream);
   lock([[-.24,.24,.08],[-.20,.30,.20],[-.08,.25,.30],[.035,.13,.32]],[.055,.105,.105,.001],hair);
   lock([[.05,.32,.08],[.16,.29,.18],[.23,.18,.27],[.245,-.04,.245]],[.075,.115,.096,.001],hairLight);
   lock([[-.28,.17,.04],[-.31,.05,.08],[-.285,-.12,.10]],[.085,.075,.002],hair);
  }else{
   lock([[-.26,.18,-.05],[-.32,.28,.03],[-.25,.36,.15],[-.09,.35,.24],[.045,.25,.32],[.084,.13,.31]],[.065,.115,.127,.118,.084,.002],hairLight);
   lock([[-.17,.30,-.18],[-.11,.43,-.07],[.01,.42,.10],[.10,.34,.24],[.16,.17,.29]],[.064,.116,.115,.105,.002],hair);
   lock([[.02,.30,-.22],[.15,.41,-.14],[.27,.34,.02],[.30,.21,.16],[.26,.06,.19]],[.072,.124,.11,.100,.002],hairLight);
   lock([[-.28,.11,-.14],[-.36,.17,-.08],[-.35,.11,.045],[-.31,-.075,.09]],[.065,.09,.07,.001],hair);
  }
  return {verts,indices,bounds};
 }
 function shadow(c,cam,base,jump=0){const a=cam.project(base),b=cam.project(add(base,[.52,0,0])),d=cam.project(add(base,[0,0,.42])),rx=Math.max(3,Math.hypot(b[0]-a[0],b[1]-a[1])),ry=Math.max(1.6,Math.hypot(d[0]-a[0],d[1]-a[1])*.65);
  c.save();c.translate(a[0],a[1]);c.scale(rx*(1+jump*.5),ry*(1+jump*.5));const g=c.createRadialGradient(0,0,.06,0,0,1.15);g.addColorStop(0,'rgba(5,12,9,'+(.34-jump*.18)+')');g.addColorStop(1,'rgba(5,12,9,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,1.15,0,2*PI);c.fill();c.restore();}
 const cache=new WeakMap();
 // CPU z-buffer renderer uses the exact same mesh and normal-based diffuse
 // lighting when the browser has no WebGL context. No painter-sort artifacts.
 function software(verts,indices,left,top,width,height,view,detail){
  const ratio=Math.min(detail?1.65:1.35,(detail?850:196)/Math.max(width,height)),w=Math.max(1,Math.ceil(width*ratio)),h=Math.max(1,Math.ceil(height*ratio));
  const img=document.createElement('canvas');img.width=w;img.height=h;const ctx=img.getContext('2d'),frame=ctx.createImageData(w,h),data=frame.data,zbuf=new Float32Array(w*h);zbuf.fill(Infinity);
  const L=norm([-.52,.92,.65]),V=norm(view),H=norm(add(L,V)),F=norm([.75,.25,-.85]),stride=9,sz=verts.length/stride;
  const positions=new Float32Array(sz*3),colors=new Uint8Array(sz*3);
  for(let i=0;i<sz;i++){
   const a=i*9,b=i*3,nx=verts[a+3],ny=verts[a+4],nz=verts[a+5],diff=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]),fill=Math.max(0,nx*F[0]+ny*F[1]+nz*F[2])*.10,hemi=.48+.20*(ny*.5+.5),spec=Math.max(0,nx*H[0]+ny*H[1]+nz*H[2])**22*.105,rim=(1-Math.max(0,nx*V[0]+ny*V[1]+nz*V[2]))**2.7*.06;
   positions[b]=(verts[a]-left)*ratio;positions[b+1]=(verts[a+1]-top)*ratio;positions[b+2]=verts[a+2];
   const light=hemi+diff*.43+fill;colors[b]=Math.round(clamp(verts[a+6]*light+spec+rim)*255);colors[b+1]=Math.round(clamp(verts[a+7]*light+(spec+rim)*.91)*255);colors[b+2]=Math.round(clamp(verts[a+8]*light+(spec+rim)*.80)*255);
  }
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,ax=positions[a],ay=positions[a+1],bx=positions[b],by=positions[b+1],cx=positions[c],cy=positions[c+1];
   const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(area)<.001)continue;
   const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
   if(maxX<minX||maxY<minY)continue;
   const qa=1/area,az=positions[a+2],bz=positions[b+2],cz=positions[c+2];
   for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++){
    const x=xx+.5,y=yy+.5,u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))*qa,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))*qa,t=1-u-v;
    if(u<-.001||v<-.001||t<-.001)continue;
    const z=az*u+bz*v+cz*t,k=yy*w+xx;if(z>=zbuf[k])continue;zbuf[k]=z;const at=k*4;
    data[at]=colors[a]*u+colors[b]*v+colors[c]*t;data[at+1]=colors[a+1]*u+colors[b+1]*v+colors[c+1]*t;data[at+2]=colors[a+2]*u+colors[b+2]*v+colors[c+2]*t;data[at+3]=255;
   }
  }
  ctx.putImageData(frame,0,0);return img;
 }
 function render(c,cam,base,color,index,style,p,detail=false){
  try{
   const key=JSON.stringify([cam.eyeDirection,cam.project(base),cam.project(add(base,[1,0,0])),color,style,p.facing,p.gait,p.stepAmount,p.jump,p.bob,p.pose,p.actor?p.phase:0,p.active?p.cycle:0,p.actor,p.actor?p.shot:'idle',p.stroke,p.capture,p.capturePreview,detail,typeof ClayAsset!=='undefined'?ClayAsset.revision():0]);
   let records=cache.get(c.canvas);if(!records){records=new Map();cache.set(c.canvas,records);}const previous=records.get(index);
   if(previous?.key===key){shadow(c,cam,base,p.jump||0);c.drawImage(previous.image,previous.x,previous.y,previous.w,previous.h);if(c.canvas.dataset){c.canvas.dataset.renderer=previous.engine;c.canvas.dataset.asset=previous.assetType;}return true;}
   const data=typeof ClayAsset!=='undefined'&&ClayAsset.renderData(cam,base,color,index,style,p,detail)||build(cam,base,color,index,style,p,detail);const {verts,indices,bounds}=data,assetType=data.assetType||'procedural';
   if(!Number.isFinite(bounds[0])||verts.length/9>65535)return false;
   let [x,y,x2,y2]=bounds;x=Math.floor(x)-3;y=Math.floor(y)-3;x2=Math.ceil(x2)+3;y2=Math.ceil(y2)+3;const w=Math.max(1,x2-x),h=Math.max(1,y2-y);
   if(x>c.canvas.width||y>c.canvas.height||x2<0||y2<0)return true;
   if(!init()){const result=software(verts,indices,x,y,w,h,cam.eyeDirection||[0,.4,1],detail);if(!result)return false;records.set(index,{key,image:result,x,y,w,h,engine:'software',assetType});shadow(c,cam,base,p.jump||0);c.drawImage(result,x,y,w,h);if(c.canvas.dataset){c.canvas.dataset.renderer='software';c.canvas.dataset.asset=assetType;}return true;}
   const bucket=v=>Math.max(64,Math.min(1024,2**Math.ceil(Math.log2(v))));
   const cw=bucket(w),ch=bucket(h);if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;
   gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
   for(const [name,offset] of [['pos',0],['normal',12],['color',24]]){gl.enableVertexAttribArray(loc[name]);gl.vertexAttribPointer(loc[name],3,gl.FLOAT,false,36,offset);}
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.DYNAMIC_DRAW);
   gl.uniform4f(loc.crop,x,y,w,h);gl.uniform3fv(loc.view,cam.eyeDirection||[0,.4,1]);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR){unavailable=true;gl=null;return render(c,cam,base,color,index,style,p,detail);}const image=document.createElement('canvas');image.width=canvas.width;image.height=canvas.height;image.getContext('2d').drawImage(canvas,0,0);records.set(index,{key,image,x,y,w,h,engine:'webgl',assetType});shadow(c,cam,base,p.jump||0);c.drawImage(image,x,y,w,h);if(c.canvas.dataset){c.canvas.dataset.renderer='webgl';c.canvas.dataset.asset=assetType;}return true;
  }catch(e){return false;}
 }
 function closeCamera(w,h,yaw=12,elevation=12,zoom=1){
  const a=yaw*PI/180,e=elevation*PI/180,n=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)],r=[Math.cos(a),0,-Math.sin(a)],u=[-Math.sin(a)*Math.sin(e),Math.cos(e),-Math.cos(a)*Math.sin(e)],target=[0,1.43,0],distance=5.8,scale=Math.min(w*1.9,h*1.67)*zoom;
  return {eyeDirection:n,project:v=>{const q=sub(v,target),d=distance-dot(q,n);return [w*.5+dot(q,r)*scale/d,h*.5-dot(q,u)*scale/d,d];}};
 }
 function preview(c,w,h,color,index,style,p,yaw=12,zoom=1){
  const background=c.createRadialGradient(w*.44,h*.32,0,w*.5,h*.5,Math.max(w,h)*.85);background.addColorStop(0,'#43544d');background.addColorStop(.6,'#273831');background.addColorStop(1,'#131d1a');c.fillStyle=background;c.fillRect(0,0,w,h);
  const cam=closeCamera(w,h,yaw,12,zoom);const G=cam.project;
  const floor=[[-2,0,-2],[2,0,-2],[2,0,2],[-2,0,2]].map(G);c.beginPath();floor.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1]));c.closePath();c.fillStyle='#36664f';c.fill();
  for(const k of [-.9,.9]){const a=G([-2,.006,k]),b=G([2,.006,k]);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle='#b9d7bf88';c.lineWidth=2;c.stroke();}
  const pose={...p,facing:[0,0,1]};const result=render(c,cam,[0,0,0],color,index,style,pose,true);
  if(!result){ClayPlayer.draw(c,cam,[0,0,0],color,index,style,pose);c.canvas.dataset.renderer='legacy';}return result;
 }
 return {render,build,preview,closeCamera};
})();
if(typeof module!=='undefined')module.exports=ClayMesh;
