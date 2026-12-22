"""Render some frames of a packed .blend on a cloud runner: blender -b shot.blend -P render_frames.py -- <out dir> <part> <parts> <pct> <samples> [step]"""
import os, sys, time
import bpy
a = sys.argv[sys.argv.index("--") + 1:]; out, part, parts, pct, smp = a[0], int(a[1]), int(a[2]), int(a[3]), int(a[4]); step = int(a[5]) if len(a) > 5 else 1
sc = bpy.context.scene; sc.cycles.device = "CPU"; sc.cycles.samples = smp; sc.render.resolution_percentage = pct; os.makedirs(out, exist_ok=True)
for f in list(range(sc.frame_start, sc.frame_end + 1, step))[part::parts]:   # every n-th frame: all parts take equally long
    t = time.time(); sc.frame_set(f); sc.render.filepath = os.path.join(os.path.abspath(out), f"{f:04d}.png"); bpy.ops.render.render(write_still=True); print(f"FRAME {f} {time.time() - t:.0f}s", flush=True)
