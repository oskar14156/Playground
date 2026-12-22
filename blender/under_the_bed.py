"""under-the-bed: Reddit horror as a photoreal POV film. blender -b -P blender/under_the_bed.py -- <shot> <out.png> [pct] [samples]"""
import math, os, random, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Euler, Matrix, Vector, noise
import people as P
from pov_kit import *

MX = float(os.environ.get("MX", 1.42)); SGN = float(os.environ.get("SGN", -1)); GLOW = float(os.environ.get("GLOW", 1.5)); EXP = float(os.environ.get("EXP", 1.5))
FPS = int(os.environ.get("FPS", 24))
# length of every shot in seconds, cut to the voice (videos/under-the-bed/edit.json is written from this table)
DUR = dict(first=3.45, boxes=4.40, front=2.65, mail=1.55, sit=4.65, hook=5.65, close=6.55, pick=5.25, talk=4.30, walk=2.45, lock=1.75, shower=1.90, bath=4.60, window=1.55, escape=2.10, street=6.60, police=2.70, officer=5.75, door=5.65)
def N(shot): return round(DUR[shot] * FPS) + 4   # four spare frames for the cut
BED_Z = .53   # clearance under the bed (high frame, storage height)

def the_man(loc=(0, 0, 0)):
    """Curled up on his side, back to the camera (-Y), head to the left (-X)."""
    b, r = P.human("man", age=.62, muscle=.4, weight=.3, height=.5, skin="middleage_caucasian_male", clothes=("male_casualsuit05", "shoes04"), hair="short02")
    for s, a in (("spine05", 6), ("spine04", 8), ("spine03", 9), ("spine02", 9), ("spine01", 7), ("neck01", 4), ("neck02", 4), ("head", 6)): P.bend(r, s, (1, 0, 0), a)
    for s, k in (("L", 1), ("R", -1)):
        up = s == "R"
        P.point(r, f"upperleg01.{s}", (.30 if up else .04, -.90 if up else -.95, .02 if up else .20)); P.point(r, f"lowerleg01.{s}", (.10 if up else .0, .42 if up else .58, -.88)); P.point(r, f"foot.{s}", (.12 if up else 0, -.45, -.88))
        P.point(r, f"upperarm01.{s}", (k * .16, -.75, -.62)); P.point(r, f"lowerarm01.{s}", (-k * .30, -.62, .72))
    r.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(-90), 4, "Y") @ Matrix.Rotation(math.radians(180), 4, "Z") @ Matrix.Rotation(math.radians(-10), 4, "Z")
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); lo = 9; cs = []
    for o in bpy.data.objects:
        if o.name.startswith("man") and o.type == "MESH":
            e = o.evaluated_get(dg); me = e.to_mesh(); q = [e.matrix_world @ v.co for v in me.vertices]; lo = min([lo] + [v.z for v in q]); cs += q; e.to_mesh_clear()
    r.location.z -= lo
    print("MAN x", min(v.x for v in cs), max(v.x for v in cs), "y", min(v.y for v in cs), max(v.y for v in cs), "h", max(v.z for v in cs) - lo)
    return r

def her_arm(shoulder, reach, curl=8):
    """Her right arm, reaching from the camera. `reach` = direction in the room."""
    b, r = P.human("her", gender=0., age=.42, muscle=.4, weight=.4, height=.5, skin="young_caucasian_female", clothes=(), eyes=False)
    A = ["upperarm01.R", "upperarm02.R", "lowerarm01.R", "lowerarm02.R", "wrist.R"] + [f"metacarpal{i}.R" for i in range(1, 5)] + [f"finger{i}-{j}.R" for i in range(1, 6) for j in range(1, 4)]
    W = Matrix.Rotation(math.radians(-90), 4, "X") @ Matrix.Rotation(math.radians(180), 4, "Z"); inv = W.to_3x3().inverted(); d = inv @ Vector(reach).normalized(); up = inv @ Vector((0, 0, 1))
    P.point(r, "upperarm01.R", d); P.point(r, "lowerarm01.R", d - up * .06)
    def across(): return (r.pose.bones["finger5-1.R"].head - r.pose.bones["finger2-1.R"].head).normalized()
    want = d.cross(up).normalized()   # little finger on her right, palm to the floor
    ang = math.degrees(math.atan2(across().cross(want).dot(d), across().dot(want)))
    for bn, k in (("upperarm02.R", .15), ("lowerarm01.R", .25), ("lowerarm02.R", .35), ("wrist.R", .25)): P.bend(r, bn, d, ang * k)
    ax = across()
    for i in range(2, 6):
        for j in (1, 2, 3): P.bend(r, f"finger{i}-{j}.R", ax, SGN * (curl + 3 * i) * (.5 if j == 1 else .9))
    r.matrix_world = W; bpy.context.view_layer.update()
    h = r.matrix_world @ r.pose.bones["upperarm01.R"].head; r.location = Vector(shoulder) - h
    P.keep_only([b], r, A); return r

