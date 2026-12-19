import bpy, math, json, sys, os
from mathutils import Vector, Matrix, Quaternion
from math import sin, cos, pi, sqrt
DIR=os.path.dirname(os.path.abspath(__file__))
DIST=DIR
DATA=json.load(open(os.path.join(DIR,'studio-poses.json')))
READY=DATA['ready']
def V(p): return Vector(p)
def B(p): return Vector((p[0],-p[2],p[1]))
def add(a,b): return V(a)+V(b)
def mix(a,b,t): return V(a).lerp(V(b),t)
def normal(a): 
 a=V(a);return a.normalized() if a.length>.000001 else V((1,0,0))
def col(s):
 s=s.lstrip('#'); v=[int(s[i:i+2],16)/255 for i in (0,2,4)]
 # Blender material uses linear-space values.
 return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in v)+(1,)
MATS={
 'skin':('#f5bd93',.57),'skin_warm':('#ecaa81',.63),'skin_inner':('#dc9b79',.68),
 'hair':('#4b3023',.67),'hair_mid':('#5b3b2a',.62),'hair_dark':('#3c281e',.70),
 'shirt':('#3b6fc4',.65),'shirt_dark':('#29599d',.66),'shirt_light':('#6491d5',.65),
 'white':('#f4f0e8',.69),'sock':('#edede7',.8),'sole':('#d2d8d6',.8),'shoe_dark':('#acbab9',.73),
 'eye_white':('#fff8e9',.38),'iris_dark':('#553222',.4),'iris':('#925b33',.42),'pupil':('#281913',.28),'shine':('#fffef8',.28),
 'brow':('#4e2f21',.7),'mouth':('#925341',.67),'lip':('#eca17e',.62),
 'grip':('#292b2c',.82),'metal':('#cfdbd9',.43),'racket':('#2e5d9f',.46),'strings':('#efe9dc',.8)
}
def create_mats():
 ret={}
 for name,(c,r) in MATS.items():
  m=bpy.data.materials.new(name);m.diffuse_color=col(c);m.use_nodes=True
  p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=col(c);p.inputs['Roughness'].default_value=r
  p.inputs['Specular IOR Level'].default_value=.27 if name not in ('eye_white','iris_dark','iris','pupil','metal','racket') else .40
  if name=='skin': p.inputs['Subsurface Weight'].default_value=.06
  ret[name]=m
 return ret
def bone_points(s):
 p,t,n,h=[V(s[k]) for k in ('pelvis','torso','neck','head')]
 o={'pelvis':(p,p+V((0,.2,0))),'spine':(p,n),'neck':(n,h),'head':(h,h+V((0,.30,0)))}
 for a,l in zip(s['arms'],s['legs']):
  k='L' if a['k']<0 else 'R'
  sh,e,w=[V(a[v]) for v in ('shoulder','elbow','hand')]
  d=V(s['racket']) if k=='R' else normal(w-e)
  o['upper_arm.'+k]=(sh,e);o['forearm.'+k]=(e,w);o['hand.'+k]=(w,w+d*.14)
  hip,knee,ankle=[V(l[v]) for v in ('hip','knee','ankle')]
  o['thigh.'+k]=(hip,knee);o['shin.'+k]=(knee,ankle)
  jump=s['jump']; phase=s['phase']; tilt=.16*jump+(max(0,s.get('gait',0)*l['k'])*.20)
  reach=s.get('pose',{}).get('reach',0);tilt+=.08*max(0,reach)*(1 if k=='R' else -.35)
  o['foot.'+k]=(ankle,ankle+V((l['k']*.025,tilt-.015,.23)))
 return o
