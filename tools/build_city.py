"""Run from the project root: blender -b -t 2 -P tools/build_city.py -- /path/to/GalliGrid.blend"""
import json
from pathlib import Path
import sys
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
models = {}
palette = {
    'plaster': '71849A', 'glass': '326788', 'balcony': '668099',
    'stone': '7B8087', 'steel': '4E6479', 'trim': '99ACBD',
    'vent': '29384B', 'tile': 'A86046', 'pool': '2FA1B0',
    'crown': '79D6ED', 'concrete': '526478', 'solar': '193D5E'
}
materials = {}
for key, color in palette.items():
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = [pow(c / 255, 2.2) for c in bytes.fromhex(color)] + [1]
    materials[key] = mat


def start(name, width, depth, height):
    global W,D,H,collection
    W,D,H = width,depth,height
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    models[name] = []


def part(name, vertices, faces, material, detail=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(materials[material])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location.x = (len(models)-1)*60
    collection.objects.link(obj)
    # Export local coordinates relative to each parcel, in painter's order.
    # The map uses a south-positive y axis. Reverse y in Blender's local space.
    models[collection.name].append({
        'material':mesh.materials[0].name, 'lod':detail,
        'v':[[round(v.co.x/W+.5,5), round(.5-v.co.y/D,5), round(v.co.z/H,5)] for v in mesh.vertices],
        'f':[list(p.vertices) for p in mesh.polygons if p.normal.z >= 0]
    })


def box(name, mat, z, h, w=1, d=1, x=0, y=0, detail=0, taper=1):
    vertices = [((x+u*w*t)*W,-(y+v*d*t)*D,l) for t,l in [(1,z),(taper,z+h)]
                for u,v in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
    faces = [(i, i+4, (i+1)%4+4, (i+1)%4) for i in range(4)]
    part(name, vertices, faces+[(4,7,6,5),(0,1,2,3)], mat, detail)


def plant(z,scale=1):
    box('Lift shaft','concrete',z,3.4,.31*scale,.29*scale,-.08,0,1)
    box('Cap','trim',z+3.4,.35,.33*scale,.31*scale,-.08,0,1)
    for offset in [-.075,.075]:
        box('Compressor','steel',z,1.25,.14*scale,.12*scale,.205,offset,2)
        box('Grille','vent',z+1.25,.12,.10*scale,.08*scale,.205,offset,2)


start('Arcade',36,29,23)
box('Retail frontage','glass',0,4.2)
box('Arcade canopy','trim',4.2,.6,1.04,1.04)
box('Flats','plaster',4.8,17.6,.93,.93)
box('Parapet','trim',22.4,.6,.98,.98)
box('Terrace','concrete',23,.05,.91,.91)
plant(23)
box('Photovoltaics','solar',23,.7,.56,.15,0,-.28,2)

start('Courtyard',27,33,34)
box('Foundation','stone',0,4)
box('Apartments','balcony',4,25,.98,.94)
box('Penthouse','plaster',29,5,.78,.73)
plant(34,.9)

start('Terrace',41,33,16)
box('Shops','plaster',0,10)
box('Setback','stone',10,6,.63,.94,-.15)
box('Rooftop terrace','pool',10,.1,.18,.55,.29,0,1)
box('Plant','steel',16,2,.17,.22,-.28,-.18,1)
box('Roof garden','solar',16,.55,.36,.16,-.12,.24,2)

start('Mill',36,23,13)
box('Masonry','stone',0,9)
box('Clay hipped roof','tile',9,4,1.05,1.05,taper=.16)
box('Ridge','trim',13,.25,.18,.06,detail=2)

start('Exchange',38,42,64)
box('Podium','plaster',0,10)
box('Curtain wall','glass',10,42,.78,.81)
box('Sky lobby','steel',52,2,.83,.86)
box('Offices','glass',54,10,.69,.71)
box('Illuminated cornice','crown',64,.65,.70,.72)
plant(64.65,.75)
box('Aerial','trim',68,8,.014,.014,detail=2)

start('Residency',34,37,48)
box('Lobby','glass',0,6)
box('Balconies','balcony',6,32,.92,.93)
box('Roof deck','trim',38,.8,.97,.96)
box('Duplex','glass',38.8,9.2,.68,.8,-.08)
plant(48,.72)

start('Interchange',86,24,19)
box('Concourse','glass',0,12)
box('Eaves','steel',12,1,1.05,1.08)
for j in range(3):
    box('Platform canopy','trim',13,5,.32,1.08,(j-1)*.34,0,taper=.56)
    box('Skylight','solar',18,1,.11,.84,(j-1)*.34,0)

# In the editable Blender scene use geometry for the facade details.
# In the browser these are replaced by cached window and balcony textures.
def facade_geometry():
    import random
    rng = random.Random(97)
    for name, rgb in [('Night glazing', (.011,.046,.086)), ('Warm glazing', (1,.55,.19))]:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*rgb,1)
        mat.metallic = .38
        mat.roughness = .24
        materials[name] = mat
    for block in bpy.data.collections:
        for obj in list(block.objects):
            mat = obj.active_material.name
            if mat not in ['plaster', 'stone', 'glass', 'balcony']:
                continue
            verts, faces, ids = [], [], []
            for wall in obj.data.polygons[:4]:
                a,b,c,d = (obj.data.vertices[i].co for i in wall.vertices)
                width, height = (d-a).length, (b-a).length
                along, up, normal = (d-a).normalized(), (b-a).normalized(), wall.normal

                def panel(x, y, w, h, depth, index):
                    start = len(verts)
                    for z in (0,depth):
                        for u,v in [(0,0),(1,0),(1,1),(0,1)]:
                            verts.append(a+along*(x+u*w)+up*(y+v*h)+normal*z)
                    for f in [(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:
                        faces.append([start+k for k in f])
                        ids.append(index)

                floors = max(1,round(height/3.8))
                bays = max(1,round(width/(3 if mat=='glass' else 4.4)))
                w,h = width/bays, height/floors
                for row in range(floors):
                    for col in range(bays):
                        margin = .04 if mat == 'glass' else .18
                        panel(w*(col+margin), h*(row+.18), w*(1-2*margin), h*.68,
                              .065, int(rng.random()<.16))
                        panel(w*(col+.49),h*(row+.18),.07,h*.68,.085,2)
                    if mat=='balcony':
                        panel(0,row*h,width,.22,1.24,2)
                        panel(0,row*h+1.05,width,.085,1.24,2)
            mesh = bpy.data.meshes.new('Window bays')
            mesh.from_pydata(verts,[],faces)
            for material in ['Night glazing','Warm glazing','trim']:
                mesh.materials.append(materials[material])
            for face,idx in zip(mesh.polygons,ids):
                face.material_index = idx
            mesh.update()
            windows = bpy.data.objects.new('Windows and railings',mesh)
            windows.parent = obj
            block.objects.link(windows)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.region_3d.view_location = (180,0,28)
                view.region_3d.view_distance = 300
                view.shading.color_type = 'MATERIAL'
                view.shading.show_cavity = True
                view.overlay.show_overlays = False

Path('lib/buildings.json').write_text(json.dumps(models,separators=(',',':'))+'\n')
if '--' in sys.argv:
    facade_geometry()
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1])
