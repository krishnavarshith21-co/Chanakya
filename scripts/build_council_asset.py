"""Reconstruct the approved single-view instrument as editable Blender mesh groups.
Run: blender --background --python scripts/build_council_asset.py -- <project-root>
Coordinates below use Three.js Y-up; conversion is centralized in bvec().
No reference-image pixels are used in the model or its textures.
"""
import bpy, math, sys, os, json
from mathutils import Vector, Matrix
ROOT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.getcwd()
OUT = os.path.join(ROOT, 'public/models')
os.makedirs(OUT, exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
PHI, DIST, SCALE = .10, 32., 150.

def bvec(v): return (v[0], -v[2], v[1])
def refpoint(x,y,depth=0):
    u=(x-1070)/SCALE*(1-depth/DIST); v=(480-y)/SCALE*(1-depth/DIST)
    return Vector((u, v*math.cos(PHI)+depth*math.sin(PHI), -v*math.sin(PHI)+depth*math.cos(PHI)))
def material(name,color,metal,rough):
    m=bpy.data.materials.new(name); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    return m
mats={
 'Titanium':material('Titanium',(.25,.235,.215),.92,.28),
 'Pedestal':material('Pedestal',(.095,.105,.112),.95,.29),
 'Champagne':material('Champagne',(.66,.45,.22),.96,.21),
 'Polished_edge':material('Polished_edge',(.76,.63,.42),.96,.15),
 'Ceramic':material('Ceramic',(.012,.014,.017),.23,.30),
 'Etching':material('Etching',(.5,.38,.22),.75,.36),
 'Silver':material('Silver',(.35,.36,.35),.92,.27),
 'Optical_glass':material('Optical_glass',(.64,.59,.52),0,.035),
}
glass=mats['Optical_glass'].node_tree.nodes.get('Principled BSDF')
glass.inputs['Transmission Weight'].default_value=1;glass.inputs['IOR'].default_value=1.46
mats['Ceramic'].node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.32

def group(name):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);return o
root=group('CHANAKYA_COUNCIL')
groups={n:group(n) for n in ['Base','Axle','Orbit','Meridian','Engravings','Core']}
for g in groups.values():g.parent=root