class Mesh:
 def __init__(self,detail):
  self.detail=detail;self.verts=[];self.faces=[];self.mi=[];self.weights=[];self.mats=list(MATS)
 def grid(self,rows,cols,fn,material,weight):
  base=len(self.verts)
  for i in range(rows+1):
   for j in range(cols+1):
    t,u=i/rows,j/cols;pt=fn(t,u);self.verts.append(tuple(B(pt)))
    self.weights.append(weight(t,u,pt) if callable(weight) else {weight:1})
  for i in range(rows):
   for j in range(cols):
    a=base+i*(cols+1)+j;mat=material((i+.5)/rows,(j+.5)/cols) if callable(material) else material
    self.faces.append((a,a+1,a+cols+2,a+cols+1));self.mi.append(self.mats.index(mat))
 def ell(self,center,scale,material,weight,axes=None,rows=12,power=1,shape=None):
  c=V(center);axes=axes or [V((1,0,0)),V((0,1,0)),V((0,0,1))]
  rows=max(5,int(rows*(.76 if self.detail else .39)));cols=rows*2
  def f(t,u):
   a,b=t*pi,u*2*pi;q=V((sin(a)*cos(b),cos(a),sin(a)*sin(b)))
   if power!=1:q=V(tuple(math.copysign(abs(x)**power,x) for x in q))
   if shape:q=V(shape(q))
   return c+sum((axes[i]*q[i]*scale[i] for i in range(3)),V((0,0,0)))
  self.grid(rows,cols,f,material,weight)
 def loft(self,points,radii,material,weight,segments=20,sides=18,guide=(0,0,1),closed=False):
  pp=list(map(V,points));rr=[(r,r) if isinstance(r,(float,int)) else tuple(r) for r in radii]
  segments=max(3,int(segments*(.76 if self.detail else .39)));sides=max(6,int(sides*(.76 if self.detail else .39)));g=V(guide)
  def path(t):
   x=max(0,min(1,t))*(len(pp)-1);i=min(len(pp)-2,int(x));u=x-i
   p0,p1,p2,p3=[pp[j] for j in (max(0,i-1),i,i+1,min(len(pp)-1,i+2))]
   c=.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u*u*u)
   rad=[rr[i][j]*(1-u)+rr[i+1][j]*u for j in range(2)]
   return c,rad
  rings=[]
  for i in range(segments+1):
   t=i/segments;c,rad=path(t);tan=normal(path(min(1,t+.003))[0]-path(max(0,t-.003))[0]);gg=g if abs(tan.dot(g))<.97 else V((1,0,0))/1
   x=normal(tan.cross(gg));z=normal(x.cross(tan));rings.append((c,rad,x,z))
  self.grid(segments,sides,lambda t,u:rings[round(t*segments)][0]+rings[round(t*segments)][2]*rings[round(t*segments)][1][0]*cos(u*2*pi)+rings[round(t*segments)][3]*rings[round(t*segments)][1][1]*sin(u*2*pi),material,weight)
 def line(self,pts,r,material,weight,sides=10):
  self.loft(pts,[r*.25]+[r]*(len(pts)-2)+[r*.25] if len(pts)>2 else [r,r],material,weight,segments=max(4,len(pts)*3),sides=sides)
 def finish(self,name,mats,arm):
  mesh=bpy.data.meshes.new(name+' Geometry');mesh.from_pydata(self.verts,[],self.faces);mesh.update()
  obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
  for m in self.mats:obj.data.materials.append(mats[m])
  for p,mi in zip(mesh.polygons,self.mi):p.material_index=mi;p.use_smooth=True
  # Correct normal orientation after converting coordinate system. Recalculate consistently.
  bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');obj.select_set(False)
  groups={name:obj.vertex_groups.new(name=name) for name in bone_points(READY)}
  for i,weights in enumerate(self.weights):
   tot=sum(weights.values())
   for name,w in weights.items():
    if w>1e-5:groups[name].add([i],w/tot,'REPLACE')
  mod=obj.modifiers.new('Soft Clay armature','ARMATURE');mod.object=arm;mod.use_deform_preserve_volume=True;obj.parent=arm
  return obj
def axis(a,b):
 y=normal(V(b)-V(a));x=normal(y.cross(V((0,0,1)) if abs(y.z)<.95 else V((1,0,0))));return [x,y,normal(x.cross(y))]
