'use strict';
function drawScene(c,w,h,s,withPlayers=false,preview=null,route=null){
 const X=x=>x*w,Y=y=>y*h; c.clearRect(0,0,w,h);
 c.fillStyle='#286349';c.fillRect(0,0,w,h);
 for(let i=0;i<12;i++){c.fillStyle=i%2?'#2b684d':'#286349';c.fillRect(i*w/12,0,w/12,h);}
 if(s.zones){for(let side=0;side<2;side++){const a=s.p[side*2],b=s.p[side*2+1]; const vertical=Math.abs(a[0]-b[0])>Math.abs(a[1]-b[1])*0.5;const ox=side*.5; c.save();c.beginPath();c.rect(X(ox),0,w/2,h);c.clip();let m=vertical?(a[0]+b[0])/2:(a[1]+b[1])/2;let lo=vertical?Math.min(a[0],b[0]):Math.min(a[1],b[1]);let first=(vertical?a[0]:a[1])===lo?side*2:side*2+1;c.globalAlpha=.19;c.fillStyle=colors[first];if(vertical)c.fillRect(X(ox),0,X(m-ox),h);else c.fillRect(X(ox),0,w/2,Y(m));c.fillStyle=colors[first===side*2?side*2+1:side*2];if(vertical)c.fillRect(X(m),0,X(ox+.5-m),h);else c.fillRect(X(ox),Y(m),w/2,Y(1-m));c.restore();}}
 c.strokeStyle='#d4e5d3';c.lineWidth=Math.max(1.3,w*.003);c.lineCap='butt';c.setLineDash([]);let inset=c.lineWidth/2;c.strokeRect(inset,inset,w-c.lineWidth,h-c.lineWidth);
 function line(x1,y1,x2,y2){c.beginPath();c.moveTo(X(x1),Y(y1));c.lineTo(X(x2),Y(y2));c.stroke();}
 for(const y of [.0754,.9246])line(0,y,1,y);
 for(const x of [.0567,.3522,.6478,.9433])line(x,0,x,1);
 line(0,.5,.3522,.5);line(.6478,.5,1,.5);
 c.strokeStyle='#112a22';c.lineWidth=Math.max(4,w*.009);line(.5,0,.5,1);c.strokeStyle='#eef6e9';c.lineWidth=Math.max(2,w*.004);line(.5,0,.5,1);
 function path(p){const a=p.a,b=p.b,dx=X(b[0]-a[0]),dy=Y(b[1]-a[1]),angle=Math.atan2(dy,dx),head=Math.max(8,w*.018);c.strokeStyle=p.type==='shot'?'#fff1a1':'#f1fff6';c.fillStyle=c.strokeStyle;c.lineWidth=Math.max(2.5,w*.005);c.lineCap='round';c.setLineDash(p.type==='shot'?[Math.max(5,w*.013),Math.max(4,w*.008)]:[]);line(a[0],a[1],b[0],b[1]);c.setLineDash([]);c.beginPath();c.moveTo(X(b[0]),Y(b[1]));c.lineTo(X(b[0])-head*Math.cos(angle-.5),Y(b[1])-head*Math.sin(angle-.5));c.lineTo(X(b[0])-head*Math.cos(angle+.5),Y(b[1])-head*Math.sin(angle+.5));c.closePath();c.fill();}
 if(route){
   const a=route.a,b=route.b,control=route.c;
   c.save();c.lineWidth=Math.max(2,w*.004);c.strokeStyle='#ffe891';c.setLineDash([Math.max(5,w*.012),Math.max(4,w*.008)]);c.beginPath();c.moveTo(X(a[0]),Y(a[1]));c.quadraticCurveTo(X(control[0]),Y(control[1]),X(b[0]),Y(b[1]));c.stroke();c.setLineDash([]);
   const angle=Math.atan2(Y(b[1]-control[1]),X(b[0]-control[0])),head=Math.max(8,w*.015);c.fillStyle='#ffe891';c.beginPath();c.moveTo(X(b[0]),Y(b[1]));c.lineTo(X(b[0])-head*Math.cos(angle-.53),Y(b[1])-head*Math.sin(angle-.53));c.lineTo(X(b[0])-head*Math.cos(angle+.53),Y(b[1])-head*Math.sin(angle+.53));c.closePath();c.fill();c.restore();
 }
 s.paths.forEach(path);if(preview)path(preview);
 if(withPlayers){const r=Math.max(12,w*.028);s.p.forEach((p,i)=>{c.beginPath();c.arc(X(p[0]),Y(p[1]),r,0,Math.PI*2);c.fillStyle=colors[i];c.fill();c.strokeStyle='#efffef';c.lineWidth=Math.max(2,w*.003);c.stroke();c.fillStyle='#142220';c.font='bold '+Math.max(12,w*.019)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(ids[i],X(p[0]),Y(p[1]));});if(s.ball){c.fillStyle='#fff5c2';c.beginPath();c.arc(X(s.ball[0]),Y(s.ball[1]),r*.55,0,Math.PI*2);c.fill();}}
}

// Rotate the court itself, not the marker labels or portraits.
function drawCourt2D(c,w,h,s,orientation,preview=null,route=null){
 c.save();
 if(orientation==='vertical'){c.translate(w,0);c.rotate(Math.PI/2);drawScene(c,h,w,s,false,preview,route);}
 else drawScene(c,w,h,s,false,preview,route);
 c.restore();
}
// Draw upright labels and player photos in the exported image.
function drawPlayerOverlay(c,w,h,s,names,images,project,ballH=0){
 const unit=Math.min(w,h),r=Math.max(15,unit*.034),fontsize=Math.max(13,unit*.023);
 s.p.forEach((p,i)=>{
  const [x,y]=project(p,0),image=images[i];
  c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=colors[i];c.fill();
  if(image){c.clip();c.drawImage(image,x-r,y-r,r*2,r*2);}else{c.fillStyle='#142220';c.font='bold '+Math.max(13,r*.95)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(ids[i],x,y);}
  c.restore();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.lineWidth=Math.max(2,r*.12);c.strokeStyle=colors[i];c.stroke();
  c.font='650 '+fontsize+'px system-ui';c.textAlign='center';c.textBaseline='middle';
  let label=names[i],limit=unit*.39;while(c.measureText(label).width>limit&&label.length>1)label=label.slice(0,-1);if(label!==names[i])label+='…';
  const tw=c.measureText(label).width+fontsize*.8,th=fontsize*1.55,lx=Math.max(tw/2+3,Math.min(w-tw/2-3,x)),ly=y+r+th+4>h?y-r-th/2-5:y+r+th/2+5;
  c.fillStyle='#122520ee';c.beginPath();c.roundRect(lx-tw/2,ly-th/2,tw,th,5);c.fill();c.fillStyle='#f4fff8';c.fillText(label,lx,ly);
 });
 if(s.ball){const [x,y]=project(s.ball,ballH);c.beginPath();c.arc(x,y,Math.max(6,r*.45),0,Math.PI*2);c.fillStyle='#fff5c2';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}
}