def phone(loc, rz=0., tilt=(0, 0)):
    rt = link(bpy.data.objects.new("phone", None)); body = box("ph_body", (.0715, .147, .0078), (0, 0, .0039), plain("ph_case", (.02, .02, .022), .35), .0035)
    bpy.ops.mesh.primitive_plane_add(size=1); s = bpy.context.object; s.name = "ph_screen"; s.scale = (.0665, .142, 1); s.location = (0, 0, .0081)
    m = bpy.data.materials.new("screen"); m.use_nodes = True; N = m.node_tree.nodes; t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(ROOT, "blender/assets/call_screen.png"))
    b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = (0, 0, 0, 1); b.inputs["Roughness"].default_value = .08
    m.node_tree.links.new(t.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.3; s.data.materials.append(m)
    g = area("ph_glow", (0, 0, .012), .062, GLOW, (.74, .85, 1), size_y=.135); g.rotation_euler = (math.pi, 0, 0); g.visible_camera = False
    for o in (body, s, g): o.parent = rt
    rt.location = loc; rt.rotation_euler = (*tilt, rz); return rt

def bedroom(dust=True):
    floor = surface("laminate_floor_02", 1.6, .25, dust=.0); under = surface("laminate_floor_02", 1.6, .25, dust=.55)
    wall = surface("painted_plaster_wall", 2.2, .5, tint=(.86, .84, .80)); wood = surface("laminate_floor_03", .9, .3, tint=(.50, .52, .55), dust=.6); linen = surface("rough_linen", .35, .6, tint=(.98, .82, .64)); matt = surface("rough_linen", .22, .5, tint=(.62, .60, .56))
    box("floor", (6, 6, .02), (0, -1.5, -.01), floor, 0); dust and box("floor_under", (2.12, 1.5, .001), (0, .72, .0006), under, 0)
    box("wall", (6, .1, 2.6), (0, 1.55, 1.3), wall, 0); box("wall_l", (.1, 6, 2.6), (-1.65, -1.4, 1.3), wall, 0)
    box("skirting", (6, .016, .07), (0, 1.492, .035), plain("skirt", (.75, .74, .71), .4), .004); box("skirting_l", (.016, 6, .07), (-1.592, -1.4, .035), plain("skirt2", (.75, .74, .71), .4), .004)
    for x in (-1.0, 1.0):
        for y in (.05, 1.4): box("leg", (.07, .07, BED_Z), (x, y, BED_Z / 2), wood, .006)
    for y in (.03, 1.42): box("rail", (2.06, .028, .15), (0, y, BED_Z + .05), wood, .005)
    for x in (-1.02, 1.02): box("rail_e", (.028, 1.4, .15), (x, .72, BED_Z + .05), wood, .005)
    box("beam", (2.0, .05, .04), (0, .72, BED_Z + .0), wood, .003)
    for i in range(15): box("slat", (.075, 1.36, .016), (-.94 + i * .134, .72, BED_Z + .035 + .002 * (i % 3)), wood, .003, (0, 0, .004 * ((i * 7) % 5 - 2)))
    box("mattress", (2.0, 1.36, .2), (0, .72, BED_Z + .15), matt, .05)
    drape("sheet", -1.0, 1.02, -.005, BED_Z - .075, BED_Z + .27, linen, 3.1, .022)
    fluff(900, (-1.0, 1.0), (.0, 1.45), 4)

def breathe(rig, frames, fps, period=3.9, amount=.016):
    """Ribcage of the sleeping-looking man: in 40 %, out 60 %."""
    for f in frames:
        x = (f / fps % period) / period; k = math.sin(math.pi * x / .8) if x < .4 else math.cos(math.pi * (x - .4) / 1.2) if x < 1 else 0
        for b, w in (("spine03", 1.), ("spine02", 1.1)):
            pb = rig.pose.bones[b]; pb.scale = (1 + amount * .6 * w * k, 1, 1 + amount * 1.5 * w * k); pb.keyframe_insert("scale", frame=f)

def hook(n=N("hook"), fps=FPS, t0=0., k=.72, take=False, seed=1):
    """Cheek on the floor: the hand reaches for the phone, then the eyes find a back. It breathes."""
    sc = bpy.context.scene; sc.render.fps = fps; sc.frame_start, sc.frame_end = 0, n - 1
    bedroom(); man = the_man((MX, .70, 0)); ph = phone((.075, .285, .001), .75); ph0 = ph.location.copy(); clutter(); arm = her_arm((.26, -.34, .10), (-.27, 1, -.06))
    model("cardboard_box_01", (-.62, .66, 0), .35, .8)
    area("moon", (2.2, -3.2, 2.2), 1.0, 14, (.55, .68, 1), (0, .2, .2)); area("hall", (-1.2, -3.6, 1.6), .5, 8, (1, .80, .6), (0, 0, 0))
    gl = bpy.data.objects["ph_glow"]; em = bpy.data.materials["screen"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
    sc.view_settings.exposure = EXP + .40; P0 = Vector((.02, -.44, .135)); cam = camera(P0, (.04, .8, .2), 24, 6, 4., .8); a0 = arm.location.copy(); breathe(man, range(-1, n + 1), fps)
    for f in range(-1, n + 1):
        r = f / fps; t = t0 + r * (k or 1) if not t0 or take else t0 + r; tk = ease(r, 1.7, 4.6) if take else 0; see = ease(t, 1.75, 2.75); fr = 1 - .55 * ease(t, 1.75, 2.3)   # she freezes when she sees him
        br = .0035 * math.sin(t * 6.283 / (2.4 - .5 * see))
        pos = P0 + Vector((wobble(t, seed, .012) * fr, .05 * see - .02 + wobble(t, 2, .008) * fr - .30 * tk, br + wobble(t, 3, .007) * fr + .06 * tk))
        look = Vector((.04, .42, -.02)).lerp(Vector((.02, .80, .215)), see) + Vector((wobble(t, 5, .02) * fr, 0, wobble(t, 6, .02) * fr))
        cam.location = pos; cam.rotation_euler = ((look - pos).to_track_quat("-Z", "Y") @ Euler((0, 0, math.radians(6 + wobble(t, 7, 1.6) * fr))).to_quaternion()).to_euler("XYZ", cam.rotation_euler)
        cam.data.dof.focus_distance = .80 + .32 * ease(t, 1.7, 2.4)
        on = .20 + .80 * ease(t, 1.42, 1.62); gl.data.energy = GLOW * on; gl.data.keyframe_insert("energy", frame=f)   # the touch wakes the screen
        em.default_value = 1.3 * (.20 + .80 * ease(t, 1.42, 1.62)); em.keyframe_insert("default_value", frame=f)
        go = ease(t, .1, 1.38); back = 0 if take else ease(t, 3.4, 5.2); pull = Vector((-.01, -.46, .105)) * tk; ph.location = ph0 + pull; ph.keyframe_insert("location", frame=f)
        arm.location = a0 + Vector((.05 * (1 - go), -.17 * (1 - go) - .03 * back, .025 * math.sin(math.pi * go))) + pull + Vector((wobble(t, 11, .0025), wobble(t, 12, .002), wobble(t, 13, .0015, 2))) * (0 if take else 1)
        for o, d in ((cam, "location"), (cam, "rotation_euler"), (cam.data.dof, "focus_distance"), (arm, "location")): o.keyframe_insert(d, frame=f)

def chef_knife():
    """20 cm chef's knife, origin in the middle of the handle, blade along +Y, edge down (-Z)."""
    rt = link(bpy.data.objects.new("knife", None)); L, H = .20, .044
    pts = [(0, .012)] + [(L * u, .012 - .022 * max(0, (u - .45) / .55) ** 2.2) for u in (.3, .45, .55, .65, .75, .83, .9, .95, .98, 1)]
    pts += [(L * u, .012 - H + (H - .022) * max(0, (u - .3) / .7) ** 2.6) for u in (.985, .96, .92, .87, .8, .72, .62, .5, .38, .3, .1, 0)]
    v, f = [], []; n = len(pts)
    for x in (-1, 1):
        for y, z in pts: v.append((x * .0011 * max(.08, (z + H - .012) / H), y + .062, z))
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    me = bpy.data.meshes.new("blade"); me.from_pydata(v, [], f); b = link(bpy.data.objects.new("blade", me)); st = plain("steel", (.62, .63, .65), .2, 1.); me.materials.append(st)
    N = st.node_tree.nodes; t = N.new("ShaderNodeTexNoise"); mp = N.new("ShaderNodeMapping"); tc = N.new("ShaderNodeTexCoord"); mp.inputs["Scale"].default_value = (1, 60, 900); r = N.new("ShaderNodeMapRange"); r.inputs[3].default_value = .16; r.inputs[4].default_value = .34
    for x, y in ((tc.outputs["Object"], mp.inputs[0]), (mp.outputs[0], t.inputs[0]), (t.outputs[0], r.inputs[0]), (r.outputs[0], N["Principled BSDF"].inputs["Roughness"])): st.node_tree.links.new(x, y)
    h = box("handle", (.017, .118, .026), (0, 0, -.004), plain("handle", (.018, .016, .015), .42), .007); g = box("bolster", (.015, .012, .028), (0, .060, -.004), st, .004); o = [b, h, g]
    for y in (-.035, 0, .035): bpy.ops.mesh.primitive_cylinder_add(radius=.0032, depth=.0176, location=(0, y, -.004), rotation=(0, math.pi / 2, 0)); q = bpy.context.object; q.data.materials.append(st); o.append(q)
    for x in o: x.parent = rt
    return rt

def his_arm(shoulder, reach, grip=1., who=None, upper=.25):
    """His right arm in the dark jacket, fist around a handle. → (rig, matrix of the fist in the room)"""
    b, r = P.human("him", **(who or dict(age=.62, muscle=.45, weight=.35, height=.55, skin="middleage_caucasian_male", clothes=("male_casualsuit05",))), eyes=False)
    A = ["upperarm01.R", "upperarm02.R", "lowerarm01.R", "lowerarm02.R", "wrist.R"] + [f"metacarpal{i}.R" for i in range(1, 5)] + [f"finger{i}-{j}.R" for i in range(1, 6) for j in range(1, 4)]
    W = Matrix.Rotation(math.radians(180), 4, "Z"); inv = W.to_3x3().inverted(); d = inv @ Vector(reach).normalized(); up = inv @ Vector((0, 0, 1)); pb = r.pose.bones
    P.point(r, "upperarm01.R", d * upper - up); P.point(r, "lowerarm01.R", d); P.point(r, "wrist.R", d)
    def across(): return (pb["finger5-1.R"].head - pb["finger2-1.R"].head).normalized()
    want = -up; ang = math.degrees(math.atan2(across().cross(want).dot(d), across().dot(want)))   # thumb side up
    for bn, k in (("lowerarm01.R", .3), ("lowerarm02.R", .4), ("wrist.R", .3)): P.bend(r, bn, d, ang * k)
    P.bend(r, "wrist.R", d.cross(up).normalized(), -float(os.environ.get("TILT", 46)))   # knuckles lean forward, so the blade points ahead
    ax = across()
    for i in range(2, 6):
        for j, k in ((1, 62), (2, 88), (3, 52)): P.bend(r, f"finger{i}-{j}.R", ax, -k * grip)
    T = [float(x) for x in os.environ.get("THUMB", "-12,-24,-34,-16").split(",")]
    side = d.cross(up).normalized()   # to his right
    for j in (1, 2, 3): P.bend(r, f"finger1-{j}.R", d, T[j - 1])
    P.bend(r, "finger1-1.R", side, T[3])
    r.matrix_world = W; bpy.context.view_layer.update(); r.location = Vector(shoulder) - r.matrix_world @ pb["upperarm01.R"].head; bpy.context.view_layer.update()
    P.keep_only([o for o in bpy.data.objects if o.name.startswith("him") and o.type == "MESH"], r, A)
    c = sum((r.matrix_world @ pb[f"finger{i}-{j}.R"].tail for i in (2, 3, 4, 5) for j in (1, 2)), Vector()) / 8
    g = lambda i: sum((r.matrix_world @ pb[f"finger{i}-{j}.R"].tail for j in (1, 2)), Vector()) / 2
    return r, c, (g(2) - g(5)).normalized()

def door(n=N("door"), fps=FPS):
    """HIS eyes: outside the bathroom door. Light under it, water running, a kitchen knife."""
    sc = bpy.context.scene; sc.render.fps = fps; sc.frame_start, sc.frame_end = 0, n - 1
    fl = surface("laminate_floor_02", 1.6, .25); wall = surface("painted_plaster_wall", 2.2, .5, tint=(.80, .79, .76)); white = plain("doorpaint", (.62, .60, .56), .38); tile = surface("square_tiles_03", .9, .4); brass = plain("handle_metal", (.55, .54, .52), .25, 1.)
    b = white.node_tree; nz = b.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 260; bp = b.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .06; b.links.new(nz.outputs[0], bp.inputs["Height"]); b.links.new(bp.outputs[0], b.nodes["Principled BSDF"].inputs["Normal"])
    box("floor", (3, 5, .02), (0, -1.6, -.01), fl, 0); box("bathfloor", (3, 2.4, .02), (0, 1.25, -.008), tile, 0)
    W, H = .82, 2.02
    for x in (-1, 1): box("w", (1.2, .12, 2.7), (x * (W / 2 + .045 + .6), .06, 1.35), wall, 0); box("side", (.1, 5, 2.7), (x * .86, -2.5, 1.35), wall, 0); box("bw", (.1, 2.5, 2.7), (x * 1.4, 1.3, 1.35), tile, 0)
    box("top", (W + .1, .12, 2.7 - H - .05), (0, .06, (2.7 + H + .05) / 2), wall, 0); box("bwb", (3, .1, 2.7), (0, 2.5, 1.35), tile, 0); box("ceil", (3, 6.4, .1), (0, -.6, 2.75), wall, 0); box("back", (3, .1, 2.7), (0, -4, 1.35), wall, 0)
    for x in (-1, 1): box("jamb", (.045, .15, H + .045), (x * (W / 2 + .0225), .05, H / 2 + .02), white, .003); box("casing", (.07, .018, H + .09), (x * (W / 2 + .05), -.008, H / 2 + .04), white, .005); box("sk", (.40, .016, .08), (x * (W / 2 + .285), -.008, .04), white, .004); box("sks", (.016, 4, .08), (x * .802, -2, .04), white, .004)
    for x in (-1, 1): box("stop", (.012, .03, H), (x * (W / 2 - .006), .066, H / 2), white, .002)   # door stop: only a thin leak of light at the sides
    box("head", (W + .09, .15, .045), (0, .05, H + .0225), white, .003); box("casing_t", (W + .17, .018, .07), (0, -.008, H + .055), white, .005)
    gap = .019; box("leaf", (W - .006, .038, H - gap - .003), (0, .03, gap + (H - gap - .003) / 2), white, .003)
    for z0, z1 in ((.20, .86), (1.06, 1.86)):   # raised frames of the two panels
        for x in (-1, 1): box("mo", (.022, .012, z1 - z0), (x * .27, .008, (z0 + z1) / 2), white, .005)
        for z in (z0, z1): box("mo", (.562, .012, .022), (0, .008, z), white, .005)
    box("plate", (.04, .007, .21), (.335, .008, 1.0), brass, .003); bpy.ops.mesh.primitive_cylinder_add(radius=.010, depth=.05, location=(.335, -.018, 1.04), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(brass); box("lever", (.125, .017, .02), (.283, -.045, 1.04), brass, .007)
    bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=.008, location=(.335, .004, .94), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(brass)
    area("bath", (0, 1.3, 2.4), .7, 260, (1, .84, .62), (0, 1.2, 0)); area("bath_low", (.0, .75, .34), .6, 110, (1, .82, .58), (0, 0, 0), size_y=.25); area("bedroom", (-.5, -3.4, 1.9), .6, 5, (.55, .68, 1), (.2, 0, 1))
    r, c, ax = his_arm((.25, -1.10, 1.36), (-.20, 1, .10)); k = chef_knife()
    x = ax.cross(Vector((0, 0, 1))).normalized(); z = x.cross(ax); m = Matrix((x, ax, z)).transposed()   # handle runs through the fist, edge down
    k.matrix_world = Matrix.Translation(c - z * float(os.environ.get("KZ", 0)) + x * float(os.environ.get("KX", .009))) @ m.to_4x4() @ Matrix.Rotation(math.radians(float(os.environ.get("KR", 25))), 4, "Y"); print("FIST", c, ax)
    eye = Vector((0, -1.22, 1.60)); mid = c + ax * .16; bpy.context.view_layer.update(); nrm = (k.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()
    ref = (mid - eye).normalized().reflect(nrm); g = area("glint", mid + ref * .7, .09, .022, (.70, .80, 1), mid); g.visible_diffuse = False; g.visible_camera = False   # seen only as a reflection in the blade
    sc.view_settings.exposure = 2.1; P0 = Vector((0, -1.22, 1.60)); cam = camera(P0, (.03, 0, .74), 21, -1.5, 5.6, 1.35)
    k0, r0 = k.matrix_world.copy(), r.location.copy(); low = bpy.data.objects["bath_low"]; e0 = low.data.energy
    for f in range(-1, n + 1):   # he waits: slow breathing, the blade hangs a moment behind the body
        t = f / fps; br = math.sin(t * 6.283 / 4.2); lag = math.sin((t - .35) * 6.283 / 4.2)
        cam.location = P0 + Vector((wobble(t, 21, .010), .05 * ease(t, .2, n / fps) + wobble(t, 22, .006), .005 * br)); look = Vector((.03 + wobble(t, 23, .016), 0, .74 + wobble(t, 24, .016)))
        cam.rotation_euler = ((look - cam.location).to_track_quat("-Z", "Y") @ Euler((0, 0, math.radians(-1.5 + wobble(t, 25, 1.1)))).to_quaternion()).to_euler("XYZ", cam.rotation_euler)
        o = Vector((wobble(t, 26, .004), .03 * ease(t, .2, n / fps), .006 * lag)) + Vector((.22, -.25, -1.15)) * (1 - ease(t, 1.95, 3.1)); r.location = r0 + o; k.location = k0.to_translation() + o
        low.data.energy = e0 * (1 + .10 * noise.noise((t * 2.3, 3, 0)))   # steam and water move in front of the lamp
        for q, d in ((cam, "location"), (cam, "rotation_euler"), (r, "location"), (k, "location"), (low.data, "energy")): q.keyframe_insert(d, frame=f)

HER = dict(gender=0., age=.42, muscle=.4, weight=.4, height=.5, skin="young_caucasian_female", clothes=())

def film(n, fps=FPS, exposure=1.2, shutter=.5):
    sc = bpy.context.scene; sc.render.fps = fps; sc.frame_start, sc.frame_end = 0, n - 1; sc.view_settings.exposure = exposure; sc.render.motion_blur_shutter = shutter; return sc

def shoot(n, pos, look, lens=22, roll=0., fps=FPS, amp=1., walk=0., seed=1, fstop=5.6, focus=None):
    """Eyes, not a camera: pos(t), look(t) plus drift, breathing and steps. → camera"""
    cam = camera(pos(0), look(0), 24, roll, fstop, 1.); ln = lens if callable(lens) else (lambda t: lens)
    for f in range(-1, n + 1):
        t = f / fps; w = walk(t) if callable(walk) else walk; st = t * 6.283 * 1.75
        p = Vector(pos(t)) + amp * Vector((wobble(t, seed, .012), wobble(t, seed + 1, .010), wobble(t, seed + 2, .008) + .004 * math.sin(t * 6.283 / 2.6))) + w * Vector((.014 * math.sin(st / 2), 0, .019 * abs(math.sin(st / 2)) - .01))
        l = Vector(look(t)) + amp * Vector((wobble(t, seed + 3, .03), wobble(t, seed + 4, .02), wobble(t, seed + 5, .03)))
        cam.location = p; cam.rotation_euler = ((l - p).to_track_quat("-Z", "Y") @ Euler((0, 0, math.radians(roll + amp * wobble(t, seed + 6, 1.5) + w * .7 * math.sin(st / 2)))).to_quaternion()).to_euler("XYZ", cam.rotation_euler)
        cam.data.dof.focus_distance = focus(t) if callable(focus) else focus or (l - p).length; cam.data.lens = ln(t)
        for q, d in ((cam, "location"), (cam, "rotation_euler"), (cam.data.dof, "focus_distance"), (cam.data, "lens")): q.keyframe_insert(d, frame=f)
    return cam

def key(o, f, **k):
    for d, v in k.items(): setattr(o, d, v); o.keyframe_insert(d, frame=f)
def mix(a, b, k): return Vector(a).lerp(Vector(b), k)
def mats(): return dict(floor=surface("laminate_floor_02", 1.6, .25), wall=surface("painted_plaster_wall", 2.2, .5, tint=(.84, .82, .78), world=True), white=plain("trim", (.66, .64, .60), .38), brass=plain("metal", (.55, .54, .52), .25, 1.), linen=surface("rough_linen", .35, .6, tint=(.98, .82, .64)), wood=surface("laminate_floor_03", .9, .3, tint=(.50, .52, .55)), ceil=plain("ceil", (.72, .71, .68), .9))

def door_set(M, loc, rz=0., opened=0., W=.82, H=2.02, gap=.012, paint=None):
    """Panel door with frame. The room side is -Y, it swings to +Y, hinge on the left (-X). The lock turns on the +Y side."""
    rt = link(bpy.data.objects.new("door_set", None)); hg = link(bpy.data.objects.new("hinge", None)); fr, lf = [], []; w = M["white"]; lw = paint or w
    for x in (-1, 1): fr += [box("jamb", (.045, .15, H), (x * (W / 2 + .0225), .05, H / 2), w, .003)] + [box("casing", (.07, .018, H + .02), (x * (W / 2 + .05), y, (H + .02) / 2), w, .005) for y in (-.008, .128)]
    fr += [box("head", (W + .09, .15, .045), (0, .05, H + .0225), w, .003)] + [box("casing_t", (W + .17, .020, .07), (0, y, H + .0555), w, .005) for y in (-.009, .129)]
    lf.append(box("leaf", (W - .006, .038, H - gap - .003), (0, .03, gap + (H - gap - .003) / 2), lw, .003)); s = (W - .27) / .55
    for y in (.008, .052):
        for z0, z1 in ((.20, .86), (1.06, 1.86)):
            for x in (-1, 1): lf.append(box("mo", (.022, .012, z1 - z0), (x * .27 * s, y, (z0 + z1) / 2), lw, .005))
            for z in (z0, z1): lf.append(box("mo", (.54 * s + .022, .0125, .022), (0, y, z), lw, .005))
    hx = W / 2 - .075
    for y, sg in ((.008, -1), (.052, 1)):
        lf += [box("plate", (.04, .007, .21), (hx, y, 1.0), M["brass"], .003), box("lever", (.125, .017, .02), (hx - .052, y + sg * .05, 1.04), M["brass"], .007)]
        bpy.ops.mesh.primitive_cylinder_add(radius=.010, depth=.05, location=(hx, y + sg * .025, 1.04), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.data.materials.append(M["brass"]); lf.append(o)
    k = box("turn", (.011, .020, .036), (hx, .064, .945), M["brass"], .004); lf.append(k)
    hg.location = (-W / 2, .03, 0); bpy.context.view_layer.update()
    for o in lf: o.parent = hg; o.matrix_parent_inverse = hg.matrix_world.inverted()
    for o in fr + [hg]: o.parent = rt
    hg.rotation_euler.z = math.radians(opened); rt.location = loc; rt.rotation_euler.z = rz; bpy.context.view_layer.update(); return rt, hg, k

def wall_door(M, y, x0, x1, xd, H=2.6, W=.82, m=None, sk=True):
    """Wall along X from y to y+.12 with a door opening at xd."""
    m = m or M["wall"]; a, b = xd - W / 2 - .045, xd + W / 2 + .045
    box("wl", (a - x0, .12, H), ((a + x0) / 2, y + .06, H / 2), m, 0); box("wr", (x1 - b, .12, H), ((x1 + b) / 2, y + .06, H / 2), m, 0); box("wt", (b - a, .12, H - 2.065), (xd, y + .06, (H + 2.065) / 2), m, 0)
    for u, v in ((x0, a - .045), (b + .045, x1)):
        if sk and v - u > .02: box("sk", (v - u, .016, .08), ((u + v) / 2, y - .008, .04), M["white"], .004)

def cover(x0, x1, y0, y1, z, m, seed=2.):
    """A slept-in blanket: long soft folds, rounded edges."""
    k = 170; v, f = [], []
    for j in range(k + 1):
        for i in range(k + 1):
            u, w = i / k, j / k; x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * w; e = min(u, 1 - u, w, 1 - w) * 14; r = math.sqrt(max(0, 1 - (1 - min(1, e)) ** 2))
            q = noise.noise((x * 1.6, y * 1.6, seed)); h = abs(noise.noise((x * 2.6 + q, y * 4.5 + 2 * q, seed + 3))); h2 = abs(noise.noise((x * 7 + 2 * q, y * 6, seed + 7)))
            v.append((x, y, z + .055 * r + r * (.055 * (1 - h * 2.2) + .014 * (1 - 2 * h2)) + .02 * q))
    for j in range(k):
        for i in range(k): a = j * (k + 1) + i; f.append((a, a + 1, a + k + 2, a + k + 1))
    me = bpy.data.meshes.new("cover"); me.from_pydata(v, [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); me.materials.append(m); return link(bpy.data.objects.new("cover", me))

def pillow(loc, m, rz=0., s=(.62, .42, .17)):
    k = 60; v, f = [], []
    for sg in (1, -1):
        for j in range(k + 1):
            for i in range(k + 1):
                a, b = 2 * i / k - 1, 2 * j / k - 1; e = max(0, (1 - a * a) * (1 - b * b)) ** .42; q = .10 * noise.noise((a * 2.2, b * 2.2, 5 + sg)) + .05 * noise.noise((a * 6, b * 6, sg))
                v.append((a * s[0] / 2 * (1 - .06 * b * b), b * s[1] / 2 * (1 - .06 * a * a), sg * s[2] / 2 * e * (1 + q)))
    n = (k + 1) ** 2
    for j in range(k):
        for i in range(k): a = j * (k + 1) + i; f += [(a, a + 1, a + k + 2, a + k + 1), (n + a, n + a + k + 1, n + a + k + 2, n + a + 1)]
    me = bpy.data.meshes.new("pillow"); me.from_pydata(v, [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); me.materials.append(m); o = link(bpy.data.objects.new("pillow", me)); o.location = loc; o.rotation_euler.z = rz; return o

def picture(name, png, size, loc, rot):
    bpy.ops.mesh.primitive_plane_add(size=1); s = bpy.context.object; s.name = name; s.scale = (*size, 1); s.location = loc; s.rotation_euler = rot
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(ROOT, "blender/assets", png), check_existing=True); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .75; m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"]); s.data.materials.append(m); return s

def mail_arm(at):
    """Her right hand with three letters. → objects to move together. `at` = fist centre."""
    r, c, ax = his_arm((.20, -4.4, 1.30), (-.10, 1, .16), .55, HER); L = []; paper = plain("paper", (.70, .68, .63), .8)
    for i in range(3):
        p, q = c + Vector((-.055 - .008 * i, .015 * i, .012 + .003 * i)), (math.radians(24), math.radians(-12), math.radians(12 + 7 * i)); L.append(box("letter", (.22, .11, .0016), p, paper, 0, q)); L.append(picture("env%d" % i, "letter%d.png" % (i % 2), (.22, .11), p + Euler(q).to_matrix() @ Vector((0, 0, .0010)), q))
    o = [r] + L; d = Vector(at) - c
    for x in o: x.location += d
    return o, [x.location.copy() for x in o]

def carry(objs, base, f, off):
    for q, a in zip(objs, base): q.location = a + off; q.keyframe_insert("location", frame=f)

def bulb(name, loc, energy, col=(1, .72, .44), r=.05):
    l = bpy.data.lights.new(name, "POINT"); l.energy = energy; l.color = col; l.shadow_soft_size = r; o = link(bpy.data.objects.new(name, l)); o.location = loc; return o

def floor_lamp(x, y, h=1.55, energy=55):
    met = plain("lampmetal", (.04, .04, .042), .35, .8)
    for r, d, z in ((.012, h, h / 2), (.14, .022, .011)): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=(x, y, z), vertices=64); bpy.context.object.data.materials.append(met)
    bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=.20, radius2=.14, depth=.26, end_fill_type="NOTHING", location=(x, y, h)); o = bpy.context.object; o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); m = bpy.data.materials.new("shade"); m.use_nodes = True; nt = m.node_tree; tr = nt.nodes.new("ShaderNodeBsdfTranslucent"); tr.inputs[0].default_value = (.50, .37, .22, 1); df = nt.nodes.new("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (.75, .68, .56, 1); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .55; nt.links.new(df.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs[0]); o.data.materials.append(m); bulb("bulb", (x, y, h + .02), energy, r=.04)

def boxes(n=N("boxes")):
    """First week alone: a warm room, everything still in boxes."""
    film(n, exposure=1.0); M = mats(); box("floor", (7, 7, .02), (0, 0, -.01), M["floor"], 0); box("wb", (7, .1, 2.6), (0, 2.6, 1.3), M["wall"], 0); box("wl", (.1, 7, 2.6), (-2.3, 0, 1.3), M["wall"], 0); box("wr", (.1, 7, 2.6), (2.5, 0, 1.3), M["wall"], 0); box("ceil", (7, 7, .1), (0, 0, 2.65), M["ceil"], 0); box("sk", (7, .016, .08), (0, 2.542, .04), M["white"], .004)
    model("sofa_02", (-.55, 2.05, 0), 0); model("modern_coffee_table_01", (-.45, .85, 0), .08, .9); model("potted_plant_04", (1.75, 2.2, 0), .4, 1.); model("hanging_picture_frame_01", (1.12, 2.42, .30), 0)
    for x, y, z, r, s in ((1.0, 1.45, 0, .2, 1.15), (1.05, 1.40, .0, .2, 1.1), (1.62, 1.15, 0, -.25, 1.25), (1.58, 1.18, .43, .1, .95), (.98, .55, 0, .55, 1.), (-1.75, .85, 0, .15, 1.2)): model("cardboard_box_01", (x, y, z), r, s)
    model("vintage_suitcase", (-1.7, 1.55, 0), .5); floor_lamp(.62, 2.18, 1.52, 48); area("fill", (0, -2, 2.4), 1.8, 22, (1, .85, .68), (0, 1, .5))
    shoot(n, lambda t: (.05 + .10 * t / 4, -1.75 + .16 * t, 1.58), lambda t: mix((-.55, 1.6, .72), (1.0, 1.5, .62), ease(t, .3, n / FPS)), 24, .5, seed=21, fstop=4)

def front(n=N("front")):
    """The front door falls shut behind her. She does not turn the lock."""
    film(n, exposure=1.0); M = mats(); green = plain("doorgreen", (.045, .085, .075), .35); box("floor", (3, 5, .02), (0, -1.5, -.01), M["floor"], 0); wall_door(M, -.12, -.95, .85, 0, W=.90, sk=False); _, hg, turn = door_set(M, (0, 0, 0), math.pi, 0, W=.90, paint=green)
    for x, X in ((-1, -.95), (1, .85)): box("ws", (.1, 5, 2.6), (X + .05 * x, -2.5, 1.3), M["wall"], 0); box("ss", (.016, 5, .08), (X - .008 * x, -2.5, .04), M["white"], .004)
    box("ceil", (3, 5, .1), (0, -2.4, 2.65), M["ceil"], 0); box("mat", (.70, .42, .014), (0, -.52, .007), surface("dirty_carpet", .5, 1., tint=(.42, .36, .30)), .005); box("porch", (4, 4, .02), (0, 2.1, -.02), surface("asphalt_02", 1.5, .5), 0); hedge(-2, 2, 2.2, 2.7, 1.5, 9000)
    bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=.05, location=(0, -.03, 1.52), rotation=(math.pi / 2, 0, 0)); e = bpy.context.object; e.data.materials.append(M["brass"]); e.parent = hg; e.matrix_parent_inverse = hg.matrix_world.inverted()
    model("rubber_boots", (.60, -.62, 0), -.3); area("ceilL", (0, -1.3, 2.5), .3, 26, (1, .80, .56), (0, -1.0, 0)); area("street", (1.5, 3.5, 3.6), .4, 60, (1, .66, .34), (0, 1, 0)); o, b = mail_arm((.10, -.92, 1.17))
    for f in range(-1, n + 1):
        t = f / FPS; key(hg, f, rotation_euler=Euler((0, 0, math.radians(46 * (1 - ease(t, -.25, .95) ** 1.3))))); carry(o, b, f, Vector((wobble(t, 34, .010), wobble(t, 35, .008) - .02 * ease(t, 1.3, 2.2), wobble(t, 36, .008) - .05 * ease(t, 1.2, 2.2))))
    shoot(n, lambda t: (.02, -1.36, 1.60), lambda t: mix((.02, 0, 1.18), (-.34, 0, .98), ease(t, 1.0, 1.9)), lambda t: 21 + 7 * ease(t, 1.0, 2.4), 1, seed=33)

def corridor(M, L=5.2, half=.64):
    box("floor", (2 * half + .2, L + 3.4, .02), (0, -L / 2 + 1.5, -.01), M["floor"], 0); box("ceil", (2 * half + .2, L + 3.4, .1), (0, -L / 2 + 1.5, 2.65), M["ceil"], 0)
    for x in (-1, 1): box("w", (.1, L + .2, 2.6), (x * (half + .05), -L / 2, 1.3), M["wall"], 0); box("s", (.016, L, .08), (x * (half - .008), -L / 2, .04), M["white"], .004)
    model("cardboard_box_01", (.36, -1.55, 0), .15, .95); model("cardboard_box_01", (.37, -1.52, .325), -.35, .75); model("hanging_picture_frame_01", (-half + .02, -2.0, 1.55), math.pi / 2); model("vintage_suitcase", (-.42, -.75, 0), 1.45, .8)

def mail(n=N("mail")):
    """Back through the hall. The bedroom door stands open. Nobody mentions it."""
    film(n, exposure=1.0); M = mats(); corridor(M); wall_door(M, 0, -.64, .64, 0); door_set(M, (0, 0, 0), 0, 62); box("bw", (4, .1, 2.6), (0, 3.2, 1.3), M["wall"], 0)
    for x in (-1, 1): box("bs", (.1, 3.2, 2.6), (x * 1.6, 1.6, 1.3), M["wall"], 0)
    box("bf", (3.2, 3.2, .021), (0, 1.7, -.009), M["floor"], 0); box("bed", (1.5, 1.9, .24), (.7, 2.2, .66), M["linen"], .07); cover(-.08, 1.48, 1.20, 3.1, .73, M["linen"]); drape("sheet", -.05, 1.45, 1.24, .46, .74, M["linen"], 2.2, .02)
    for x in (.0, 1.38): box("leg", (.07, .07, .55), (x, 1.34, .27), M["wood"], .006)
    area("ceil", (0, -2.9, 2.5), .32, 26, (1, .80, .56), (0, -2.9, 0)); area("ceil2", (0, -.7, 2.5), .25, 9, (1, .80, .56), (0, -.7, 0)); area("bedlamp", (-1.1, 2.8, 1.0), .2, 10, (1, .66, .36), (0, 2, .4)); o, b = mail_arm((.08, -4.17, 1.18)); go = lambda t: .7 + 1.15 * t
    for f in range(-1, n + 1): t = f / FPS; carry(o, b, f, Vector((.006 * math.sin(t * 5.5), go(t), .010 * abs(math.sin(t * 5.5)))))
    shoot(n, lambda t: (0, -4.62 + go(t), 1.60), lambda t: mix((.02, -2.6 + go(t), .95), (.10, 1.2, 1.0), ease(t, .2, 1.3)), 21, 1, walk=1., seed=31)

def clutter():
    """Small things that end up beside a bed: receipt, pen, hair tie, coin."""
    pa = plain("receipt", (.72, .70, .66), .8); box("receipt", (.075, .15, .0006), (-.115, .02, .003), pa, 0, (.05, -.06, .5))
    bpy.ops.mesh.primitive_cylinder_add(radius=.0036, depth=.138, location=(.16, -.10, .004), rotation=(math.pi / 2, 0, -.5)); bpy.context.object.data.materials.append(plain("pen", (.02, .02, .025), .3))
    bpy.ops.mesh.primitive_torus_add(major_radius=.021, minor_radius=.0024, major_segments=64, location=(-.03, -.09, .003)); bpy.context.object.data.materials.append(plain("tie", (.05, .02, .03), .95))
    bpy.ops.mesh.primitive_cylinder_add(radius=.0115, depth=.0018, location=(-.17, .18, .0015)); bpy.context.object.data.materials.append(plain("coin", (.72, .58, .36), .3, 1.))

def her_legs(hip, sit=False, clothes=("female_sportsuit01",)):
    """Her own legs seen from above, facing +Y. hip = where the hips are."""
    b, r = P.human("legs", **{**HER, "clothes": clothes}, eyes=False); A = ["pelvis.L", "pelvis.R"] + [f"{n}.{s}" for s in "LR" for n in ("upperleg01", "upperleg02", "lowerleg01", "lowerleg02", "foot")] + [f"toe{i}-{j}.{s}" for s in "LR" for i in range(1, 6) for j in range(1, 4)]
    if sit:
        for s, k in (("L", 1), ("R", -1)): P.point(r, f"upperleg01.{s}", (k * .13, -.98, -.06)); P.point(r, f"lowerleg01.{s}", (k * .03, -.10 - .06 * k, -1)); P.point(r, f"foot.{s}", (k * .12, -.95, -.32))
    r.rotation_euler.z = math.pi; bpy.context.view_layer.update(); h = r.matrix_world @ r.pose.bones["upperleg01.L"].head; r.location = Vector(hip) - Vector((0, h.y, h.z)); bpy.context.view_layer.update()
    P.keep_only([o for o in bpy.data.objects if o.name.startswith("legs") and o.type == "MESH"], r, A); return r

def sit(n=N("sit")):
    """On the bed, on the phone. It slips, hits the floor and slides under the bed."""
    film(n, exposure=1.1); M = mats(); box("mattress", (2.0, 1.4, .22), (0, -.71, .66), M["linen"], .06); d = drape("sheet", -1.0, 1.0, 0, .44, .74, M["linen"], 3.1, .022); d.location.y = .008; box("rail", (2.06, .028, .15), (0, -.03, .55), M["wood"], .005)
    for x in (-1, 1): box("leg", (.07, .07, .5), (x, -.05, .25), M["wood"], .006); box("w", (.1, 5, 2.6), (x * 2.4, .4, 1.3), M["wall"], 0)
    box("floor", (6, 7, .02), (0, 1.0, -.01), M["floor"], 0); wall_door(M, 2.7, -2.4, 2.4, .55); door_set(M, (.55, 2.7, 0), 0, 62); box("hallw", (4, .1, 2.6), (.9, 4.2, 1.3), M["wall"], 0); box("ceil", (5, 7, .1), (0, 1, 2.65), M["ceil"], 0)
    model("cardboard_box_01", (-.75, 1.85, 0), .5, 1.); model("cardboard_box_01", (-1.25, 2.0, 0), -.2, 1.); bulb("lamp", (1.75, .9, 1.5), 26, r=.09); area("lamp2", (-1.6, .1, 2.3), .6, 16, (1, .78, .55), (0, .8, .4)); area("hall", (.8, 3.5, 2.5), .3, 22, (1, .80, .56), (.7, 3.3, 0))
    her_legs((0, .02, .84), True); r, c, ax = his_arm((.25, .17, 1.45), (-.52, .66, .42), .5, HER); eye = Vector((0, .03, 1.60)); nrm = (eye - c).normalized(); a0 = (ax - nrm * ax.dot(nrm)).normalized(); u0 = (Vector((-.05, .3, 1)) - nrm * Vector((-.05, .3, 1)).dot(nrm)).normalized(); up = (a0 * .45 + u0 * .55).normalized(); rt = up.cross(nrm)
    ph = phone((0, 0, 0)); ph.rotation_mode = "QUATERNION"; q0 = Matrix((rt, up, nrm)).transposed().to_quaternion(); p0 = c + nrm * .026 + up * .030 - rt * .018; bpy.data.objects["ph_glow"].data.energy = .35; r0 = r.location.copy(); T0 = 1.75; fall = .46; pf = Vector((.05, .52, .004)); qf = Euler((0, 0, .6)).to_quaternion()
    for f in range(-1, n + 1):
        t = f / FPS; w = Vector((wobble(t, 71, .006), wobble(t, 72, .005), wobble(t, 73, .006)))
        if t < T0: loc, q = p0 + w - up * .05 * ease(t, T0 - .30, T0), q0
        elif t < T0 + fall: u = (t - T0) / fall; a = p0 - up * .05; loc = Vector((a.x + (pf.x - a.x) * u, a.y + (pf.y - a.y) * u, a.z + (pf.z - a.z) * u * u)); q = q0.slerp(qf, u)
        else: u = t - T0 - fall; hop = max(0, math.sin(min(u, .22) / .22 * math.pi)); sl = ease(u, .05, 1.0) ** .7; loc = pf + Vector((-.06 * sl, -.98 * sl, .035 * hop)); q = qf @ Euler((.25 * hop, 0, 1.1 * sl)).to_quaternion()
        key(ph, f, location=loc, rotation_quaternion=q); gr = ease(t, T0 - .05, T0 + .25) - ease(t, T0 + .5, T0 + 1.1); key(r, f, location=r0 + w + Vector((0, .05, -.10)) * gr - Vector((-.50, .25, .95)) * ease(t, T0 + .6, T0 + 1.3))
    shoot(n, lambda t: mix((0, .10, 1.60), (0, .46, 1.30), ease(t, T0 - .02, T0 + .9)), lambda t: mix(mix((.05, 1.1, 1.0), (.05, .98, .10), ease(t, T0 + .02, T0 + .40)), (.02, .74, .0), ease(t, T0 + .6, T0 + 1.3)), 21, 1.5, seed=75)

def first(n=N("first")): hook(n, t0=1.54, seed=2)
def pick(n=N("pick")): hook(n, t0=4., k=0., take=True, seed=5)

def close(n=N("close")):
    """Closer than anyone wants to be: the back of a stranger. In. Out."""
    film(n, exposure=1.85); bedroom(); man = the_man((MX, .70, 0)); breathe(man, range(-1, n + 1), FPS, 3.9, .026); phone((.02, .30, .001), .75); model("cardboard_box_01", (-.62, .66, 0), .35, .8); area("moon", (2.2, -3.2, 2.2), 1., 14, (.55, .68, 1), (0, .2, .2)); area("bounce", (.10, .16, .03), .10, .30, (.70, .82, 1), (.1, .8, .22)).visible_camera = False
    shoot(n, lambda t: (.10 - .05 * ease(t, 0, 6.5), -.10 + .10 * ease(t, 0, 6.5), .150), lambda t: mix((.30, .8, .20), (-.10, .8, .235), ease(t, .5, 4.2)), 30, 5, amp=.45, seed=45, fstop=2.8, focus=lambda t: .66)

def bed_view(n, M):
    bedroom(False); cover(-1.0, 1.0, .0, 1.42, BED_Z + .235, M["linen"]); pillow((-.68, .62, BED_Z + .36), M["linen"], 1.5); pillow((-.62, 1.10, BED_Z + .37), M["linen"], 1.62)

def talk(n=N("talk")):
    """She stands there and talks to her boyfriend. She looks at the gap under her bed the whole time."""
    film(n, exposure=1.35); M = mats(); bed_view(n, M); the_man((MX, .78, 0)); model("ClassicNightstand_01", (-1.34, 1.1, 0), math.pi / 2, .8); model("alarm_clock_01", (-1.32, 1.1, .56), 1.9)
    bulb("lamp", (-1.36, .98, 1.02), 5.5, (1, .66, .36), .07); area("moon", (.9, -.75, 2.55), .7, 17, (.62, .74, 1), (0, .35, .6)); box("back", (3, .02, .55), (0, 1.47, .29), plain("void", (.004, .004, .004), 1.), 0); box("curt", (2.0, .004, .16), (0, .02, .45), plain("void2", (.006, .006, .007), 1.), 0)
    shoot(n, lambda t: mix((.12, -1.85, 1.22), (.08, -1.70, 1.50), ease(t, .0, 3.0)), lambda t: mix((.05, 0, .60), (.10, 0, .34), ease(t, .8, 3.8)), lambda t: 25 + 6 * ease(t, .6, 4.2), 1.5, amp=.9, seed=55)

def walk(n=N("walk")):
    """I don't run. I walk. The bed stays in the corner of the eye, the bathroom light is on."""
    film(n, exposure=1.2); M = mats(); box("floor", (6, 9, .02), (0, 1.6, -.01), M["floor"], 0); wall_door(M, 2.7, -2.6, 1.5, .45); door_set(M, (.45, 2.7, 0), 0, 84); box("wr", (.1, 5, 2.6), (1.55, .3, 1.3), M["wall"], 0); box("ceil", (6, 9, .1), (0, 1.6, 2.65), M["ceil"], 0); l, wd = M["linen"], M["wood"]
    box("mattress", (1.6, 2.0, .22), (-1.15, .1, .66), l, .06); cover(-1.95, -.32, -.92, 1.12, .75, l, 6.); o = drape("sheet", -1.0, 1.0, 0, .40, .74, l, 3.1, .022); o.rotation_euler.z = math.pi / 2; o.location = (-.335, .1, 0); box("rail", (.028, 2.0, .15), (-.38, .1, .55), wd, .005); box("leg", (.07, .07, .5), (-.40, 1.05, .25), wd, .006)
    model("ClassicNightstand_01", (-.95, 1.45, 0), 0, .75); model("alarm_clock_01", (-.80, 1.40, .53), 2.8); wall_door(M, 4.3, -2.6, 2.6, .45); door_set(M, (.45, 4.3, 0), 0, 26); T = surface("long_white_tiles", .9, .5, world=True); box("bt", (3, .1, 2.6), (.4, 6.4, 1.3), T, 0); box("bts", (.1, 2.2, 2.6), (1.3, 5.4, 1.3), T, 0)
    area("bath", (.4, 5.5, 2.4), .5, 60, (1, .86, .66), (.4, 5.2, 0)); area("lamp", (-.6, 1.5, 1.2), .25, 7, (1, .68, .38), (0, .8, .2)); area("moon", (1.2, -2.0, 2.2), .8, 14, (.55, .68, 1), (0, .6, .2)); go = lambda t: 2.0 * ease(t, .1, n / FPS + .8)
    shoot(n, lambda t: (.18 + .22 * ease(t, .5, 2.4), -.75 + go(t), 1.60), lambda t: mix((-.55, .45, .30), (.45, 4.3, 1.15), ease(t, .45, 1.35)), 20, -1, walk=lambda t: ease(t, .1, .6), seed=81)

def bathroom(M, gap=.03):
    """She is inside (y < 0) and faces the door. → the lock"""
    T = surface("long_white_tiles", .9, .5, world=True); F = surface("square_tiles_03", .9, .4); box("floor", (3, 3, .02), (0, -1.4, -.01), F, 0); box("hall", (3, 4, .02), (0, 2.08, -.012), M["floor"], 0); wall_door(M, -.12, -1.3, 1.3, 0, m=T, sk=False); _, hg, turn = door_set(M, (0, 0, 0), math.pi, 0, gap=gap)
    for x in (-1, 1): box("bw", (.1, 3, 2.6), (x * 1.35, -1.5, 1.3), T, 0)
    box("bb", (2.8, .1, 2.6), (0, -2.9, 1.3), T, 0); box("ceil", (2.8, 3, .1), (0, -1.4, 2.65), M["ceil"], 0); tw = surface("rough_linen", .25, 1., tint=(.50, .62, .70)); drape("towel", .62, 1.02, -.20, .72, 1.42, tw, 5., .02, 80, 30); box("rail", (.5, .014, .014), (.82, -.185, 1.43), M["brass"], .006); model("wicker_basket_01", (1.0, -.40, 0), .4, .9)
    area("lamp", (.2, -1.9, 2.5), .5, 34, (1, .87, .70), (0, -.8, 0)); return turn

def lock(n=N("lock")):
    """The lock turns. As quietly as a lock can turn."""
    film(n, exposure=.6); M = mats(); turn = bathroom(M); r, c, ax = his_arm((.25, -1.10, 1.30), (-.42, .80, .30), .62, HER, 2.2); q = turn.matrix_world.translation.copy(); r.location += q + Vector((.022, -.030, -.012)) - c; r0 = r.location.copy()
    for f in range(-1, n + 1):
        t = f / FPS; k = ease(t, .55, .85); key(turn, f, rotation_euler=Euler((0, math.radians(88) * k, 0))); key(r, f, location=r0 + Vector((.05, -.10, -.05)) * (1 - ease(t, -.1, .40)) + Vector((.004, 0, -.008)) * k + Vector((.06, -.16, -.12)) * ease(t, 1.15, 1.8))
    shoot(n, lambda t: (-.10, -.66, 1.40), lambda t: (-.27, 0, .97), 27, -2, amp=.7, seed=40, fstop=4)

def bath(n=N("bath")):
    """Water runs behind her. Then two feet in the light under the door. Then the light goes out."""
    film(n, exposure=.6); M = mats(); bathroom(M); hl = area("hall", (0, 1.7, .5), .8, 110, (1, .80, .56), (0, 0, .02), size_y=.5); sh = plain("shoe", (.02, .02, .02), .5); feet = [box("foot", (.10, .27, .10), (0, 0, .05), sh, .03) for _ in range(2)]
    for f in range(-1, n + 1):
        t = f / FPS; a, b = ease(t, 2.35, 2.95), ease(t, 2.85, 3.5); h = lambda u: .05 * math.sin(math.pi * u)
        key(feet[0], f, location=(1.0 - .88 * a, .19, .05 + h(a))); key(feet[1], f, location=(1.2 - 1.32 * b, .20, .05 + h(b))); hl.data.energy = 110 if t < 3.95 else .3; hl.data.keyframe_insert("energy", frame=f)
    shoot(n, lambda t: mix((-.02, -1.25, 1.35), (-.03, -1.42, .62), ease(t, .3, 2.6)), lambda t: mix((-.10, 0, .75), (.0, 0, .13), ease(t, .4, 2.2)), lambda t: 24 + 5 * ease(t, 2.0, 4.2), -2, amp=.8, seed=41)

def shower(n=N("shower")):
    """The water. Loud enough to hide behind."""
    film(n, exposure=.7, shutter=.35); M = mats(); T = surface("long_white_tiles", .9, .5, world=True); box("wb", (3, .1, 2.8), (0, .05, 1.4), T, 0); box("wl", (.1, 3, 2.8), (-.95, -1.4, 1.4), T, 0); box("ceil", (3, 4, .1), (0, -1.5, 2.75), M["ceil"], 0); C = plain("chrome", (.80, .81, .83), .07, 1.); H = Vector((0, -.34, 2.06)); tilt = Matrix.Rotation(math.radians(-9), 4, "X")
    def cyl(r, d, p, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=p, rotation=rot, vertices=64); o = bpy.context.object; o.data.materials.append(C); o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); v = o.modifiers.new("b", "BEVEL"); v.width = min(r, d) * .25; v.segments = 3; v.limit_method = "ANGLE"; return o
    cyl(.011, 1.10, (0, -.045, 1.55)); cyl(.009, .33, (0, -.19, 2.125), (math.radians(97), 0, 0)); cyl(.105, .022, H, (math.radians(-9), 0, 0)); cyl(.022, .05, H + Vector((0, .005, .03)), (math.radians(-9), 0, 0)); box("mixer", (.26, .05, .055), (0, -.05, 1.02), C, .018); cyl(.026, .05, (.15, -.05, 1.02), (0, math.pi / 2, 0)); cyl(.026, .05, (-.15, -.05, 1.02), (0, math.pi / 2, 0)); [cyl(.024, .012, (0, -.012, z), (math.pi / 2, 0, 0)) for z in (1.12, 2.08)]
    noz = [(.013 + .0145 * k) * Vector((math.cos(a), math.sin(a), 0)) for k in range(6) for a in [6.283 * i / (6 * k + 5) + k for i in range(6 * k + 5)]]; rub = plain("nozzle", (.05, .05, .055), .6)
    for q in noz: bpy.ops.mesh.primitive_uv_sphere_add(radius=.0028, segments=10, ring_count=6, location=H + tilt @ (q + Vector((0, 0, -.0115)))); bpy.context.object.data.materials.append(rub)
    R = random.Random(4); v, f = [], []; per = .8
    for q in noz:
        for _ in range(26):
            z = R.uniform(0, per); ln = R.uniform(.012, .075); w = R.uniform(.0007, .0015); j = Vector((R.gauss(0, .0016), R.gauss(0, .0016), 0)); sp = 1.35
            for c in range(4):
                zz = -z - per * (c - 1); i = len(v); p = q * (1 + .12 * max(0, -zz)) + j
                v += [(p.x, p.y, zz + ln * .5)] + [(p.x + w * math.cos(a), p.y + w * math.sin(a), zz - ln * .2) for a in (0, 1.57, 3.14, 4.71)] + [(p.x, p.y, zz - ln * .5)]; f += [(i, i + 1 + k, i + 1 + (k + 1) % 4) for k in range(4)] + [(i + 5, i + 1 + (k + 1) % 4, i + 1 + k) for k in range(4)]
    me = bpy.data.meshes.new("water"); me.from_pydata(v, [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); wt = link(bpy.data.objects.new("water", me)); m = bpy.data.materials.new("water"); m.use_nodes = True; N_, L_ = m.node_tree.nodes, m.node_tree.links; b = N_["Principled BSDF"]; b.inputs["Base Color"].default_value = (.86, .91, .95, 1); b.inputs["Roughness"].default_value = .06; b.inputs["Transmission Weight"].default_value = .55; b.inputs["IOR"].default_value = 1.33; me.materials.append(m)
    g = N_.new("ShaderNodeNewGeometry"); s = N_.new("ShaderNodeSeparateXYZ"); up, lo = N_.new("ShaderNodeMath"), N_.new("ShaderNodeMath"); up.operation, lo.operation = "LESS_THAN", "GREATER_THAN"; up.inputs[1].default_value = H.z - .012; mu = N_.new("ShaderNodeMath"); mu.operation = "MULTIPLY"
    for x, y in ((g.outputs["Position"], s.inputs[0]), (s.outputs[2], up.inputs[0]), (s.outputs[2], lo.inputs[0]), (up.outputs[0], mu.inputs[0]), (lo.outputs[0], mu.inputs[1]), (mu.outputs[0], b.inputs["Alpha"])): L_.new(x, y)
    ax = tilt.to_3x3() @ Vector((0, 0, -1)); wt.rotation_euler = tilt.to_euler()
    for fr in range(-1, n + 1): t = fr / FPS; wt.location = H + ax * ((t * 3.6) % per); wt.keyframe_insert("location", frame=fr); lo.inputs[1].default_value = 2.05 - 4.5 * max(0, t - .22) if t < 1 else -9; lo.inputs[1].keyframe_insert("default_value", frame=fr)
    for a in ([wt.animation_data.action, m.node_tree.animation_data.action]):
        for fc in getattr(a, "fcurves", None) or a.layers[0].strips[0].channelbags[0].fcurves:
            for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    area("lamp", (.6, -1.5, 2.6), .4, 40, (1, .87, .70), (0, -.3, 1.3)); area("rim", (-.7, -.25, 2.5), .3, 14, (.85, .92, 1), (0, -.35, 1.6)); shoot(n, lambda t: (.24, -1.12, 1.52), lambda t: mix((.0, -.20, 1.62), (0, -.26, 1.88), ease(t, .1, 1.0)), 26, 2, amp=.8, seed=43, fstop=4)

def blade_mat():
    m = plain("blade_green", (.045, .085, .022), .30); q = m.node_tree; nz = q.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 30; rp = q.nodes.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].color = (.022, .050, .012, 1); rp.color_ramp.elements[1].color = (.10, .12, .040, 1); q.links.new(nz.outputs[0], rp.inputs[0]); q.links.new(rp.outputs[0], q.nodes["Principled BSDF"].inputs["Base Color"]); return m
def grass_blades(x, y, n, seed=3, big=1.):
    R = random.Random(seed); v, f = [], []
    for _ in range(n):
        a, b = R.uniform(*x), R.uniform(*y); h = big * R.uniform(.025, .075) * (.7 + .6 * noise.noise((a * 2, b * 2, 1))); g = R.uniform(0, 6.283); w = big * R.uniform(.0016, .0032); dx, dy = math.cos(g) * w, math.sin(g) * w; lx, ly = big * R.gauss(0, .022), big * R.gauss(0, .022); i = len(v)
        v += [(a - dx, b - dy, 0), (a + dx, b + dy, 0), (a + dx * .7 + lx * .4, b + dy * .7 + ly * .4, h * .6), (a - dx * .7 + lx * .4, b - dy * .7 + ly * .4, h * .6), (a + lx, b + ly, h)]; f += [(i, i + 1, i + 2, i + 3), (i + 3, i + 2, i + 4)]
    me = bpy.data.meshes.new("blades"); me.from_pydata(v, [], f); me.materials.append(blade_mat()); return link(bpy.data.objects.new("blades", me))
def hedge(x0, x1, y0, y1, h, n, seed=8):
    """Clipped hedge: dark core, thousands of leaves."""
    R = random.Random(seed); v, f = [], []; box("core", (x1 - x0 - .1, y1 - y0 - .1, h - .06), ((x0 + x1) / 2, (y0 + y1) / 2, (h - .06) / 2), plain("core", (.008, .012, .006), .9), .05)
    for _ in range(n):
        k = R.random(); p = Vector((R.uniform(x0, x1), R.uniform(y0, y1), R.uniform(0, h))); p = Vector((p.x, y0, p.z)) if k < .6 else Vector((p.x, p.y, h)) if k < .9 else Vector((R.choice((x0, x1)), p.y, p.z)); p += Vector((R.gauss(0, .03), R.gauss(0, .035), R.gauss(0, .03))) + Vector((0, -.05, .05)) * noise.noise(p * 2.2); M3 = Euler([R.uniform(0, 6.3) for _ in range(3)]).to_matrix(); s = R.uniform(.014, .028); i = len(v)
        v += [p + M3 @ Vector(c) * s for c in ((-1, 0, 0), (0, .55, .1), (1, 0, 0), (0, -.55, .1))]; f.append((i, i + 1, i + 2, i + 3))
    me = bpy.data.meshes.new("leaves"); me.from_pydata(v, [], f); me.materials.append(blade_mat()); return link(bpy.data.objects.new("leaves", me))

def window(n=N("window")):
    """Head first through the bathroom window."""
    film(n, exposure=1.2); M = mats(); T = surface("long_white_tiles", .9, .5, world=True); w, z0, z1 = .80, .98, 1.92; W = M["white"]
    for x in (-1, 1): box("wx", (1.2, .3, 2.6), (x * (w / 2 + .6), .15, 1.3), T, 0); box("fr", (.05, .09, z1 - z0 - .10), (x * (w / 2 - .025), .20, (z0 + z1) / 2 + .01), W, .003)
    box("wu", (w, .3, z0), (0, .15, z0 / 2), T, 0); box("wo", (w, .3, 2.6 - z1), (0, .15, (2.6 + z1) / 2), T, 0); box("sill", (w + .06, .24, .025), (0, .06, z0 + .008), W, .006); [box("fr", (w, .092, .05), (0, .20, z), W, .003) for z in (z0 + .045, z1 - .025)]
    hg = link(bpy.data.objects.new("sash", None)); hg.location = (-w / 2 + .05, .25, 0); gl = plain("glass", (.02, .025, .03), .05); gl.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = .25; s = [box("s", (.05, .045, .82), (x, 0, 1.45), W, .006) for x in (.03, .67)] + [box("s", (.69, .045, .05), (.35, 0, z), W, .006) for z in (1.06, 1.84)] + [box("g", (.62, .006, .76), (.35, 0, 1.45), gl, 0)]
    for o in s: o.parent = hg
    hg.rotation_euler.z = math.radians(98); box("lawn", (12, 5, .02), (0, 2.8, -.35), surface("leafy_grass", 1.2, 1., tint=(.45, .48, .38)), 0); g = grass_blades((-3.4, 3.4), (.35, 4.72), 210000); g.location.z = -.34; hedge(-4, 4, 4.7, 5.3, 1.25, 45000); [setattr(o.location, "z", o.location.z - .34) for o in bpy.data.objects if o.name.startswith(("core", "leaves"))]; far = plain("far", (.020, .019, .020), .9); box("house", (9, 5, 6), (-3.5, 20, 2.6), far, 0); box("house", (7, 5, 5), (6.5, 21, 2.1), far, 0); bar = plain("bar", (.05, .045, .04), .8); lit = plain("lit", (1, .50, .20), .5, 0, .26); [(box("lw", (.8, .05, 1.0), (x, y, z), lit, 0), box("lb", (.07, .05, 1.0), (x, y - .05, z), bar, 0), box("lb", (.8, .05, .07), (x, y - .05, z + .12), bar, 0), box("lb", (1.0, .10, .10), (x, y - .05, z - .54), bar, 0)) for x, y, z in ((-1.6, 17.45, 1.0), (5.2, 18.45, 3.2))]; w0 = bpy.context.scene.world.node_tree.nodes["Background"]; w0.inputs[0].default_value = (.0022, .0026, .005, 1); box("st", (30, 8, .02), (0, 9.5, -.4), surface("asphalt_02", 2.4, .7, tint=(.45, .46, .5)), 0); area("sodium", (3.2, 3.2, 4.2), .4, 150, (1, .66, .34), (.3, 4.2, .2)); area("moon", (-3, 3, 5), 2., 60, (.55, .68, 1), (0, 2, 0)); area("bath", (.3, -1.2, 2.4), .5, 26, (1, .87, .70), (0, .3, .9))
    shoot(n, lambda t: (.02, -.62 + 1.02 * ease(t, .0, 1.6), 1.60 - .08 * ease(t, .4, 1.3)), lambda t: mix((.05, 2.6, 1.05), (.05, 1.95, -.3), ease(t, .45, 1.4)), 21, 3, amp=1.5, seed=88)

def escape(n=N("escape")):
    """Bare feet in wet grass, away from the light."""
    film(n, exposure=1.7, shutter=.30); box("soil", (8, 6, .02), (0, 1.6, -.012), surface("leafy_grass", 1.2, 1., tint=(.45, .48, .38)), 0); grass_blades((-1.7, 1.7), (-.6, 4.62), 190000); box("kerb", (12, .15, .14), (0, 4.66, -.05), surface("asphalt_02", .8, .4), .015); box("street", (14, 8, .02), (0, 8.7, -.10), surface("asphalt_02", 2.4, .7, tint=(.45, .46, .5), rough=.6), 0)
    r = her_legs((0, -.10, .90)); z0 = r.location.copy(); area("window", (-.4, -1.6, 1.7), .7, 75, (1, .76, .48), (0, 1.4, 0)); area("moon", (2.5, 4, 4), 2., 85, (.55, .68, 1), (0, 1.5, 0)); area("sodium", (-3.0, 6.0, 4.6), .4, 160, (1, .66, .34), (0, 4.5, 0)); go = lambda t: 1.75 * t
    for f in range(-1, n + 1):
        t = f / FPS; ph = t * 6.283 * 1.25 + .6
        for s, k in (("L", 0), ("R", math.pi)):
            a = 31 * math.sin(ph + k); kn = 55 * max(0, math.cos(ph + k)) ** 1.4 + 6
            for bn, d in ((f"upperleg01.{s}", -a - 8), (f"lowerleg01.{s}", kn), (f"foot.{s}", 8 * math.sin(ph + k + .8))): pb = r.pose.bones[bn]; pb.rotation_mode = "XYZ"; pb.rotation_euler.x = math.radians(d); pb.keyframe_insert("rotation_euler", frame=f)
        key(r, f, location=z0 + Vector((0, go(t), -.045 + .03 * abs(math.cos(ph)))))
    shoot(n, lambda t: (.0, .10 + go(t), 1.50), lambda t: (0, mix((1.02, 0, 0), (1.25, 0, 0), ease(t, 1.2, 2.2)).x + go(t), 0), 21, 2, walk=1.7, amp=1.4, seed=91)

def sheer(name, x0, x1, y, z0, z1, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; o = nt.nodes["Material Output"]; tr = nt.nodes.new("ShaderNodeBsdfTranslucent"); tr.inputs[0].default_value = (.80, .66, .47, 1); df = nt.nodes.new("ShaderNodeBsdfDiffuse"); df.inputs[0].default_value = (.5, .46, .4, 1); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .75
    nt.links.new(df.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0]); return drape(name, x0, x1, y, z0, z1, m, seed, .030, 260, 30)

def house(M, lawn=90000):
    """The ground floor flat from outside, y=0 is the wall, the street is towards -Y."""
    br = surface("red_brick_03", 1.6, .9, tint=(.60, .56, .54), world=True); dark = plain("frame", (.52, .51, .48), .5); asp = surface("asphalt_02", 2.4, .7, tint=(.45, .46, .5), rough=.55); wins = [(-2.6, 1.55, 1.5, 1.35), (.55, 1.75, .75, .80)]; X0, X1, H = -7, 7, 5.6; cur = X0
    for cx, cz, w, h in wins + [(2.6, 1.03, 1.0, 2.06)]:
        box("br", (cx - w / 2 - cur, .3, H), ((cur + cx - w / 2) / 2, .15, H / 2), br, 0); z0, z1 = cz - h / 2, cz + h / 2
        if z0 > .02:
            box("br", (w, .3, z0), (cx, .15, z0 / 2), br, 0); box("sill", (w + .12, .16, .05), (cx, -.04, z0 - .02), dark, .008)
            for x in (-1, 1): box("fr", (.06, .07, h), (cx + x * (w / 2 - .03), .12, cz), dark, .006)
            for z in (-1, 1): box("fr", (w - .1, .07, .06), (cx, .12, cz + z * (h / 2 - .03)), dark, .006)
        box("lintel", (w + .22, .02, .12), (cx, -.006, z1 + .06), dark, .004); box("br", (w, .3, H - z1), (cx, .15, (H + z1) / 2), br, 0); cur = cx + w / 2
    box("br", (X1 - cur, .3, H), ((cur + X1) / 2, .15, H / 2), br, 0); box("mull", (.05, .06, 1.35), (-2.6, .12, 1.55), dark, .006); blk = plain("glass_dark", (.01, .012, .016), .06); cu = plain("cur", (.10, .09, .085), .9)
    for i, x in enumerate((-4.9, -2.6, .55, 3.0)):
        box("upwin", (1.1, .04, 1.25), (x, -.004, 4.25), blk, .004); box("upsill", (1.25, .14, .05), (x, -.05, 3.60), dark, .006); box("uplin", (1.32, .02, .12), (x, -.006, 4.94), dark, .004); [box("upfr", (.05, .03, 1.25), (x + q, -.018, 4.25), dark, .004) for q in (-.525, 0, .525)]; [box("upfr", (1.0, .03, .05), (x, -.019, z), dark, .004) for z in (3.65, 4.25, 4.85)]
    box("roof", (15, 2.6, .10), (0, 1.0, H + .62), surface("asphalt_02", .6, 1., tint=(.35, .33, .33)), .01, (math.radians(32), 0, 0)); box("soffit", (15, .35, .16), (0, -.16, H + .02), dark, .01); gut = plain("gutter", (.05, .05, .055), .4)
    for rot, p, d in (((0, math.pi / 2, 0), (0, -.36, H + .08), 15), ((0, 0, 0), (1.45, -.07, H / 2), H)): bpy.ops.mesh.primitive_cylinder_add(radius=.045, depth=d, location=p, rotation=rot); bpy.context.object.data.materials.append(gut)
    box("lawn", (14, 3.2, .04), (0, -1.6, -.02), surface("leafy_grass", 1.6, 1., tint=(.32, .36, .26)), 0); [grass_blades((a, b), (-3.15, -.05), int(lawn * (b - a) / 10), 3, 1.25) for a, b in ((-6, 2.0), (3.2, 5.2))]; box("path", (1.15, 3.2, .05), (2.6, -1.6, -.012), surface("asphalt_02", 1.2, .4, tint=(.8, .8, .8)), .004); box("kerb", (30, .16, .16), (0, -3.28, -.04), surface("asphalt_02", .8, .4), .015); box("street", (40, 9, .02), (0, -7.8, -.11), asp, 0)
    hedge(-6.5, -3.7, -.75, -.15, .95, 26000); hedge(3.7, 6.8, -.8, -.15, 1.05, 26000, 9); model("trashbag", (3.45, -.55, 0), .5, .8); wd = bpy.context.scene.world.node_tree.nodes["Background"]; wd.inputs[0].default_value = (.010, .011, .018, 1); wd.inputs[1].default_value = .8
    area("sodium", (-4.7, -4.2, 4.6), .4, 210, (1, .66, .34), (-1, -1, .5)); area("sodium2", (6.5, -5.5, 4.8), .4, 120, (1, .66, .34), (3, -2, 0)); sheer("curtain", -3.33, -1.87, .22, .88, 2.22, 4.); fg = plain("frost", (.80, .78, .72), .6); fg.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = .9; box("frost", (.70, .006, .74), (.55, .14, 1.75), fg, 0); inn = plain("inner", (.55, .52, .47), .9)
    for x0, x1 in ((-4.4, -.8), (-.7, 1.7), (1.8, 3.5)): box("ib", (x1 - x0, .1, 2.6), ((x0 + x1) / 2, 3.2, 1.3), inn, 0); box("ic", (x1 - x0, 2.9, .1), ((x0 + x1) / 2, 1.75, 2.65), inn, 0); box("if", (x1 - x0, 2.9, .1), ((x0 + x1) / 2, 1.75, -.05), inn, 0); [box("iw", (.1, 2.9, 2.6), (x, 1.75, 1.3), inn, 0) for x in (x0, x1)]
    area("roomlamp", (-2.5, 2.7, 1.35), .14, 62, (1, .70, .42), (-2.6, 0, 1.4)); area("bathlamp", (.6, 1.8, 2.3), .3, 26, (1, .88, .72), (.5, 0, 1.6))

def relax(r, s, k=1.):
    """Fingers curl a little, as they do on every living hand."""
    pb = r.pose.bones; ax = (pb[f"finger5-1.{s}"].head - pb[f"finger2-1.{s}"].head).normalized(); q = -1 if s == "R" else 1
    for i in range(2, 6):
        for j, a in ((1, 16 + 4 * i), (2, 28), (3, 16)): P.bend(r, f"finger{i}-{j}.{s}", ax, q * a * k)

def vest(name, b, r):
    """Stab vest: grows out of the chest of this very body. Lettering on the front."""
    me = b.data; g = b.vertex_groups.get("body"); ok = lambda v: (g is None or any(x.group == g.index and x.weight > .5 for x in v.groups)); zs = r.pose.bones["neck01"].head.z; hi, lo = zs + .015, zs - .43; keep, idx, vs = [], {}, me.vertices; hw = lambda z: .205 if z < zs - .17 else .205 - .055 * min(1, (z - zs + .17) / .12)
    for p in me.polygons:
        c = p.center
        if lo < c.z < hi and abs(c.x) < hw(c.z) and all(ok(vs[i]) for i in p.vertices): keep.append(tuple(p.vertices))
    for f in keep:
        for i in f: idx.setdefault(i, len(idx))
    pts = [None] * len(idx)
    for i, k in idx.items(): pts[k] = vs[i].co + vs[i].normal * .032
    m = bpy.data.meshes.new(name + "_vest"); m.from_pydata(pts, [], [tuple(idx[i] for i in f) for f in keep]); m.polygons.foreach_set("use_smooth", [True] * len(keep)); o = link(bpy.data.objects.new(name + "_vest", m)); cl = surface("denim_fabric_03", .16, .8, tint=(.05, .055, .07)); m.materials.append(cl)
    q = o.modifiers.new("s", "SMOOTH"); q.factor = .5; q.iterations = 14; q = o.modifiers.new("t", "SOLIDIFY"); q.thickness = .022; q.offset = 0; q = o.modifiers.new("u", "SUBSURF"); q.levels = q.render_levels = 2; o.parent = r
    y = min(v.y for v in pts if abs(v.x) < .09 and zs - .22 < v.z < zs - .08); cu = bpy.data.curves.new("txt", "FONT"); cu.body = "POLICE"; cu.size = .062; cu.align_x = "CENTER"; cu.extrude = .0008; t = link(bpy.data.objects.new(name + "_txt", cu)); cu.materials.append(plain("reflective", (.78, .80, .82), .35)); t.location = (0, y - .020, zs - .185); t.rotation_euler = (math.radians(84), 0, 0); t.parent = r
    pt = box(name + "_patch", (.27, .006, .075), (0, y - .014, zs - .163), plain("patch", (.010, .012, .02), .7), .003, (math.radians(-6), 0, 0)); pt.parent = r; return o

DOWN = ((.10, .03, -1), (.03, -.16, -1))
HOLD = ((.10, .55, -.83), (.18, -.90, .12))
def stand(name, loc, rz, L=DOWN, R=DOWN, cap=False, **k):
    """Standing figure. L / R = directions of upper and lower arm, x outwards."""
    b, r = P.human(name, **k)
    for s, q, a in (("L", 1, L), ("R", -1, R)): P.point(r, f"upperarm01.{s}", (q * a[0][0], a[0][1], a[0][2])); P.point(r, f"lowerarm01.{s}", (q * a[1][0], a[1][1], a[1][2])); P.point(r, f"upperleg01.{s}", (q * .035, 0, -1)); P.point(r, f"lowerleg01.{s}", (q * .01, .03, -1)); P.point(r, f"foot.{s}", (q * .12, -.95, -.30)); relax(r, s, 1.5 if a is HOLD else .8)
    if cap == "vest": vest(name, b, r)
    elif cap:
        navy = plain("capcloth", (.012, .015, .03), .7); hd = r.pose.bones["head"].tail; z = max((v.co.z for v in b.data.vertices), default=1.8)
        bpy.ops.mesh.primitive_cylinder_add(radius=.098, depth=.055, location=(0, hd.y - .015, z - .035), vertices=64); c1 = bpy.context.object; c1.scale = (.86, 1.06, 1); bpy.ops.mesh.primitive_cylinder_add(radius=.135, depth=.032, location=(0, hd.y - .02, z + .010), rotation=(math.radians(8), 0, 0), vertices=64); c2 = bpy.context.object; bpy.ops.mesh.primitive_cylinder_add(radius=.088, depth=.006, location=(0, hd.y - .085, z - .058), rotation=(math.radians(22), 0, 0), vertices=64); c3 = bpy.context.object; bd = box("capbadge", (.030, .008, .036), (0, hd.y - .122, z - .030), plain("silver", (.75, .75, .78), .25, 1.), .006)
        for c, m in ((c1, navy), (c2, navy), (c3, plain("peak", (.01, .01, .012), .15)), (bd, None)):
            if m: c.data.materials.append(m); v = c.modifiers.new("b", "BEVEL"); v.width = .008 if c != c3 else .002; v.segments = 3; v.limit_method = "ANGLE"
            c.parent = r
    r.location = loc; r.rotation_euler.z = rz; bpy.context.view_layer.update(); return r

def navy_clothes():
    for m in bpy.data.materials:
        if "worksuit" in m.name.lower() and m.use_nodes:
            q = m.node_tree.nodes.get("Principled BSDF")
            if q: [m.node_tree.links.remove(l) for l in list(q.inputs["Base Color"].links)]; q.inputs["Base Color"].default_value = (.012, .016, .032, 1)

def street(n=N("street")):
    """Across the street, barefoot. Her light is on. Somebody walks past the curtain."""
    film(n, exposure=1.5); M = mats(); house(M); door_set(M, (2.6, .10, 0), 0, 0, W=.90, paint=plain("doorgreen", (.045, .085, .075), .35)); m = stand("shade", (-3.9, 1.0, 0), math.radians(90), age=.62, muscle=.42, weight=.35, height=.55, skin="middleage_caucasian_male", clothes=("male_casualsuit05",), hair="short02")
    for f in range(-1, n + 1): t = f / FPS; key(m, f, location=(-3.95 + 1.30 * ease(t, 3.4, 5.2), 1.0, .012 * abs(math.sin(t * 5.2)) * (ease(t, 3.4, 3.8) - ease(t, 4.8, 5.2))))
    shoot(n, lambda t: (.2, -10.8, 1.55), lambda t: mix((-.3, 0, 1.75), (-2.1, 0, 1.6), ease(t, 1.6, 3.6)), lambda t: 38 + 34 * ease(t, 1.6, 5.4), 1.2, amp=1.2, seed=51, fstop=4)

def strobe(n, spots, look, power):
    bl = [area("blue", x, .22, 0, (.05, .16, 1), look) for x in spots]
    for f in range(-1, n + 1):
        ph = f / FPS * 1.2   # left and right lamp in turn: 2.4 soft flashes a second (the hard double flashes were about 7 a second)
        for i, l in enumerate(bl): k = (ph - .5 * i) % 1; l.data.energy = power * (.012 + (.85 * math.sin(math.pi * k / .42) ** 2 if k < .42 else 0)); l.data.keyframe_insert("energy", frame=f)
    return bl

COP = dict(age=.55, muscle=.6, weight=.55, height=.62, skin="middleage_caucasian_male", clothes=("male_worksuit01", "shoes04"), hair="short04", cap="vest")
def police(n=N("police")):
    """Blue light on the brick. They bring him out. He does not fight."""
    film(n, exposure=1.15); M = mats(); house(M, 60000); door_set(M, (2.6, .10, 0), math.pi, 88, W=.90, paint=plain("doorgreen", (.045, .085, .075), .35)); area("hall", (2.6, 1.9, 2.1), .5, 170, (1, .80, .56), (2.6, -1.5, .6)); hold = ((.42, -.12, -.85), (.80, -.42, .05))
    g = [stand("cop1", (2.08, -.78, 0), .04, L=HOLD, **COP), stand("man", (2.60, -.80, 0), 0, L=((.10, .42, -.9), (-.45, .45, -.75)), R=((.10, .42, -.9), (-.45, .45, -.75)), age=.62, muscle=.4, weight=.3, height=.5, skin="middleage_caucasian_male", clothes=("male_casualsuit05", "shoes04"), hair="short02"), stand("cop2", (3.12, -.76, 0), -.04, R=HOLD, **{**COP, "height": .58, "skin": "middleage_african_male"})]
    for b, a in (("neck01", 14), ("neck02", 14), ("head", 16)): P.bend(g[1], b, (1, 0, 0), a)
    navy_clothes(); b0 = [q.location.copy() for q in g]; strobe(n, ((5.4, -7.0, 1.6), (6.4, -7.0, 1.6)), (2.0, 0, 1.4), 1300); base = {}
    for f in range(-1, n + 1):
        t = f / FPS
        for i, q in enumerate(g):
            u = t * 5.0 + i * 1.3; key(q, f, location=b0[i] + Vector((.012 * math.sin(u), -.55 * t, .012 * abs(math.sin(u)))))
            for s, z in (("L", 1), ("R", -1)):
                a = 15 * math.sin(u) * z
                for bn, w in ((f"upperleg01.{s}", -a), (f"lowerleg01.{s}", 8 + 22 * max(0, math.cos(u) * z))):
                    pb = q.pose.bones[bn]; pb.rotation_mode = "QUATERNION"; k = (i, bn)
                    if k not in base: base[k] = pb.rotation_quaternion.copy()
                    pb.rotation_quaternion = base[k] @ Euler((math.radians(w), 0, 0)).to_quaternion(); pb.keyframe_insert("rotation_quaternion", frame=f)
    car = plain("carpaint", (.02, .022, .03), .2); box("car", (1.8, 1.0, .55), (-.55, -7.6, .92), car, .16); box("cabin", (1.3, .9, .42), (-.75, -7.6, 1.24), plain("glass_dark", (.01, .012, .016), .05), .14)
    bar = [box("bar", (.34, .2, .09), (-1.0 + .42 * i, -7.6, 1.50), plain("bar%d" % i, (.03, .12, 1), .3, 0, 1.), .03) for i in range(2)]
    for i, o in enumerate(bar):
        e = o.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]
        for f in range(-1, n + 1): k = (f / FPS * 1.9 - .5 * i) % 1; e.default_value = 30 if k < .10 or .17 < k < .27 else .3; e.keyframe_insert("default_value", frame=f)
    shoot(n, lambda t: (.6, -10.2, 1.55), lambda t: (2.62 - .04 * t, 0, 1.25), 58, 1, amp=1.2, seed=61, fstop=1.6, focus=9.2)

def officer(n=N("officer")):
    """He walks over to her. She looks at his badge, because his face is worse."""
    film(n, exposure=1.35); M = mats(); house(M, 50000); door_set(M, (2.6, .10, 0), math.pi, 88, W=.90, paint=plain("doorgreen", (.045, .085, .075), .35)); area("hall", (2.6, 1.9, 2.1), .5, 170, (1, .80, .56), (2.6, -1.5, .6)); c = stand("cop", (1.0, -8.55, 0), 0, **COP); navy_clothes()
    for b, a in (("neck02", 6), ("head", 9)): P.bend(c, b, (1, 0, 0), a)
    dg = bpy.context.evaluated_depsgraph_get(); sv = plain("silver", (.75, .75, .78), .22, 1.); blk = plain("radio", (.015, .015, .017), .45); bpy.context.view_layer.update()
    def chest(x, z):   # nearest cloth surface in front of the chest
        h = [q for q in (o.ray_cast(o.matrix_world.inverted() @ Vector((1.0 + x, -9.4, z)), (o.matrix_world.inverted().to_3x3() @ Vector((0, 1, 0))).normalized(), depsgraph=dg) + (o,) for o in bpy.data.objects if o.name.startswith("cop") and o.type == "MESH" and "cap" not in o.name) if q[0]]; return min(((q[4].matrix_world @ q[1]).y for q in h), default=-8.7)
    it = []
    for nm, s, x, z, m, bv in (("badge", (.046, .008, .058), .105, 1.20, sv, .012), ("tag", (.075, .006, .018), -.10, 1.215, sv, .003), ("radio", (.050, .028, .095), -.135, 1.40, blk, .008), ("radio_grill", (.036, .004, .030), -.135, 1.39, plain("grill", (.05, .05, .055), .6), .003)): it.append(box(nm, s, (1.0 + x, chest(x, z) - s[1] / 2 - (.031 if nm == "radio_grill" else 0), z), m, bv))
    bpy.context.view_layer.update()
    for o in it: o.parent = c; o.matrix_parent_inverse = c.matrix_world.inverted()
    b0 = c.location.copy(); strobe(n, ((3.6, -8.6, 1.7), (3.9, -7.6, 1.7)), (1.0, -8.6, 1.4), 170); area("key", (-1.4, -10.4, 2.6), .6, 26, (1, .70, .42), (1.0, -8.6, 1.4)); go = lambda t: ease(t, -.6, 1.9)
    for f in range(-1, n + 1): t = f / FPS; k = 1 - go(t); key(c, f, location=b0 + Vector((.5 * k + .010 * math.sin(t * 5) * k + wobble(t, 66, .008), 2.6 * k, .015 * abs(math.sin(t * 5)) * min(1, 3 * k) + .003 * math.sin(t * 1.7))))
    shoot(n, lambda t: (1.0, -9.62, 1.56), lambda t: mix((1.25, -7.5, 1.45), (1.0, -8.6, 1.30), ease(t, .7, 2.1)), lambda t: 34 + 9 * ease(t, .9, 5.), 1, amp=1., seed=67, fstop=1.8, focus=.86)

if __name__ == "__main__":
    # <shot> <out dir> <pct> <samples> [frames: "0-164" | "10,60"]
    a = sys.argv[sys.argv.index("--") + 1:]; reset(); sc = cycles(pct=int(a[2]), samples=int(a[3]), blur=True)
    globals()[a[0]](); sc.render.motion_blur_shutter *= FPS / 24   # the 12 fps preview blurs like the 24 fps film
    if a[1].endswith(".blend"):   # one self-contained file for the cloud (no MPFB, no asset folders needed there)
        bpy.data.orphans_purge(do_recursive=True); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[1]), compress=True); sys.exit(0)
    if os.environ.get("CROP"):   # close look: CROP="x0,x1,y0,y1" in 0..1 from the lower left
        r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, os.environ["CROP"].split(","))
        sc.view_settings.exposure += float(os.environ.get("LIFT", 0))
    spec, _, part = (a[4] if len(a) > 4 else "all").partition(":")   # "all" | "0-164" | "10,60", optionally ":<part>/<parts>" for the cloud
    fr = [int(x) for x in spec.split(",")] if "," in spec or spec.isdigit() else list(range(sc.frame_start, sc.frame_end + 1)) if spec == "all" else list(range(int(spec.split("-")[0]), int(spec.split("-")[1]) + 1))
    if part: fr = fr[int(part.split("/")[0])::int(part.split("/")[1])]
    os.makedirs(a[1], exist_ok=True)
    for f in fr:
        out = os.path.join(os.path.abspath(a[1]), f"{f:04d}.png")
        if os.path.exists(out): continue
        t0 = time.time(); sc.frame_set(f); sc.render.filepath = out; bpy.ops.render.render(write_still=True); print(f"FRAME {f} {time.time() - t0:.0f}s", flush=True)