def blendweights(a,b,t):
 t=max(0,min(1,t));t=t*t*(3-2*t);return {a:1-t,b:t}
def model(style,detail,mats,arm):
 m=Mesh(detail);s=READY;hip=V(s['pelvis']);body=V(s['torso']);neck=V(s['neck']);head=V(s['head'])
 H=lambda p:head+V(p);T=lambda p:body+V(p)
 female=style=='female'
 # sculpted, subtly tapered jersey. The weight transition bends through the waist.
 torso_pts=[hip+V((0,-.025,0)),hip+V((0,.025,.030)),T((0,-.13,-.015)),T((0,.020,0)),T((0,.12,0)),T((0,.185,.002)),T((0,.225,.015))]
 torso_r=[(.18,.145),(.205,.151),(.195,.150),(.233,.166),(.255,.164),(.208,.136),(.086,.083)]
 if female:torso_r=[(a*.92,b*.98) for a,b in torso_r]
 torso_w=lambda t,u,p:blendweights('pelvis','spine',(p.y-hip.y)/.24)
 m.loft(torso_pts,torso_r,lambda t,u:'shirt_light' if (u<.07 or abs(u-.5)<.07 or u>.93) and t<.85 else 'shirt',torso_w,segments=26,sides=36)
 # A V collar and narrow white sports shoulder stripes conform to the jersey.
 m.line([T((-.103,.196,.104)),T((-.050,.152,.141)),T((0,.107,.161)),T((.055,.150,.141)),T((.103,.196,.104))],.011,'white','spine',12)
 m.line([T((-.10,.214,-.090)),T((0,.222,-.111)),T((.10,.214,-.090))],.014,'shirt_dark','spine')
 for k in (-1,1):
  for off in (0,.038):
   m.line([T((k*(.112+off),.183,-.077)),T((k*(.176+off*.5),.157,.003)),T((k*(.197+off*.3),.103,.103))],.007,'white','spine',12)
 # Rounded neck, shorts seat and natural cloth folds.
 m.ell(neck+V((0,-.047,0)),(.098,.143,.101),'skin','neck',rows=14)
 m.ell(hip+V((0,-.045,0)),(.232,.146,.177),'white','pelvis',rows=18,power=.89)
 for a,l in zip(s['arms'],s['legs']):
  k=l['k'];side='L' if k<0 else 'R';upper='upper_arm.'+side;fore='forearm.'+side;handb='hand.'+side;thigh='thigh.'+side;shin='shin.'+side;foot='foot.'+side
  sh,e,w=[V(a[n]) for n in ('shoulder','elbow','hand')]
  # Deltoid and fitted sleeve with a thin hem, underarm blends with jersey.
  p0=sh+normal(sh-e)*.095;p1=mix(sh,e,.10);p2=mix(sh,e,.44);p3=mix(sh,e,.53)
  m.ell(sh+normal(sh-e)*.018,(.123,.116,.108),'shirt',upper,axis(sh,e),rows=17)
  m.loft([p0,p1,p2,p3],[(.056,.052),(.124,.122),(.111,.104),(.101,.098)],'shirt',lambda t,u,p:blendweights('spine',upper,min(1,t*2)),segments=18,sides=24)
  m.loft([mix(sh,e,.39),mix(sh,e,.56),mix(sh,e,.78),e,mix(e,w,.20),mix(e,w,.48),mix(e,w,.79),w],[.091,.092,.082,.078,.082,.075,.064,.054],'skin',lambda t,u,p:blendweights(upper,fore,(t-.31)/.34),segments=35,sides=24)
  m.loft([mix(e,w,.73),mix(e,w,.83),mix(e,w,.95)],[.074,.076,.066],'white',fore,segments=9,sides=18)
  # Hand has palm, thumb and curved finger groups. Right hand encloses grip.
  d=V(s['racket']) if side=='R' else normal(w-e);axes=axis(w,w+d);x,y,z=axes
  m.ell(w,(.073,.090,.067),'skin',handb,axes,rows=17,power=.86)
  for j in range(4):
   start=w+x*(-.045+j*.029)+y*.034+z*.032
   m.loft([start,start+y*.044+z*.009,start+y*.069-z*.005,start+y*.063-z*.027],[.019,.020,.018,.008],'skin',handb,segments=10,sides=10,guide=z)
  m.ell(w-x*.060+y*.020-z*.006,(.032,.058,.031),'skin_warm',handb,axes,rows=12)
  # Shorts and legs taper from thigh to knee and ankle with smooth skin weights.
  a0,knee,ankle=[V(l[n]) for n in ('hip','knee','ankle')]
  hem=mix(a0,knee,.47);hem2=mix(a0,knee,.55)
  m.loft([a0+V((0,.055,0)),mix(a0,knee,.14),mix(a0,knee,.37),hem,hem2],[(.125,.119),(.161,.139),(.156,.139),(.145,.132),(.143,.128)],'white',lambda t,u,p:blendweights('pelvis',thigh,t*1.6),segments=22,sides=28)
  sidevec=V((k,0,0));m.line([mix(a0,knee,.08)+sidevec*.141,mix(a0,knee,.25)+sidevec*.15,hem+sidevec*.126],.022,'shirt_dark',thigh)
  m.loft([mix(a0,knee,.47),mix(a0,knee,.68),knee,mix(knee,ankle,.26),mix(knee,ankle,.54),mix(knee,ankle,.82),ankle],[.103,.102,.094,.103,.091,.073,.063],'skin',lambda t,u,p:blendweights(thigh,shin,(t-.24)/.35),segments=36,sides=26)
  m.loft([mix(knee,ankle,.72),mix(knee,ankle,.84),ankle+V((0,-.035,0))],[.083,.077,.074],'sock',shin,segments=13,sides=22)
  # Sneakers: outsole/upper, toe-box, heel counter, laces and colored side accent.
  footpos=ankle+V((0,-.046,.10));yaw=k*.12;axes=[V((cos(yaw),0,-sin(yaw))),V((0,1,0)),V((sin(yaw),0,cos(yaw)))]
  F=lambda p:footpos+sum((axes[j]*p[j] for j in range(3)),V((0,0,0)))
  m.ell(F((0,-.028,0)),(.133,.039,.219),'sole',foot,axes,rows=18,power=.75)
  m.ell(F((0,.023,.011)),(.126,.087,.214),'white',foot,axes,rows=20,power=.82)
  m.ell(F((0,.074,-.059)),(.105,.090,.121),'white',foot,axes,rows=16,power=.85)
  m.line([F((k*.119,.025,-.080)),F((k*.123,.038,.036)),F((k*.091,.038,.124))],.019,'shirt_dark',foot,12)
  m.line([F((-k*.109,.025,-.07)),F((-k*.115,.038,.028)),F((-k*.084,.036,.12))],.014,'shirt_light',foot,12)
  for j in range(4):
   m.line([F((-.060,.105-j*.009,.016+j*.029)),F((0,.116-j*.009,.018+j*.029)),F((.060,.105-j*.009,.026+j*.029))],.009,'sock',foot,8)
  for j in range(3):
   m.line([F((-.085,-.057,-.11+j*.10)),F((.085,-.057,-.11+j*.10))],.007,'shoe_dark',foot,6)
 # True head mesh, shaped jaw, softly fuller cheeks and subtle chin.
 hs=(.327 if female else .343,.350,.302)
 def face_shape(q):
  x,y,z=q
  # rounded cheek/jaw narrowing towards chin, flatter eye region
  jaw=1-.17*max(0,-y-.25);ch=1+.047*math.exp(-((y+.32)/.26)**2)*max(0,z)
  return (x*jaw*ch,y,z*(1-.07*max(0,-y-.20)))
 m.ell(head,hs,'skin','head',rows=36,power=.87,shape=face_shape)
 for k in (-1,1):
  m.ell(H((k*.318,-.035,-.006)),(.076,.102,.062),'skin','head',rows=20,power=.9)
  m.ell(H((k*.351,-.040,.029)),(.030,.051,.020),'skin_inner','head',rows=16)
  # Eye whites inset into the facial plane and large amber iris; eyelid line.
  x=k*.126;ey=H((x,.020,.266));axes=[V((.97,0,-k*.25)),V((0,1,0)),V((k*.25,0,.97))]
  E=lambda p:ey+sum((axes[i]*p[i] for i in range(3)),V((0,0,0)))
  m.ell(E((0,0,.006)),(.075,.092,.030),'eye_white','head',axes,rows=26)
  m.ell(E((.003,-.001,.030)),(.053,.069,.015),'iris_dark','head',axes,rows=25)
  m.ell(E((.003,-.003,.039)),(.046,.060,.010),'iris','head',axes,rows=24)
  m.ell(E((.004,-.003,.047)),(.035,.050,.008),'pupil','head',axes,rows=23)
  m.ell(E((-.015,.025,.054)),(.016,.020,.007),'shine','head',axes,rows=14)
  m.ell(E((.019,-.025,.053)),(.007,.009,.004),'shine','head',axes,rows=10)
  m.line([E((-.071,.023,.014)),E((-.055,.069,.022)),E((-.012,.091,.016)),E((.042,.078,.022)),E((.072,.034,.014))],.011,'brow','head',9)
  m.line([H((x-.065,.122,.271)),H((x-.032,.145,.286)),H((x+.024,.143,.289)),H((x+.065,.117,.270))],.019,'brow','head',14)
 # nose, cheeks, gentle smile (no exaggerated separate blobs).
 m.ell(H((0,-.051,.301)),(.044,.048,.051),'skin','head',rows=22)
 m.ell(H((-.026,-.069,.320)),(.025,.025,.026),'skin_warm','head',rows=12)
 m.ell(H((.026,-.069,.320)),(.025,.025,.026),'skin_warm','head',rows=12)
 m.line([H((-.065,-.132,.272)),H((-.034,-.151,.280)),H((.003,-.159,.289)),H((.042,-.151,.277)),H((.067,-.132,.270))],.008,'mouth','head',12)
 m.line([H((-.028,-.168,.277)),H((.008,-.174,.281)),H((.039,-.163,.272))],.006,'lip','head',8)
 # Seamless tapered scalp with a higher frontal hairline and individually sculpted swept locks.
 rx,ry,rz=hs[0]*1.13,hs[1]*1.10,hs[2]*1.17
 def cap(t,u):
  a=u*2*pi;theta=t*(1.86-.66*cos(a));q=(sin(theta)*sin(a),cos(theta),sin(theta)*cos(a));q=[math.copysign(abs(v)**.87,v) for v in q]
  return H((rx*q[0],ry*q[1]+.027,rz*q[2]-.002))
 m.grid(24 if detail else 10,48 if detail else 20,cap,'hair','head')
 def lock(pts,rad,mat='hair_mid'):
  m.loft(list(map(H,pts)),rad,mat,'head',segments=29,sides=24,guide=(0,0,1))
 if female:
  # Flowing, layered side-part, swept bangs and a soft ponytail with two wisps.
  lock([(-.245,.232,-.12),(-.205,.315,.035),(-.125,.292,.220),(-.01,.225,.325),(.057,.135,.320)],[.054,(.108,.086),(.103,.091),(.081,.073),.002],'hair_mid')
  lock([(-.115,.322,-.17),(.035,.370,-.03),(.161,.292,.174),(.226,.156,.282),(.238,-.066,.255)],[.050,(.115,.091),(.113,.093),(.080,.070),.002],'hair')
  lock([(-.307,.17,.045),(-.330,.055,.102),(-.306,-.077,.116),(-.260,-.175,.099)],[.071,.073,.057,.002],'hair')
  lock([(.025,.303,-.265),(.095,.460,-.360),(.138,.397,-.500),(.163,.195,-.583),(.115,-.025,-.575),(.056,-.194,-.483)],[.082,(.134,.116),(.161,.136),(.135,.117),(.091,.078),.003],'hair_mid')
  lock([(.086,.406,-.365),(.178,.339,-.478),(.209,.119,-.553),(.172,-.097,-.500)],[.057,.080,.065,.002],'hair')
  m.ell(H((.047,.364,-.318)),(.116,.045,.131),'white','head',rows=18)
 else:
  # Swept fringe following the scalp; broad tapered strokes with a natural side part.
  lock([(-.27,.17,-.18),(-.31,.267,-.066),(-.236,.348,.110),(-.136,.315,.251),(.015,.190,.350),(.062,.129,.320)],[.040,(.072,.067),(.081,.070),(.084,.069),(.055,.038),.001],'hair_mid')
  lock([(-.18,.26,-.22),(-.15,.348,-.105),(-.038,.393,.046),(.067,.327,.225),(.147,.205,.327)],[.042,(.083,.060),(.082,.068),(.077,.060),.002],'hair')
  lock([(-.04,.29,-.25),(.070,.384,-.124),(.182,.356,-.002),(.258,.234,.196),(.251,.134,.258)],[.041,(.077,.059),(.084,.066),(.065,.052),.001],'hair_mid')
  lock([(.15,.22,-.207),(.269,.287,-.153),(.326,.207,-.022),(.314,.059,.103)],[.035,.066,.065,.002],'hair')
  lock([(-.286,.195,-.165),(-.334,.213,-.057),(-.340,.094,.070),(-.309,-.060,.082)],[.035,.061,.059,.001],'hair_dark')
  lock([(-.100,.306,-.22),(-.17,.36,-.20),(-.236,.336,-.102),(-.286,.267,.013)],[.033,.056,.050,.001],'hair_mid')
 # Racket, accurately attached to wrist bone, with finely spaced string bed and grip windings.
 a=s['arms'][1];grip=V(a['hand']);d=V(s['racket']);side=normal(d.cross(V((0,0,1))));face=normal(side.cross(d));center=grip+d*.485
 R=lambda a,b: center+side*a+d*b
 m.loft([grip-d*.110,grip-d*.088,grip+d*.123,grip+d*.145],[.025,.034,.032,.029],'grip','hand.R',segments=16,sides=18,guide=face)
 m.loft([grip+d*.140,grip+d*.180,center-d*.222],[.015,.012,.012],'metal','hand.R',segments=13,sides=14,guide=face)
 for j in range(6):
  t=-.080+j*.035;pts=[grip+d*(t+.006*i/15)+side*.033*cos(i*2*pi/15)+face*.033*sin(i*2*pi/15) for i in range(16)];m.line(pts,.0033,'shoe_dark','hand.R',6)
 ring=[R(.153*cos(j*2*pi/56),.219*sin(j*2*pi/56)) for j in range(57)]
 m.loft(ring,[.016]*len(ring),'racket','hand.R',segments=76,sides=14,guide=face)
 m.line([R(.147*cos(j*2*pi/54),.211*sin(j*2*pi/54))+face*.012 for j in range(55)],.004,'metal','hand.R',6)
 for j in range(-5,6):
  k=j/6;q=sqrt(1-k*k)
  m.loft([R(.149*k,-.215*q),R(.149*k,.215*q)],[.003,.003],'strings','hand.R',segments=2,sides=6)
  m.loft([R(-.149*q,.215*k),R(.149*q,.215*k)],[.003,.003],'strings','hand.R',segments=2,sides=6)
 return m.finish('SoftClay_'+style+('_Studio' if detail else '_Court'),mats,arm)