def mesh(name,verts,faces,mat,parent,bevel=0,uvs=None):
    me=bpy.data.meshes.new(name);me.from_pydata([bvec(v) for v in verts],[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);ob.parent=parent;ob.data.materials.append(mats[mat])
    for poly in me.polygons:poly.use_smooth=True
    if uvs:
        uv=me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:uv.data[li].uv=uvs[me.loops[li].vertex_index]
    if bevel:
        mod=ob.modifiers.new('Machined edge radius','BEVEL');mod.width=bevel;mod.segments=3
        mod=ob.modifiers.new('Weighted manufactured normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return ob

def lathe(name,profile,mat,parent,center=(0,0,0),segments=128,closed=False,transform=None,bevel=0):
    verts=[];uvs=[];faces=[];c=Vector(center);np=len(profile)
    for i in range(segments+1):
        a=2*math.pi*i/segments
        for j,(r,h) in enumerate(profile):
            v=Vector((r*math.cos(a),h,r*math.sin(a)))
            if transform:v=transform@v
            verts.append(v+c);uvs.append((i/segments,j/max(1,np-1)))
    for i in range(segments):
        for j in range(np if closed else np-1):
            k=(j+1)%np;faces.append((i*np+j,(i+1)*np+j,(i+1)*np+k,i*np+k))
    return mesh(name,verts,faces,mat,parent,bevel,uvs)

def rod(name,a,b,r,mat,parent):
    a,b=Vector(a),Vector(b);axis=(b-a).normalized();u=axis.cross(Vector((0,1,0)))
    if u.length<.01:u=axis.cross(Vector((1,0,0)))
    u.normalize();v=axis.cross(u);verts=[]
    for p in [a,b]:
        for i in range(12):verts.append(p+r*(math.cos(i*math.tau/12)*u+math.sin(i*math.tau/12)*v))
    faces=[(i,(i+1)%12,(i+1)%12+12,i+12) for i in range(12)]
    faces.extend([tuple(range(11,-1,-1)),tuple(range(12,24))])
    return mesh(name,verts,faces,mat,parent,.002)

# Low machined pedestal: custom revolved edge/chamfer profile rather than a cylinder primitive.
basecenter=Vector((-.22,.13,0))
lathe('Pedestal_shell',[(2.05,-1.70),(2.10,-1.675),(2.10,-1.35),(2.08,-1.315),(2.04,-1.30),(.001,-1.30),(.001,-1.70)],'Pedestal',groups['Base'],basecenter,192,True,bevel=.008)
lathe('Pedestal_silver_lip',[(2.085,-1.34),(2.10,-1.338),(2.10,-1.322),(2.075,-1.311)],'Silver',groups['Base'],basecenter,192,True)
# Deck discs, millwork and central axle. Axis is subtly forward of the pedestal center.
for name,pr,mat in [
 ('Foot_flange',[(.001,-1.30),(.69,-1.30),(.71,-1.28),(.70,-1.265),(.001,-1.265)],'Champagne'),
 ('Gear_drum',[(.001,-1.265),(.47,-1.265),(.49,-1.245),(.49,-1.11),(.46,-1.09),(.001,-1.09)],'Champagne'),
 ('Upper_flange',[(.001,-1.10),(.58,-1.10),(.60,-1.085),(.58,-1.065),(.001,-1.065)],'Polished_edge'),
 ('Axle_column',[(.001,-1.10),(.15,-1.10),(.16,-1.07),(.16,-.56),(.24,-.53),(.25,-.50),(.001,-.50)],'Champagne'),
 ('Crystal_seat',[(.001,-.53),(.27,-.53),(.34,-.48),(.35,-.44),(.29,-.425),(.001,-.425)],'Polished_edge')]:
    pr=[(r,h+.13*min(1,max(0,(-h-.53)/.55))) for r,h in pr]
    lathe(name,pr,mat,groups['Axle'],segments=112,closed=True,bevel=.004)
for i in range(100):
    a=math.tau*i/100;r=.493
    rod('Gear_knurl_%03d'%i,(r*math.cos(a),-1.11,r*math.sin(a)),(r*math.cos(a),-.985,r*math.sin(a)),.0025,'Etching',groups['Axle'])
# Broad oblique scale ring, with independent bright edges and restrained ruled ticks.
from mathutils import Euler
rot=Euler((.22,0,.12),'XYZ').to_matrix();ringcenter=Vector((.04,.21,0));R=2.67
profile=[(R-.15,-.025),(R+.15,-.025),(R+.155,-.012),(R+.155,.015),(R+.145,.028),(R-.145,.028),(R-.155,.015),(R-.155,-.012)]
lathe('Broad_titanium_dial',profile,'Titanium',groups['Orbit'],ringcenter,256,True,rot,.003)
for r,name in [(R+.15,'Outer'),(R-.15,'Inner')]:
    lathe(name+'_gold_bead',[(r-.005,.018),(r+.005,.018),(r+.006,.031),(r-.006,.031)],'Polished_edge',groups['Orbit'],ringcenter,256,True,rot)
for i in range(300):
    a=math.tau*i/300;long=i%10==0;mid=i%5==0
    r0=R+(.025 if long else .06 if mid else .085);r1=R+.13
    aa=rot@Vector((r0*math.cos(a),.032,r0*math.sin(a)))+ringcenter
    bb=rot@Vector((r1*math.cos(a),.032,r1*math.sin(a)))+ringcenter
    rod('Dial_tick_%03d'%i,aa,bb,.0022 if long else .0012,'Etching',groups['Orbit'])
# Meridian: a tapered ribbon swept along the silhouette measured from the approved view.
# Depth is inferred from one photograph; endpoints are not intended as hidden-side ground truth.
anchors=[(1200,236,-.5),(1127,217,-.7),(1011,286,.0),(925,398,1.0),(907,456,1.4),(952,498,1.6),(1063,542,1.3),(1178,493,.8),(1252,372,-.2),(1264,294,-.6)]
points=[refpoint(*p) for p in anchors]
def spline(t):
    n=len(points);f=t*n;i=int(f)%n;u=f-int(f)
    p0,p1,p2,p3=[points[(i+k)%n] for k in [-1,0,1,2]]
    return .5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u*u*u)
verts=[];faces=[];uvs=[];N=256
for i in range(N+1):
    t=i/N;p=spline(t%1);tangent=(spline((t+.0001)%1)-spline((t-.0001)%1)).normalized()
    normal=Vector((0,.10,1));side=tangent.cross(normal).normalized()
    # Broad visible champagne face on the near-left sweep; finely tapered rear return.
    width=.036+.045*max(0,math.sin(t*math.tau))
    for j,(sw,depth) in enumerate([(-1,-.012),(1,-.012),(1,.012),(-1,.012)]):
        verts.append(p+side*width*sw+normal*depth);uvs.append((t,j/3))
for i in range(N):
    for j in range(4):faces.append((i*4+j,(i+1)*4+j,(i+1)*4+(j+1)%4,i*4+(j+1)%4))
mesh('Tapered_meridian_ribbon',verts,faces,'Champagne',groups['Meridian'],.006,uvs)
# Node housings share a shaped ceramic cap and precision-turned double collar.
node_refs={'KAVACH':(1200,212,-.5),'DRISHTI':(1378,304,-1.6),'NITI':(1395,430,.9),'ARTHA':(1215,530,2.0),'TARKA':(868,531,2.0),'SANDHI':(713,442,.4),'MANTHAN':(824,331,-2.1)}
node_world={}
for name,(x,y,z) in node_refs.items():
    pos=refpoint(x,y,z);node_world[name]=pos
    g=group('Node_'+name);g.parent=root;g.location=bvec(pos)
    rad=.26
    profile=[(.001,rad)]+[(rad*math.sin(a),rad*math.cos(a)) for a in [i*(1.94/40) for i in range(1,41)]]
    lathe(name+'_ceramic_cap',profile,'Ceramic',g,segments=80,bevel=0)
    lathe(name+'_turned_cup',[(.001,-.215),(.13,-.215),(.16,-.19),(.225,-.165),(.251,-.12),(.25,-.09),(.22,-.085),(.001,-.085)],'Champagne',g,segments=80,closed=True,bevel=.003)
    lathe(name+'_equatorial_trim',[(.246,-.09),(.264,-.09),(.267,-.079),(.263,-.068),(.246,-.068)],'Polished_edge',g,segments=96,closed=True,bevel=.002)
    lathe(name+'_socket',[(.09,-.215),(.09,-.32),(.07,-.34),(.035,-.34),(.035,-.215)],'Champagne',g,segments=48,closed=True,bevel=.004)
    if name!='KAVACH':
        angle=math.atan2(pos.z,pos.x)
        anchor=rot@Vector((R*math.cos(angle),.03,R*math.sin(angle)))+ringcenter
        rod(name+'_mount',pos+Vector((0,-.29,0)),anchor,.035,'Champagne',groups['Orbit'])
        # Slim tension members meet the axial assembly below the optical volume.
        hub=Vector((.39*math.cos(angle),-.69,.39*math.sin(angle)))
        rod('Connection_'+name,hub,pos+Vector((0,-.24,0)),.009,'Silver',groups['Orbit'])
    else:
        rod('Connection_KAVACH',pos+Vector((0,-.24,0)),refpoint(1188,317,-1.1),.010,'Silver',groups['Meridian'])
# Supporting legs terminate on physical feet on the pedestal deck.
for name,foot in [('TARKA',(-1.05,-1.17,1.65)),('ARTHA',(.48,-1.17,1.65)),('NITI',(1.04,-1.17,.65)),('MANTHAN',(-1.0,-1.17,-1.25))]:
    a=node_world[name]+Vector((0,-.31,0));f=Vector(foot)
    rod('Support_'+name,f,a,.019 if name in ['TARKA','ARTHA'] else .012,'Champagne',groups['Orbit'])
    lathe('Bolted_foot_'+name,[(.001,0),(.10,0),(.11,.012),(.09,.036),(.04,.045),(.001,.045)],'Polished_edge',groups['Base'],f,48,True,bevel=.002)
# Rear tension line through two actual mounting points, as in the reference.
rod('Upper_tension',node_world['MANTHAN']+Vector((0,-.1,0)),node_world['KAVACH']+Vector((0,-.23,0)),.008,'Silver',groups['Meridian'])
# Optical core: smooth closed UV mesh (no painted sphere image).
corepos=refpoint(1070,418,0)
bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=80,radius=.86,location=bvec(corepos))
core=bpy.context.object;core.name='Optical_core';core.parent=groups['Core'];core.data.materials.append(mats['Optical_glass'])
for f in core.data.polygons:f.use_smooth=True
# Fine internal meridians and offset latitude etchings, built as curves then mesh.
for i in range(7):
    q=Euler([(.2,.35,-.5),(.3,-.5,.7),(.8,.9,.1),(1.4,.1,-.5),(.2,1.2,1),(1.2,.7,.8),(.7,1.3,-.9)][i],'XYZ').to_matrix()
    rr=.817-(i%3)*.025
    bpy.ops.curve.primitive_bezier_circle_add(radius=rr)
    o=bpy.context.object;o.name='Internal_engraving_%02d'%i
    # Explicit 3D paths avoid exporting curve-only objects.
    bpy.data.objects.remove(o,do_unlink=True)
    pts=[corepos+q@Vector((rr*math.cos(j*math.tau/128),rr*math.sin(j*math.tau/128),0)) for j in range(129)]
    cu=bpy.data.curves.new('engraving','CURVE');cu.dimensions='3D';cu.resolution_u=1;cu.bevel_depth=.0016 if i%2 else .0021;cu.bevel_resolution=1
    sp=cu.splines.new('POLY');sp.points.add(len(pts)-1)
    for p,v in zip(sp.points,pts):p.co=(*bvec(v),1)
    o=bpy.data.objects.new('Internal_engraving_%02d'%i,cu);bpy.context.collection.objects.link(o);o.parent=groups['Engravings'];o.data.materials.append(mats['Etching'])
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False)
# Consistent outward normals and batched repeated mechanical details.
import bmesh
for ob in list(bpy.data.objects):
    if ob.type == 'MESH':
        bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        # Split normals at machined corners instead of smoothing across the entire cross-section.
        for edge in bm.edges:
            if len(edge.link_faces)==2 and edge.calc_face_angle() > math.radians(28):edge.smooth=False
        bm.to_mesh(ob.data);bm.free()
for prefix in ['Dial_tick_', 'Gear_knurl_']:
    parts=[ob for ob in bpy.data.objects if ob.name.startswith(prefix)]
    bpy.ops.object.select_all(action='DESELECT')
    for ob in parts:ob.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();parts[0].name=prefix+'batched'
# Retain a reference-matching camera in the editable .blend (the browser recomputes the frustum responsively).
bpy.ops.object.camera_add(location=bvec((0,DIST*math.sin(PHI),DIST*math.cos(PHI))))
cam=bpy.context.object;cam.name='Reference_camera';direction=Vector((0,0,0))-cam.location;cam.rotation_euler=direction.to_track_quat('-Z','Y').to_euler();cam.data.lens=82
bpy.context.scene.camera=cam
# Save editable source, then only the instrument into GLB.
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'chanakya-council.blend'))
bpy.ops.object.select_all(action='DESELECT')
for ob in root.children_recursive:ob.select_set(True)
root.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'chanakya-council.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
with open(os.path.join(OUT,'council-anchors.json'),'w') as f:json.dump({k:list(v) for k,v in node_world.items()},f,indent=2)
print('CHANAKYA_MODEL_EXPORTED',len(root.children_recursive),'objects')
