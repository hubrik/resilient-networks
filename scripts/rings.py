# Makes the pictures in assets/rings: a person at the centre of four rings, drawn with Blender.
#   pip install bpy pillow
#   python3 scripts/rings.py /tmp/rings 1200 64
# It draws each ring by itself, once dim and once lit, and the person, so that src/components/Rings.tsx can lift a ring out of
# the picture. Copy /tmp/rings/webp to assets/rings, and the numbers it prints to LAYERS in Rings.tsx.
import bpy, math, sys
from mathutils import Vector
out=sys.argv[1]; W=int(sys.argv[2]); S=int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils; addon_utils.enable('cycles')
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=S; sc.cycles.use_denoising=True
sc.cycles.device='CPU'; sc.render.film_transparent=True
sc.render.resolution_x=W; sc.render.resolution_y=int(W*0.58); sc.view_settings.view_transform='Standard'
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(name,h,rough=.45,emit=0,coat=.3):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(h); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Emission Color'].default_value=lin(h); b.inputs['Emission Strength'].default_value=emit
    return m
dim=mat('dim','2f7099',.55); person=mat('person','ff5a1f',.42,.10); pdim=person
lit=[mat('l0','efe9dd',.5,.05),mat('l1','ff6a2b',.5,.12),mat('l2','ff9558',.5,.10),mat('l3','ffbf92',.5,.08)]
def ring(name,r0,r1,h,bev,z=0):
    # profile lathe with rounded corners
    n=8; pts=[]
    def arc(cx,cz,a0,a1):
        for i in range(n+1):
            a=a0+(a1-a0)*i/n; pts.append((cx+bev*math.cos(a),cz+bev*math.sin(a)))
    arc(r1-bev,bev,-math.pi/2,0); arc(r1-bev,h-bev,0,math.pi/2)
    if r0>0: arc(r0+bev,h-bev,math.pi/2,math.pi); arc(r0+bev,bev,math.pi,1.5*math.pi)
    else: pts.append((0.0001,h)); pts.append((0.0001,0))
    N=256; v=[];f=[];m=len(pts)
    for i in range(N):
        a=2*math.pi*i/N
        v+=[(p[0]*math.cos(a),p[0]*math.sin(a),p[1]+z) for p in pts]
    for i in range(N):
        for j in range(m):
            f.append((i*m+j,((i+1)%N)*m+j,((i+1)%N)*m+(j+1)%m,i*m+(j+1)%m))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.data.materials.append(dim); return o
R=[ring('r0',0,.98,.46,.09),ring('r1',1.22,1.92,.34,.09),ring('r2',2.16,2.86,.22,.08),ring('r3',3.10,3.80,.12,.055)]
# person: soft shapes, one mesh for each piece of clothing
shirt=mat('shirt','ff5a1f',.6,.06,.05); pants=mat('pants','173f63',.65,.03,.05); skin=mat('skin','f5f2eb',.5,.06,.15); shoe=mat('shoe','ffffff',.5,.05,.15)
parts=[]; pieces=[]
def sph(p,r,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=20,radius=r,location=p); o=bpy.context.object; o.scale=s; parts.append(o)
def cap(a,b,r0,r1,n=12,s=(1,1,1)):
    a=Vector(a);b=Vector(b)
    for i in range(n+1): sph(a.lerp(b,i/n),r0+(r1-r0)*i/n,s)
def piece(m,vox=.012,it=10):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    if len(parts)>1: bpy.ops.object.join()
    o=bpy.context.object; parts.clear()
    rm=o.modifiers.new('r','REMESH'); rm.mode='VOXEL'; rm.voxel_size=vox; rm.use_smooth_shade=True
    sm=o.modifiers.new('s','SMOOTH'); sm.factor=.5; sm.iterations=it
    o.data.materials.clear(); o.data.materials.append(m); pieces.append(o)
for s in (-1,1):
    cap((s*.125,0,.16),(s*.115,0,.70),.095,.125)
cap((-.07,0,.74),(.07,0,.74),.17,.17,8,(1,.88,.85)); piece(pants)
for s in (-1,1): sph((s*.13,-.055,.075),.10,(1,1.5,.72))
piece(shoe,.01,6)
cap((-.05,0,.86),(-.09,0,1.24),.20,.20,10,(1,.84,1)); cap((.05,0,.86),(.09,0,1.24),.20,.20,10,(1,.84,1))
cap((-.21,0,1.31),(.21,0,1.31),.115,.115)
for s in (-1,1):
    cap((s*.25,0,1.30),(s*.335,.01,1.04),.10,.088); cap((s*.335,.01,1.04),(s*.335,-.055,.83),.088,.082)
piece(shirt)
for s in (-1,1): sph((s*.335,-.075,.725),.08,(.9,1,1.15))
piece(skin,.01,6)
cap((0,0,1.36),(0,-.005,1.52),.085,.085,6); sph((0,-.01,1.72),.235,(.94,.98,1.08)); piece(skin,.011,8)
root=bpy.data.objects.new('root',None); sc.collection.objects.link(root)
for o in pieces: o.parent=root
root.location=(0,0,.46); root.scale=(1.28,)*3; root.rotation_euler.z=math.radians(-16)
# light
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=lin('9cc9ea'); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(loc,e,size,c):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=lin(c)[:3]; o=bpy.data.objects.new('a',l); o.location=loc; sc.collection.objects.link(o)
    o.rotation_euler=(Vector((0,0,.6))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-5,-5,8),620,3,'fff1e0'); area((6,3,5),330,3,'bfe3ff'); area((0,-8,3),120,5,'ffffff')
cam=bpy.data.cameras.new('c'); cam.lens=60; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
co.location=(0,-14.6,8.6); co.rotation_euler=(Vector((0,0,.55))-co.location).to_track_quat('-Z','Y').to_euler()
def shot(n): sc.render.filepath=f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
# Each thing alone, whole, as if nothing stood in front of it. The rest still casts its light and shade on it.
def alone(keep,n):
    for o in (*R,*pieces): o.visible_camera = o in keep
    shot(n)
for i,name in enumerate(('you','family','near','town')):
    alone([R[i]],name)
    R[i].data.materials[0]=lit[i]; alone([R[i]],name+'-lit'); R[i].data.materials[0]=dim
alone(pieces,'person')
# Where the middle of each ring is in the picture: the half below it is in front of whatever stands inside.
from bpy_extras.object_utils import world_to_camera_view
mid=[(1-world_to_camera_view(sc,co,Vector((0,0,h/2))).y)*sc.render.resolution_y for h in (.46,.34,.22,.12)]
from PIL import Image
import os
names=('you','family','near','town','person'); pic=lambda n: Image.open(f'{out}/{n}.png').convert('RGBA')
box=lambda n: pic(n).getchannel('A').point(lambda a: 255 if a>8 else 0).getbbox()
boxes={n:box(n) for n in names}; all4=[f(b[k] for b in boxes.values()) for k,f in enumerate((min,min,max,max))]
os.makedirs(f'{out}/webp',exist_ok=True); w,h=all4[2]-all4[0],all4[3]-all4[1]
print('SHAPE',w,h)
for i,n in enumerate(names):
    b=boxes[n]
    for x in ((n,) if n=='person' else (n,n+'-lit')): pic(x).crop(b).save(f'{out}/webp/{x}.webp',quality=84,method=6,alpha_quality=92)
    print(n,'x',b[0]-all4[0],'y',b[1]-all4[1],'w',b[2]-b[0],'h',b[3]-b[1],*(('mid',round(mid[i]-b[1])) if i<4 else ()))