def make_arm():
 arm_data=bpy.data.armatures.new('CourtLab skeleton');arm=bpy.data.objects.new('SoftClay_Rig',arm_data);bpy.context.collection.objects.link(arm);arm.show_in_front=True
 bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
 # A genuine joint rig; rest matrices are independent from the pose samples.
 for name,(a,b) in bone_points(READY).items():
  x=arm_data.edit_bones.new(name);x.head=B(a);x.tail=B(b)
  if (x.tail-x.head).length<.01:x.tail=x.head+Vector((0,0,.1))
 bpy.ops.object.mode_set(mode='OBJECT');arm.select_set(False);return arm

def actions(arm):
 rest=bone_points(READY);arm.animation_data_create()
 scene=bpy.context.scene;scene.render.fps=30
 for name,frames in DATA['clips'].items():
  act=bpy.data.actions.new(name);act.use_fake_user=True;arm.animation_data.action=act
  for j,s in enumerate(frames):
   frame=j+1
   points=bone_points(s)
   for bone,(a,b) in points.items():
    p=arm.pose.bones[bone];ra,rb=rest[bone]
    goal=B(b-a);old=B(rb-ra);q=old.rotation_difference(goal)
    if bone in ('spine','pelvis','neck','head'):q=Quaternion((0,0,1),float(s['twist'])*({'spine':1,'pelvis':.45,'neck':.25,'head':.15}[bone]))@q
    if bone=='head' and s.get('actor'):
     phase=s.get('phase',0);high=s.get('shot') in ('smash','clear','drop');pitch=(-.15 if high else .11)*sin(pi*min(1,phase/.65));q=Quaternion((1,0,0),pitch)@q
    if bone=='hand.R' and s.get('actor'):
     # Turn the racket face during the swing without moving its contact center.
     pronation=.55*s['twist']+.18*sin(pi*min(1,s['phase']/.65));q=Quaternion(goal.normalized(),pronation)@q
    # Wrist pronation and foot angles are encoded in the actual transform clips.
    mat=Matrix.Translation(B(a))@q.to_matrix().to_4x4()@Matrix.Translation(-B(ra))@arm.data.bones[bone].matrix_local
    p.matrix=mat;p.rotation_mode='QUATERNION'
    p.keyframe_insert(data_path='location',frame=frame,group=bone);p.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=bone)
  for fc in act.fcurves:
   for kp in fc.keyframe_points:kp.interpolation='LINEAR'
  print('CLIP',name,len(frames))
  arm.animation_data.action=None
 arm.animation_data.action=bpy.data.actions.get('ready');scene.frame_set(1);bpy.context.view_layer.update()

