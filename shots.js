'use strict';
// One catalogue for the editor, flight timing, 3D rig and Motion Capture.
const CourtShots=(()=>{
 const groups=[['net','Trên lưới'],['mid','Giữa sân'],['rear','Cuối sân'],['serve','Giao cầu']];
 // name, group, duration, ground curve, impact phase, 3D [start,end,arc],
 // timing exponent, preferred landing distance from net, default direction
 const row=(name,group,duration,curve,contact,height,power,depth,lane='straight')=>({name,group,duration,curve,contact,height,power,depth,lane});
 const shots={
  net:row('Gài lưới','net',.65,.045,.23,[1.55,.45,.30],1.10,.13),
  net_pull:row('Kéo lưới','net',.72,.10,.24,[1.52,.39,.38],1.22,.14),
  net_spin:row('Xoa cầu','net',.82,.055,.26,[1.62,.30,.24],1.5,.105),
  net_cross:row('Móc cầu chéo','net',.78,.19,.25,[1.56,.40,.42],1.13,.15,'cross'),
  net_kill:row('Chụp lưới','net',.42,.005,.19,[1.94,.32,.04],.73,.24),
  net_push:row('Đẩy cầu','net',.63,.025,.20,[1.67,.75,.15],.9,.34),
  drive:row('Tạt cầu','mid',.70,0,.19,[1.30,1.20,.16],1,.31),
  block:row('Chặn cầu','mid',.70,0,.17,[1.30,.65,.65],1.1,.14),
  lift:row('Nâng cầu','mid',1.55,.14,.25,[.65,1.10,3.5],1.15,.405),
  lob:row('Lốp cầu','mid',1.78,.19,.29,[.77,.68,4.1],1.25,.44),
  counter:row('Phản tạt','mid',.52,.01,.17,[1.22,1.14,.12],.86,.30),
  brush:row('Gạt cầu','mid',.61,.075,.22,[1.05,.55,.44],1.15,.24),
  clear:row('Phông cầu','rear',1.8,.17,.25,[2.50,1.05,3.2],1,.435),
  drop:row('Bỏ nhỏ','rear',1.2,.09,.25,[2.5,.65,.55],2,.14),
  slice:row('Cắt cầu','rear',1.05,.18,.28,[2.55,.38,.6],1.55,.16,'cross'),
  smash:row('Đập cầu','rear',.55,0,.29,[2.9,.55,.12],.75,.28),
  jump_smash:row('Đập cầu bật nhảy','rear',.56,.005,.32,[3.15,.42,.06],.69,.30),
  half_smash:row('Đập cầu nhẹ','rear',.85,.035,.27,[2.54,.50,.22],.94,.24),
  serve:row('Giao cầu ngắn','serve',.65,.055,.25,[1.1,.85,1.2],1,.15),
  high_serve:row('Giao cầu cao','serve',1.85,.13,.31,[.95,.70,3.9],1.16,.43),
  flick_serve:row('Giao cầu nhanh (Flick)','serve',1.18,.07,.23,[1.03,.85,1.9],.93,.43),
  drive_serve:row('Giao cầu tạt','serve',.62,.008,.20,[1.07,.97,.20],.86,.35)
 };
 const base=['serve','clear','lift','smash','drop','drive','net','block'],favorite=['serve','net','net_spin','lift','lob','smash','drive','drop'];
 function options(select){const old=select.value;select.replaceChildren();for(const [id,name] of groups){const group=document.createElement('optgroup');group.label=name;for(const [key,s] of Object.entries(shots))if(s.group===id)group.append(new Option(s.name,key));select.append(group);}select.value=Object.hasOwn(shots,old)?old:'serve';}
 return {shots,groups,base,favorite,options};
})();
if(typeof module!=='undefined')module.exports=CourtShots;