def render(obj,arm,style):
 scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
 scene.render.resolution_x=740;scene.render.resolution_y=840;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False;scene.world.color=(.24,.24,.24)
 scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
 def aim(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add(location=(1.3,-6.0,2.10));camera=bpy.context.object;aim(camera,(0,-.055,1.13));camera.data.lens=60;scene.camera=camera
 for loc,power,size,color in [((-3,-4,5),640,4.2,(1,.87,.73)),((3,-1,3.3),360,3.4,(.79,.90,1)),((0,3,4),520,3,(1,.80,.62))]:
  bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=color;aim(l,(0,0,1))
 floor=bpy.data.materials.new('Green court');floor.diffuse_color=(.065,.21,.13,1);floor.use_nodes=True;floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.065,.21,.13,1)
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.025));bpy.context.object.data.materials.append(floor)
 scene.render.filepath=os.path.join(DIR,style+'-render.png');bpy.ops.render.render(write_still=True)
def reset():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for action in list(bpy.data.actions):bpy.data.actions.remove(action)
 for m in list(bpy.data.materials):bpy.data.materials.remove(m)
if __name__=='__main__':
 args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['male','studio']
 style=args[0];detail=args[1]=='studio';reset();mats=create_mats();arm=make_arm();mesh=model(style,detail,mats,arm);actions(arm)
 print('ASSET',style,detail,len(mesh.data.vertices),len(mesh.data.polygons),flush=True)
 # Export actual GLB with skin, named action clips, and PBR material slots.
 path=os.path.join(DIST,'softclay-'+style+('-studio.glb' if detail else '-court.glb'))
 bpy.ops.object.select_all(action='DESELECT');arm.select_set(True);mesh.select_set(True);bpy.context.view_layer.objects.active=arm
 bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_optimize_animation_size=True,export_materials='EXPORT',export_yup=True)
 if detail and 'render' in args:render(mesh,arm,style)
 print('SAVED',path,flush=True)
