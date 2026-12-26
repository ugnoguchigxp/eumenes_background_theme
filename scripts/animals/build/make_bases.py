"""
Builds the two parametric quadruped base families (carnivore & ungulate) in Blender 5.3.1
using watertight quad control cages + Catmull-Clark Subdivision Level 2, with:
  - Integrated ears (3-segment flattened blades with inner/outer curve)
  - 5-segment tail extruded from pure-quad rump cap
  - Anatomically angled forelimbs (scapula->upper_arm->forearm->metacarpus->foot)
    and hindlimbs (thigh->shin->metatarsus->foot) with iconic hock zigzag
  - Cloven hooves for ungulates, rounded paws for carnivores
  - Convex eye surfaces fitted onto the orbital ridge
  - Strictly non-overlapping UV islands (left/right separated)
  - Per-vertex anatomical coordinates `anat` (s, theta, limb_t, part_id, side)
  - 45-bone rest pose (41 deform + 4 ground-contact toe nodes) & normalized skin weights
  - Normalized to shoulderHeight = 1.0 m, standing on y = 0, coordinate convention:
      +X = animal's left, +Y = up, +Z = forward (nose)

Run ONLY via scripts/blender.ts:
  bun scripts/blender.ts --factory-startup --python scripts/animals/build/make_bases.py -- verification-reports/animals/raw
"""

import json
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# Parse output directory after "--"
argv = sys.argv
out_dir = argv[argv.index("--") + 1] if "--" in argv else "verification-reports/animals/raw"
os.makedirs(out_dir, exist_ok=True)

# ---------------------------------------------------------------------------
# Bone specification (must match scripts/animals/rig.ts 1-to-1)
# ---------------------------------------------------------------------------
BONE_NAMES = [
    "root", "pelvis", "spine1", "spine2", "spine3", "chest", "neck1", "neck2", "head", "jaw",
    "eye_l", "eye_r",
    "ear_l_1", "ear_l_2", "ear_l_3", "ear_r_1", "ear_r_2", "ear_r_3",
    "tail1", "tail2", "tail3", "tail4", "tail5",
    "scapula_l", "upper_arm_l", "forearm_l", "metacarpus_l", "front_foot_l",
    "scapula_r", "upper_arm_r", "forearm_r", "metacarpus_r", "front_foot_r",
    "thigh_l", "shin_l", "metatarsus_l", "hind_foot_l",
    "thigh_r", "shin_r", "metatarsus_r", "hind_foot_r",
    "front_toe_l", "front_toe_r", "hind_toe_l", "hind_toe_r",
]
DEFORM_COUNT = 41
BONE_INDEX = {n: i for i, n in enumerate(BONE_NAMES)}

# ---------------------------------------------------------------------------
# Helper math
# ---------------------------------------------------------------------------
def smoothstep(a, b, x):
    t = np.clip((x - a) / max(b - a, 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def v3(x, y, z):
    return np.array([float(x), float(y), float(z)], dtype=np.float64)

# Subdivision is axis-independent, so keep all coordinates in animal space.

# ---------------------------------------------------------------------------
# Species parameter tables (all dimensions relative to shoulderHeight = 1.0 m)
# ---------------------------------------------------------------------------
def carnivore_params():
    base = dict(
        family="carnivore",
        shoulder_m=0.72,
        base_colour="#8c8376",
        sub_colour="#d3ccc0",
        # Torso & spine (z=0 is hip center, positive forward toward chest/nose)
        torso_len=0.84,         # hip to shoulder Z distance
        hip_y=0.95,             # hip center Y
        withers_y=1.00,         # top of shoulder/withers Y (scaled so max shoulder/withers ~ 1.0)
        chest_y=0.45,           # bottom of chest (sternum) Y
        belly_y=0.56,           # belly bottom at waist Y
        rib_w=0.220,            # half-width of ribcage
        waist_w=0.168,          # half-width of waist
        hip_w=0.205,            # half-width of pelvis/rump
        shoulder_w=0.215,       # half-width at shoulders
        rump_drop=0.07,         # rump slope downward at rear
        # Neck
        neck_len=0.24,
        neck_angle=0.54,        # radians upward from horizontal
        neck_r_base=0.168,
        neck_r_top=0.135,
        # Head
        skull_len=0.215,
        skull_w=0.158,
        skull_h=0.148,
        cheek_bulge=0.22,       # plush rounded lower cheeks
        stop_drop=0.064,        # forehead drop to muzzle bridge
        muzzle_len=0.150,
        muzzle_w=0.082,
        muzzle_h=0.076,
        muzzle_taper=0.76,
        jaw_depth=0.056,
        jaw_wide=0.078,
        eye_size=0.025,
        eye_apart=0.076,
        eye_forward=0.050,      # relative to skull front
        eye_height=0.024,
        # Ears (integrated 3-segment blade)
        ear_len=0.155,
        ear_w=0.092,
        ear_thick=0.026,
        ear_spread=0.095,       # lateral X offset of ear root
        ear_tilt=0.16,          # outward splay radians
        ear_round=0.18,         # 0 = pointed wolf/shiba, 1 = rounded lion/tiger
        ear_droop=0.0,          # 0 = erect, 1 = hanging
        # Tail
        tail_len=0.56,
        tail_r0=0.074,
        tail_r1=0.036,
        tail_droop=-0.42,       # angle from rear horizontal (neg = hangs down, pos = curls up)
        tail_curl=0.0,          # curl amount over segments
        # Forelimbs (hip-relative Z at shoulder = torso_len)
        fore_x=0.145,
        scap_len=0.22,
        scap_angle=-0.40,       # slope forward-down (neg = head higher-back, shoulder fwd)
        uarm_len=0.24,
        uarm_angle=0.52,        # slope backward-down to elbow
        farm_len=0.30,
        farm_angle=0.04,        # nearly vertical to wrist
        mc_len=0.12,
        mc_angle=-0.10,         # slightly forward slope
        paw_len=0.108,
        paw_w=0.068,
        paw_h=0.046,
        fore_girth=1.16,
        # Hindlimbs
        hind_x=0.145,
        thigh_len=0.29,
        thigh_angle=-0.44,      # slope forward-down to knee
        shin_len=0.31,
        shin_angle=0.60,        # slope backward-down to hock
        mt_len=0.23,
        mt_angle=-0.05,         # nearly vertical
        hind_girth=1.20,
        # Foot style
        cloven=False,
        is_feline=False,
    )

    def make(overrides, shoulder_m, base_colour, sub_colour):
        p = dict(base)
        p.update(overrides)
        p["shoulder_m"] = shoulder_m
        p["base_colour"] = base_colour
        p["sub_colour"] = sub_colour
        return p

    species = {
        "wolf": base,
        "shiba": make(dict(
            torso_len=0.85, hip_y=0.982, withers_y=1.00, chest_y=0.416, belly_y=0.518,
            rib_w=0.259, waist_w=0.211, hip_w=0.249, shoulder_w=0.257, rump_drop=0.05,
            neck_len=0.364, neck_angle=1.028, neck_r_base=0.248, neck_r_top=0.197,
            skull_len=0.259, skull_w=0.230, skull_h=0.217, cheek_bulge=0.42, stop_drop=0.061,
            muzzle_len=0.121, muzzle_w=0.099, muzzle_h=0.092, muzzle_taper=0.78, jaw_depth=0.069,
            eye_size=0.038, eye_apart=0.096, eye_height=0.019,
            ear_len=0.208, ear_w=0.121, ear_thick=0.053, ear_spread=0.134, ear_tilt=0.16, ear_round=0.25,
            tail_len=0.845, tail_r0=0.111, tail_r1=0.069, tail_droop=0.74, tail_curl=0.94,
            fore_x=0.146, hind_x=0.151,
            fore_girth=1.32, hind_girth=1.35,
            paw_len=0.116, paw_w=0.078, paw_h=0.055,
        ), 0.39, "#b88a59", "#dfd7ca"),
        "husky": make(dict(
            torso_len=0.82, chest_y=0.44, belly_y=0.54,
            rib_w=0.235, waist_w=0.185, hip_w=0.220, shoulder_w=0.230,
            neck_len=0.22, neck_angle=0.56, neck_r_base=0.182, neck_r_top=0.150,
            skull_len=0.215, skull_w=0.165, skull_h=0.152, cheek_bulge=0.26, stop_drop=0.062,
            muzzle_len=0.150, muzzle_w=0.082, muzzle_h=0.076, muzzle_taper=0.74,
            eye_size=0.026, eye_apart=0.072,
            ear_len=0.150, ear_w=0.088, ear_thick=0.026, ear_spread=0.096, ear_tilt=0.16, ear_round=0.20,
            tail_len=0.56, tail_r0=0.082, tail_r1=0.048, tail_droop=0.55, tail_curl=0.62,
            fore_x=0.148, hind_x=0.148,
            fore_girth=1.18, hind_girth=1.20,
            paw_len=0.105, paw_w=0.066,
        ), 0.56, "#666b72", "#d8d6d0"),
        "dachshund": make(dict(
            torso_len=1.50, hip_y=0.88, withers_y=0.95, chest_y=0.34, belly_y=0.48,
            rib_w=0.23, waist_w=0.20, hip_w=0.22, shoulder_w=0.23,
            neck_len=0.30, neck_angle=0.62, neck_r_base=0.15, neck_r_top=0.12,
            skull_len=0.26, skull_w=0.145, skull_h=0.140, stop_drop=0.072,
            muzzle_len=0.21, muzzle_w=0.082, muzzle_h=0.076, muzzle_taper=0.72,
            eye_size=0.029, eye_apart=0.084,
            ear_len=0.28, ear_w=0.115, ear_thick=0.018, ear_round=0.78, ear_droop=1.0,
            tail_len=0.52, tail_r0=0.052, tail_r1=0.020, tail_droop=-0.20,
            fore_x=0.165, hind_x=0.16,
            scap_len=0.18, uarm_len=0.15, farm_len=0.16, mc_len=0.08,
            thigh_len=0.18, shin_len=0.17, mt_len=0.13,
            paw_len=0.125, paw_w=0.072, paw_h=0.048,
            fore_girth=1.35, hind_girth=1.30,
        ), 0.22, "#734a35", "#9f7653"),
        "corgi": make(dict(
            torso_len=1.28, hip_y=0.90, withers_y=0.96, chest_y=0.40, belly_y=0.54,
            rib_w=0.25, waist_w=0.21, hip_w=0.24, shoulder_w=0.24,
            neck_len=0.28, neck_angle=0.58, neck_r_base=0.16, neck_r_top=0.13,
            skull_len=0.23, skull_w=0.155, skull_h=0.135, stop_drop=0.068,
            muzzle_len=0.17, muzzle_w=0.070, muzzle_h=0.068, muzzle_taper=0.65,
            eye_size=0.030, eye_apart=0.076,
            ear_len=0.22, ear_w=0.085, ear_tilt=0.36, ear_round=0.35,
            tail_len=0.12, tail_r0=0.048, tail_r1=0.028, tail_droop=0.10,
            fore_x=0.17, hind_x=0.165,
            scap_len=0.19, uarm_len=0.17, farm_len=0.19, mc_len=0.09,
            thigh_len=0.21, shin_len=0.20, mt_len=0.15,
            paw_len=0.105, paw_w=0.062, paw_h=0.042,
            fore_girth=1.32, hind_girth=1.30,
        ), 0.28, "#b78353", "#dfd9ce"),
        "chihuahua": make(dict(
            torso_len=0.96, hip_y=0.92, chest_y=0.52, belly_y=0.62,
            rib_w=0.21, waist_w=0.16, hip_w=0.19, shoulder_w=0.20,
            neck_len=0.28, neck_angle=0.68, neck_r_base=0.14, neck_r_top=0.12,
            skull_len=0.28, skull_w=0.20, skull_h=0.185, stop_drop=0.105,
            muzzle_len=0.12, muzzle_w=0.068, muzzle_h=0.062, muzzle_taper=0.62,
            jaw_depth=0.046,
            eye_size=0.046, eye_apart=0.095, eye_height=0.036,
            ear_len=0.28, ear_w=0.105, ear_tilt=0.45, ear_round=0.28,
            tail_len=0.46, tail_r0=0.046, tail_r1=0.022, tail_droop=0.55, tail_curl=0.45,
            fore_x=0.14, hind_x=0.135,
            fore_girth=0.88, hind_girth=0.90,
            paw_len=0.095, paw_w=0.052,
        ), 0.18, "#bca07c", "#e0d5c3"),
        "bulldog": make(dict(
            torso_len=0.84, hip_y=0.86, withers_y=0.98, chest_y=0.38, belly_y=0.58,
            rib_w=0.29, waist_w=0.22, hip_w=0.23, shoulder_w=0.31,
            neck_len=0.20, neck_angle=0.42, neck_r_base=0.195, neck_r_top=0.175,
            skull_len=0.24, skull_w=0.20, skull_h=0.175, stop_drop=0.115,
            muzzle_len=0.088, muzzle_w=0.115, muzzle_h=0.095, muzzle_taper=0.90,
            jaw_depth=0.072, jaw_wide=0.115,
            eye_size=0.028, eye_apart=0.095, eye_height=0.032,
            ear_len=0.10, ear_w=0.062, ear_round=0.72, ear_droop=0.62, ear_tilt=0.55,
            tail_len=0.14, tail_r0=0.052, tail_r1=0.026, tail_droop=-0.4,
            fore_x=0.23, hind_x=0.175,
            uarm_len=0.22, farm_len=0.25, mc_len=0.10,
            thigh_len=0.26, shin_len=0.26, mt_len=0.20,
            fore_girth=1.42, hind_girth=1.28,
            paw_len=0.105, paw_w=0.064,
        ), 0.36, "#a78e73", "#d8d1c7"),
        "greyhound": make(dict(
            torso_len=0.88, hip_y=0.97, withers_y=0.99, chest_y=0.43, belly_y=0.73,
            rib_w=0.145, waist_w=0.085, hip_w=0.14, shoulder_w=0.135, rump_drop=0.12,
            neck_len=0.38, neck_angle=0.70, neck_r_base=0.10, neck_r_top=0.076,
            skull_len=0.185, skull_w=0.086, skull_h=0.090, stop_drop=0.032,
            muzzle_len=0.175, muzzle_w=0.048, muzzle_h=0.050, muzzle_taper=0.66,
            jaw_depth=0.038, jaw_wide=0.044,
            eye_size=0.020, eye_apart=0.052,
            ear_len=0.105, ear_w=0.050, ear_round=0.40, ear_droop=0.42, ear_tilt=0.46,
            tail_len=0.58, tail_r0=0.036, tail_r1=0.014, tail_droop=-0.65,
            fore_x=0.10, hind_x=0.11,
            scap_len=0.24, uarm_len=0.25, farm_len=0.36, mc_len=0.14,
            thigh_len=0.32, shin_len=0.36, mt_len=0.27,
            fore_girth=0.90, hind_girth=1.02,
            paw_len=0.100, paw_w=0.046,
        ), 0.72, "#9a8f82", "#cbc2b5"),
        "retriever": make(dict(
            torso_len=0.90, chest_y=0.50, belly_y=0.61,
            rib_w=0.20, waist_w=0.155, hip_w=0.185, shoulder_w=0.19,
            neck_len=0.354, neck_angle=0.76, neck_r_base=0.164, neck_r_top=0.124,
            skull_len=0.20, skull_w=0.125, skull_h=0.115, stop_drop=0.056,
            muzzle_len=0.16, muzzle_w=0.068, muzzle_h=0.066, muzzle_taper=0.82,
            ear_len=0.262, ear_spread=0.066, ear_w=0.081, ear_round=0.72, ear_droop=0.95, ear_thick=0.043, pendant=True,
            tail_len=0.605, tail_r0=0.056, tail_r1=0.022, tail_droop=-0.12,
            fore_girth=1.12, hind_girth=1.12,
        ), 0.58, "#bfa172", "#d8c49d"),
        "golden": make(dict(
            torso_len=0.867, hip_y=0.977, withers_y=1.00, chest_y=0.445, belly_y=0.526,
            rib_w=0.233, waist_w=0.182, hip_w=0.216, shoulder_w=0.224, rump_drop=0.055,
            neck_len=0.427, neck_angle=0.987, neck_r_base=0.212, neck_r_top=0.168,
            skull_len=0.259, skull_w=0.196, skull_h=0.191, cheek_bulge=0.18, stop_drop=0.049,
            muzzle_len=0.173, muzzle_w=0.117, muzzle_h=0.115, muzzle_taper=0.94,
            jaw_depth=0.083, jaw_wide=0.097, eye_size=0.034, eye_apart=0.094, eye_height=0.023,
            ear_len=0.358, ear_w=0.124, ear_round=0.85, ear_droop=0.96,
            ear_thick=0.071, ear_spread=0.094, pendant=True, eye_aspect=0.704, broad_muzzle=0.82,
            tail_len=0.739, tail_r0=0.076, tail_r1=0.027, tail_droop=-0.058, tail_curl=0.21,
            fore_x=0.135, hind_x=0.141, fore_girth=1.34, hind_girth=1.49,
            thigh_len=0.324, thigh_angle=-0.586, shin_len=0.361, shin_angle=0.694,
            paw_len=0.134, paw_w=0.079, paw_h=0.052,
        ), 0.585, "#d6a15e", "#f2d6a1"),
        "poodle": make(dict(
            torso_len=0.82, chest_y=0.50, belly_y=0.68,
            rib_w=0.16, waist_w=0.11, hip_w=0.15, shoulder_w=0.155,
            neck_len=0.34, neck_angle=0.78, neck_r_base=0.105, neck_r_top=0.082,
            skull_len=0.18, skull_w=0.095, skull_h=0.095, stop_drop=0.044,
            muzzle_len=0.18, muzzle_w=0.045, muzzle_h=0.048, muzzle_taper=0.66,
            ear_len=0.22, ear_w=0.070, ear_round=0.82, ear_droop=1.0,
            tail_len=0.30, tail_r0=0.044, tail_r1=0.028, tail_droop=0.75,
            fore_girth=0.88, hind_girth=0.92,
        ), 0.55, "#c9c0b2", "#dcd5ca"),
        "cat": make(dict(
            torso_len=0.973, hip_y=0.988, withers_y=0.978, chest_y=0.421, belly_y=0.483,
            rib_w=0.214, waist_w=0.176, hip_w=0.228, shoulder_w=0.213, rump_drop=0.05,
            neck_len=0.318, neck_angle=1.02, neck_r_base=0.196, neck_r_top=0.154,
            skull_len=0.257, skull_w=0.231, skull_h=0.224, cheek_bulge=0.28, stop_drop=0.051,
            muzzle_len=0.058, muzzle_w=0.105, muzzle_h=0.082, muzzle_taper=0.83,
            jaw_depth=0.061, jaw_wide=0.089,
            eye_size=0.049, eye_apart=0.094, eye_height=0.008,
            ear_len=0.219, ear_w=0.124, ear_thick=0.048, ear_spread=0.137, ear_tilt=0.286, ear_round=0.18,
            tail_len=1.06, tail_r0=0.067, tail_r1=0.042, tail_droop=0.13, tail_curl=0.48,
            fore_x=0.12, hind_x=0.129,
            scap_len=0.22, uarm_len=0.23, farm_len=0.28, mc_len=0.10,
            thigh_len=0.28, shin_len=0.30, mt_len=0.21,
            fore_girth=1.11, hind_girth=1.21,
            paw_len=0.098, paw_w=0.066, paw_h=0.052,
            is_feline=True,
        ), 0.25, "#93887a", "#d7d1c5"),
        "tiger": make(dict(
            torso_len=1.08, hip_y=0.95, withers_y=1.00, chest_y=0.48, belly_y=0.60,
            rib_w=0.22, waist_w=0.17, hip_w=0.205, shoulder_w=0.225, rump_drop=0.06,
            neck_len=0.24, neck_angle=0.42, neck_r_base=0.18, neck_r_top=0.16,
            skull_len=0.25, skull_w=0.205, skull_h=0.175, stop_drop=0.068,
            muzzle_len=0.112, muzzle_w=0.112, muzzle_h=0.098, muzzle_taper=0.88,
            jaw_depth=0.074, jaw_wide=0.105,
            eye_size=0.027, eye_apart=0.095, eye_height=0.028,
            ear_len=0.125, ear_w=0.082, ear_tilt=0.38, ear_round=0.90,
            tail_len=0.82, tail_r0=0.056, tail_r1=0.032, tail_droop=-0.22,
            fore_x=0.16, hind_x=0.15,
            scap_len=0.26, uarm_len=0.26, farm_len=0.28, mc_len=0.12,
            thigh_len=0.31, shin_len=0.32, mt_len=0.22,
            fore_girth=1.45, hind_girth=1.40,
            paw_len=0.132, paw_w=0.078, paw_h=0.050,
            is_feline=True,
        ), 0.92, "#b57d4d", "#dad2c4"),
        "lion": make(dict(
            torso_len=1.02, hip_y=0.93, withers_y=1.00, chest_y=0.48, belly_y=0.61,
            rib_w=0.205, waist_w=0.155, hip_w=0.19, shoulder_w=0.215, rump_drop=0.07,
            neck_len=0.27, neck_angle=0.44, neck_r_base=0.17, neck_r_top=0.145,
            skull_len=0.25, skull_w=0.17, skull_h=0.15, stop_drop=0.040,
            muzzle_len=0.155, muzzle_w=0.094, muzzle_h=0.088, muzzle_taper=0.92,
            jaw_depth=0.070, jaw_wide=0.090,
            eye_size=0.023, eye_apart=0.074, eye_height=0.026,
            ear_len=0.095, ear_w=0.054, ear_tilt=0.34, ear_round=0.95,
            tail_len=0.80, tail_r0=0.046, tail_r1=0.026, tail_droop=-0.25,
            fore_x=0.155, hind_x=0.145,
            fore_girth=1.35, hind_girth=1.30,
            paw_len=0.114, paw_w=0.068, paw_h=0.046,
            is_feline=True,
        ), 1.05, "#b3966e", "#d5c6ad"),
    }

    dial_overrides = {
        "muzzle_len": dict(muzzle_len=base["muzzle_len"] + 0.08),
        "muzzle_wide": dict(muzzle_w=base["muzzle_w"] + 0.032, muzzle_h=base["muzzle_h"] + 0.022),
        "stop_angle": dict(stop_drop=base["stop_drop"] + 0.045),
        "skull_wide": dict(skull_w=base["skull_w"] + 0.048, skull_h=base["skull_h"] + 0.025),
        "jaw_wide": dict(jaw_wide=base["jaw_wide"] + 0.038, jaw_depth=base["jaw_depth"] + 0.026),
        "eye_size": dict(eye_size=base["eye_size"] + 0.015),
        "eye_apart": dict(eye_apart=base["eye_apart"] + 0.024),
        "ear_len": dict(ear_len=base["ear_len"] + 0.11),
        "ear_wide": dict(ear_w=base["ear_w"] + 0.032),
        "ear_round": dict(ear_round=0.98),
        "chest_deep": dict(chest_y=base["chest_y"] - 0.10, rib_w=base["rib_w"] + 0.03),
        "waist_tuck": dict(belly_y=base["belly_y"] + 0.11, waist_w=base["waist_w"] - 0.035),
        "muscle": dict(shoulder_w=base["shoulder_w"] + 0.045, rib_w=base["rib_w"] + 0.03, fore_girth=1.28, hind_girth=1.28),
        "fat": dict(rib_w=base["rib_w"] + 0.06, waist_w=base["waist_w"] + 0.065, belly_y=base["belly_y"] - 0.09, neck_r_base=base["neck_r_base"] + 0.03),
        "neck_thick": dict(neck_r_base=base["neck_r_base"] + 0.045, neck_r_top=base["neck_r_top"] + 0.032),
        "tail_thick": dict(tail_r0=base["tail_r0"] + 0.028, tail_r1=base["tail_r1"] + 0.018),
    }
    return "carnivore", "wolf", base, species, dial_overrides


def ungulate_params():
    base = dict(
        family="ungulate",
        shoulder_m=0.96,
        base_colour="#9c7e5d",
        sub_colour="#d7cec0",
        torso_len=0.78,
        hip_y=0.99,
        withers_y=1.00,
        chest_y=0.58,
        belly_y=0.67,
        rib_w=0.145,
        waist_w=0.118,
        hip_w=0.138,
        shoulder_w=0.138,
        rump_drop=0.06,
        # Long elegant neck
        neck_len=0.40,
        neck_angle=0.88,
        neck_r_base=0.112,
        neck_r_top=0.072,
        # Wedge head, lateral eyes
        skull_len=0.175,
        skull_w=0.090,
        skull_h=0.098,
        cheek_bulge=0.08,
        stop_drop=0.038,
        muzzle_len=0.150,
        muzzle_w=0.048,
        muzzle_h=0.050,
        muzzle_taper=0.62,
        jaw_depth=0.038,
        jaw_wide=0.044,
        eye_size=0.022,
        eye_apart=0.070,        # wider/more lateral for ungulates
        eye_forward=0.038,
        eye_height=0.024,
        # Large alert ears
        ear_len=0.185,
        ear_w=0.078,
        ear_thick=0.015,
        ear_spread=0.060,
        ear_tilt=0.45,
        ear_round=0.30,
        ear_droop=0.0,
        # Short tail
        tail_len=0.14,
        tail_r0=0.036,
        tail_r1=0.020,
        tail_droop=-0.42,
        tail_curl=0.0,
        # Slender tall legs
        fore_x=0.105,
        scap_len=0.22,
        scap_angle=-0.38,
        uarm_len=0.22,
        uarm_angle=0.48,
        farm_len=0.29,
        farm_angle=0.03,
        mc_len=0.25,            # long cannon bone
        mc_angle=-0.05,
        paw_len=0.078,
        paw_w=0.040,
        paw_h=0.050,
        fore_girth=0.92,
        hind_x=0.108,
        thigh_len=0.27,
        thigh_angle=-0.42,
        shin_len=0.31,
        shin_angle=0.58,
        mt_len=0.30,            # tall hind cannon
        mt_angle=-0.04,
        hind_girth=0.98,
        cloven=True,
        is_feline=False,
    )

    def make(overrides, shoulder_m, base_colour, sub_colour):
        p = dict(base)
        p.update(overrides)
        p["shoulder_m"] = shoulder_m
        p["base_colour"] = base_colour
        p["sub_colour"] = sub_colour
        return p

    species = {
        "deer": base,
        "goat": make(dict(
            torso_len=0.82, hip_y=0.96, withers_y=0.98, chest_y=0.52, belly_y=0.61,
            rib_w=0.175, waist_w=0.145, hip_w=0.16, shoulder_w=0.165,
            neck_len=0.30, neck_angle=0.72, neck_r_base=0.125, neck_r_top=0.090,
            skull_len=0.19, skull_w=0.098, skull_h=0.096, stop_drop=0.032,
            muzzle_len=0.155, muzzle_w=0.055, muzzle_h=0.056, muzzle_taper=0.66,
            eye_size=0.022, eye_apart=0.072,
            ear_len=0.14, ear_w=0.050, ear_tilt=0.68, ear_droop=0.18,
            tail_len=0.15, tail_r0=0.032, tail_r1=0.016, tail_droop=0.55,
            mc_len=0.19, mt_len=0.23,
            fore_girth=0.95, hind_girth=0.98,
            paw_len=0.074, paw_w=0.042, paw_h=0.052,
        ), 0.65, "#c2b9ac", "#ded8cd"),
        "sheep": make(dict(
            torso_len=0.92, hip_y=0.96, withers_y=0.98, chest_y=0.44, belly_y=0.50,
            rib_w=0.24, waist_w=0.22, hip_w=0.22, shoulder_w=0.22,
            neck_len=0.24, neck_angle=0.50, neck_r_base=0.16, neck_r_top=0.12,
            skull_len=0.19, skull_w=0.105, skull_h=0.10, stop_drop=0.022,
            muzzle_len=0.16, muzzle_w=0.062, muzzle_h=0.062, muzzle_taper=0.72,
            eye_size=0.022, eye_apart=0.076,
            ear_len=0.14, ear_w=0.052, ear_tilt=0.78, ear_droop=0.42, ear_round=0.65,
            tail_len=0.24, tail_r0=0.050, tail_r1=0.032, tail_droop=-0.65,
            mc_len=0.17, mt_len=0.21,
            fore_girth=1.08, hind_girth=1.10,
            paw_len=0.074, paw_w=0.042, paw_h=0.052,
        ), 0.68, "#d4cfc2", "#a89f91"),
    }

    dial_overrides = {
        "muzzle_len": dict(muzzle_len=base["muzzle_len"] + 0.08),
        "muzzle_wide": dict(muzzle_w=base["muzzle_w"] + 0.028, muzzle_h=base["muzzle_h"] + 0.020),
        "skull_wide": dict(skull_w=base["skull_w"] + 0.038, skull_h=base["skull_h"] + 0.022),
        "eye_size": dict(eye_size=base["eye_size"] + 0.014),
        "eye_apart": dict(eye_apart=base["eye_apart"] + 0.016),
        "ear_round": dict(ear_round=0.98),
        "jaw_wide": dict(jaw_wide=base["jaw_wide"] + 0.03, jaw_depth=base["jaw_depth"]+0.012),
        "stop_angle": dict(stop_drop=base["stop_drop"]+0.025),
        "ear_len": dict(ear_len=base["ear_len"] + 0.09),
        "ear_wide": dict(ear_w=base["ear_w"] + 0.028),
        "chest_deep": dict(chest_y=base["chest_y"] - 0.10, rib_w=base["rib_w"] + 0.035),
        "waist_tuck": dict(belly_y=base["belly_y"] + 0.10, waist_w=base["waist_w"] - 0.025),
        "muscle": dict(shoulder_w=base["shoulder_w"] + 0.04, rib_w=base["rib_w"] + 0.03, fore_girth=1.08, hind_girth=1.12),
        "fat": dict(rib_w=base["rib_w"] + 0.065, waist_w=base["waist_w"] + 0.065, belly_y=base["belly_y"] - 0.10),
        "neck_thick": dict(neck_r_base=base["neck_r_base"] + 0.045, neck_r_top=base["neck_r_top"] + 0.028),
        "tail_thick": dict(tail_r0=base["tail_r0"] + 0.022, tail_r1=base["tail_r1"] + 0.015),
    }
    return "ungulate", "deer", base, species, dial_overrides


# ---------------------------------------------------------------------------
# Skeleton solver: computes exact 45-bone rest pose (head, tail, up) from params
# ---------------------------------------------------------------------------
def compute_skeleton(p):
    head = np.zeros((len(BONE_NAMES), 3), dtype=np.float64)
    tail = np.zeros((len(BONE_NAMES), 3), dtype=np.float64)
    up = np.zeros((len(BONE_NAMES), 3), dtype=np.float64)

    def set_b(name, h, t, u=(0, 1, 0)):
        i = BONE_INDEX[name]
        head[i] = h
        tail[i] = t
        up[i] = u

    L = p["torso_len"]
    # Z=0 is hip center, Z=L is shoulder/chest center
    hip_y = p["hip_y"]
    withers_y = p["withers_y"]
    chest_y = p["chest_y"]
    belly_y = p["belly_y"]

    # Spine midline height (roughly 65% up from belly/chest to back)
    sp_pelvis = v3(0, hip_y - 0.14, -0.02)
    sp_s1 = v3(0, hip_y - 0.12, L * 0.24)
    sp_s2 = v3(0, (hip_y + withers_y) * 0.5 - 0.14, L * 0.50)
    sp_s3 = v3(0, withers_y - 0.18, L * 0.74)
    sp_chest = v3(0, withers_y - 0.22, L * 0.94)
    neck_base = v3(0, withers_y - 0.18, L * 1.04)

    na = p["neck_angle"]
    neck_dir = v3(0, math.sin(na), math.cos(na))
    neck_length = max(p["neck_len"], 0.31 if not p.get("is_feline") else 0.26)
    neck_mid = neck_base + neck_dir * (neck_length * 0.52)
    neck_top = neck_base + neck_dir * neck_length

    head_ctr = neck_top + v3(0, 0.015, p["skull_len"] * 0.35)
    nose_tip = head_ctr + v3(0, -p["stop_drop"] - 0.012, p["skull_len"] * 0.65 + p["muzzle_len"])
    jaw_root = head_ctr + v3(0, -p["skull_h"] * 0.42, p["skull_len"] * 0.10)
    jaw_tip = nose_tip + v3(0, -p["jaw_depth"], -0.02)

    set_b("root", v3(0, 0, L * 0.5), v3(0, 0.2, L * 0.5), (0, 0, 1))
    set_b("pelvis", sp_pelvis, sp_s1, (0, 1, 0))
    set_b("spine1", sp_s1, sp_s2, (0, 1, 0))
    set_b("spine2", sp_s2, sp_s3, (0, 1, 0))
    set_b("spine3", sp_s3, sp_chest, (0, 1, 0))
    set_b("chest", sp_chest, neck_base, (0, 1, 0))
    set_b("neck1", neck_base, neck_mid, (0, 1, 0))
    set_b("neck2", neck_mid, neck_top, (0, 1, 0))
    set_b("head", neck_top, nose_tip, (0, 1, 0))
    set_b("jaw", jaw_root, jaw_tip, (0, 1, 0))

    # The eyelids will be fitted to the subdivided cheeks below.
    eye_y = head_ctr[1] + p["eye_height"]
    eye_z = head_ctr[2] + p["skull_len"] * 0.48
    if p["cloven"]:
        # Lateral orbits travel around the cheek. Moving the ray origin
        # only outwards hits the same surface once skull width is clamped.
        eye_x_surface = p["skull_w"] * 0.72
        eye_z -= 0.82 * (p["eye_apart"] - 0.070)
    else:
        eye_x_surface = min(p["skull_w"] * 0.72, p["eye_apart"])
    for side, sgn in (("l", 1.0), ("r", -1.0)):
        ep = v3(sgn * eye_x_surface, eye_y, eye_z)
        set_b(f"eye_{side}", ep, ep + v3(0, 0, 0.04), (0, 1, 0))

    # Ears (3 segments matching ear mesh extrusion)
    ear_base_y = head_ctr[1] + p["skull_h"] * 0.67
    ear_base_z = head_ctr[2] - p["skull_len"] * 0.055
    droop = p["ear_droop"]
    for side, sgn in (("l", 1.0), ("r", -1.0)):
        eb = v3(sgn * p["ear_spread"], ear_base_y, ear_base_z)
        el = p["ear_len"]
        tilt = p["ear_tilt"]
        pts = [eb]
        for seg in range(3):
            t_seg = (seg + 1) / 3.0
            if p.get("pendant"):
                # Roll over the temple, then wrap the tip back against the cheek.
                d = v3(sgn*(0.92,0.24,-0.041)[seg],(0.04,-0.96,-1.0)[seg],(0.18,0.087,-0.16)[seg])
            elif droop < 0.01:
                ang = tilt + seg * 0.03
                d = v3(sgn * math.sin(ang), math.cos(ang), 0.14 - 0.04 * seg)
            elif droop < 0.65:
                ang = tilt + 0.55 * droop
                pitch = droop * (0.55 + 0.65 * t_seg)
                d = v3(sgn * math.sin(ang) * math.cos(pitch), math.cos(pitch), 0.12 - 0.10 * seg)
            else:
                if seg == 0:
                    d = v3(sgn * 0.42, 0.08, 0.08)
                elif seg == 1:
                    d = v3(sgn * 0.16, -0.96, 0.10)
                else:
                    d = v3(-sgn * 0.05, -0.99, 0.06)
            d /= np.linalg.norm(d)
            pts.append(pts[-1] + d * (el / 3.0))
        for seg in range(3):
            set_b(f"ear_{side}_{seg+1}", pts[seg], pts[seg + 1], (0, 0, 1))

    # Tail (5 segments): up=(1,0,0) prevents bone frame roll flip along sagittal curve!
    tail_root = v3(0, hip_y - 0.075, -0.15)
    tl_pts = [tail_root]
    tl_seg = p["tail_len"] / 5.0
    ang = p["tail_droop"]
    for seg in range(5):
        if p["tail_curl"] > 0.65:
            # Plush Shiba curled ring over the back
            cur_ang = ang + p["tail_curl"] * 1.035 * seg
        elif p.get("is_feline"):
            # Graceful feline J-curve sweeping gently upward
            cur_ang = ang + 0.08 * seg + 0.068 * seg * seg
        else:
            cur_ang = ang + p["tail_curl"] * 0.45 * (seg + 0.5) - (0.14 if ang < 0 else 0.0) * math.sin(seg * 0.7)
        d = v3(0, math.sin(cur_ang), -math.cos(cur_ang))
        tl_pts.append(tl_pts[-1] + d * tl_seg)
    for seg in range(5):
        set_b(f"tail{seg+1}", tl_pts[seg], tl_pts[seg + 1], (1, 0, 0))

    # Forelimbs (scapula -> upper_arm -> forearm -> metacarpus -> front_foot)
    for side, sgn in (("l", 1.0), ("r", -1.0)):
        sx = sgn * p["fore_x"]
        scap_top = v3(sx * 0.82, withers_y - 0.12, L * 0.936)
        def step(pt, length, angle_z_from_down):
            # angle > 0 slopes backward (-Z), angle < 0 slopes forward (+Z)
            return pt + v3(0, -math.cos(angle_z_from_down) * length, -math.sin(angle_z_from_down) * length)

        shoulder = step(scap_top, p["scap_len"], p["scap_angle"])
        shoulder[0] = sx
        elbow = step(shoulder, p["uarm_len"], p["uarm_angle"])
        elbow[0] = sx * 0.96
        carpus = step(elbow, p["farm_len"], p["farm_angle"] - 0.15)
        carpus[0] = sx * 0.95
        fetlock = step(carpus, p["mc_len"], p["mc_angle"])
        fetlock[0] = sx * 0.96
        foot_tip = fetlock + v3(0, -p["paw_h"] * 0.7, p["paw_len"])

        set_b(f"scapula_{side}", scap_top, shoulder, (0, 0, 1))
        set_b(f"upper_arm_{side}", shoulder, elbow, (0, 0, 1))
        set_b(f"forearm_{side}", elbow, carpus, (0, 0, 1))
        set_b(f"metacarpus_{side}", carpus, fetlock, (0, 0, 1))
        set_b(f"front_foot_{side}", fetlock, foot_tip, (0, 1, 0))
        set_b(f"front_toe_{side}", foot_tip, foot_tip + v3(0, 0, 0.02), (0, 1, 0))

    # Hindlimbs (thigh -> shin -> metatarsus -> hind_foot)
    for side, sgn in (("l", 1.0), ("r", -1.0)):
        hx = sgn * p["hind_x"]
        hip = v3(hx, hip_y - 0.14, 0.0)
        def step(pt, length, angle_z_from_down):
            return pt + v3(0, -math.cos(angle_z_from_down) * length, -math.sin(angle_z_from_down) * length)

        stifle = step(hip, p["thigh_len"], p["thigh_angle"])
        stifle[0] = hx * 1.02
        hock = step(stifle, p["shin_len"], p["shin_angle"] + 0.21)
        hock[0] = hx * 0.94
        fetlock = step(hock, p["mt_len"], p["mt_angle"])
        fetlock[0] = hx * 0.95
        foot_tip = fetlock + v3(0, -p["paw_h"] * 0.7, p["paw_len"])

        set_b(f"thigh_{side}", hip, stifle, (0, 0, 1))
        set_b(f"shin_{side}", stifle, hock, (0, 0, 1))
        set_b(f"metatarsus_{side}", hock, fetlock, (0, 0, 1))
        set_b(f"hind_foot_{side}", fetlock, foot_tip, (0, 1, 0))
        set_b(f"hind_toe_{side}", foot_tip, foot_tip + v3(0, 0, 0.02), (0, 1, 0))

    # Normalize both limbs to a common floor. Keep the entire distal chain
    # above the pad and put the non-deforming marker on its sole.
    floor = head[BONE_INDEX["front_foot_l"], 1] - p["paw_h"] * 1.54
    head[:, 1] -= floor
    tail[:, 1] -= floor
    for side in ("l", "r"):
        for chain, toe in ((("upper_arm", "forearm", "metacarpus", "front_foot"), "front_toe"),
                           (("thigh", "shin", "metatarsus", "hind_foot"), "hind_toe")):
            ids = [BONE_INDEX[f"{name}_{side}"] for name in chain]
            start = head[ids[0], 1]
            end = head[ids[-1], 1]
            scale_y = (start - p["paw_h"] * 1.54) / (start - end)
            for i in ids:
                head[i, 1] = start + (head[i, 1] - start) * scale_y
                tail[i, 1] = start + (tail[i, 1] - start) * scale_y
            tip = tail[ids[-1]].copy()
            tip[1] = 0
            set_b(f"{toe}_{side}", tip, tip + v3(0, 0, 0.02), (0, 1, 0))

    # Compute scale so shoulder/withers height ≈ 1.0 m
    withers_final = tail[BONE_INDEX["chest"], 1] + 0.16
    if withers_final > 1e-4:
        sc = 1.0 / withers_final
    else:
        sc = 1.0
    head *= sc
    tail *= sc
    # Re-pin root onto ground plane midway between hips & shoulders
    root_z = (head[BONE_INDEX["pelvis"], 2] + head[BONE_INDEX["chest"], 2]) * 0.5
    head[0] = v3(0, 0, root_z)
    tail[0] = v3(0, 0.25, root_z)

    return head, tail, up, sc


# ---------------------------------------------------------------------------
# Pure-quad watertight control cage builder
# ---------------------------------------------------------------------------
def build_cage_mesh(p, head_j, tail_j, sc, base_topo=None):
    """
    Constructs a pure-quad symmetric watertight control cage mesh with:
      - 19 spine rings × 12 verts (tail base -> rump -> waist -> ribcage -> chest -> neck -> skull -> stop -> muzzle -> nose)
      - 4-quad tail extrusion (8-vert loop, 5 segments, 4-quad cap)
      - 2 forelimbs & 2 hindlimbs extruded from 2×2 quad patches (8-vert loop, 10 segments, 4-quad cap)
      - 2 integrated ears extruded from 2×1 quad patches (6-vert loop, 3 segments, 2-quad cap)
      - A pair of fitted corneas
    Keep topology and atlas corner ordering identical across each family.
    """
    bm = bmesh.new()
    # Create anat custom-data layers FIRST so we write directly onto BMVerts (never dict-key BMVerts across layer creation!)
    anat_layers = [bm.verts.layers.float.new(f"anat_{k}") for k in range(5)]

    def add_v(pt, anat):
        bv = bm.verts.new((float(pt[0]), float(pt[1]), float(pt[2])))
        for k in range(5):
            bv[anat_layers[k]] = float(anat[k])
        return bv

    def get_anat(bv):
        return (
            bv[anat_layers[0]],
            bv[anat_layers[1]],
            bv[anat_layers[2]],
            bv[anat_layers[3]],
            bv[anat_layers[4]],
        )

    # Helper to read scaled bone joints
    def bh(name): return head_j[BONE_INDEX[name]]
    def bt(name): return tail_j[BONE_INDEX[name]]

    # 12-vertex cross-section ring helper
    # j=0 dorsal (+Y), j=1..5 left (+X), j=6 ventral (-Y), j=7..11 right (-X)
    ring_thetas = [0.0, math.pi*0.18, math.pi*0.36, math.pi*0.52, math.pi*0.69, math.pi*0.85,
                   math.pi, -math.pi*0.85, -math.pi*0.69, -math.pi*0.52, -math.pi*0.36, -math.pi*0.18]

    def make_ring(center, w_x, h_top, h_bot, pitch=0.0, s_val=0.0, part_id=0,
                  square_top=0.0, square_bot=0.0, flat_bottom=0.0, dent_eye=0.0, cheek_bulge=0.0):
        """Creates a 12-vertex ring oriented perpendicular-ish to `pitch` (rot around +X)."""
        cp, sp = math.cos(pitch), math.sin(pitch)
        verts = []
        for j, th in enumerate(ring_thetas):
            lx = math.sin(th)
            ly = math.cos(th)
            # Optional squaring for muzzle/chest keel/skull
            if ly > 0 and square_top > 0:
                ly = ly ** (1.0 - 0.35 * square_top)
                lx = math.copysign(abs(lx) ** (1.0 - 0.25 * square_top), lx)
            if ly < 0 and square_bot > 0:
                ly = -((-ly) ** (1.0 - 0.30 * square_bot))
            if ly < 0 and flat_bottom > 0:
                ly *= (1.0 - 0.25 * flat_bottom)
            x = lx * w_x
            y_local = ly * (h_top if ly >= 0 else h_bot)
            # Plush rounded cheeks & softly domed forehead for Shiba / Cat appeal
            if cheek_bulge > 0:
                if j in (3, 4, 8, 9):
                    x *= (1.0 + cheek_bulge * 0.55)
                    y_local -= cheek_bulge * 0.012 * sc
                elif j in (0, 1, 11):
                    y_local += cheek_bulge * 0.010 * sc
            # Subtle eye socket indentation near brow/cheek on ring 13
            if dent_eye > 0 and j in (2, 10):
                x *= (1.0 - dent_eye * 0.14)
                y_local -= dent_eye * 0.006 * sc
            # Apply pitch rotation (tilt forward/back in YZ plane)
            y = center[1] + y_local * cp
            z = center[2] - y_local * sp
            side = 0.0 if j in (0, 6) else (1.0 if j < 6 else -1.0)
            # Store continuous abs(th) in [0, pi] so Subsurf NEVER wraps across the ventral seam (j=6->7)!
            verts.append(add_v(v3(x, y, z), (s_val, abs(th), 0.0, float(part_id), side)))
        return verts

    pelvis = bh("pelvis")
    s1 = bh("spine1")
    s2 = bh("spine2")
    s3 = bh("spine3")
    chest = bh("chest")
    neck1 = bh("neck1")
    neck2 = bh("neck2")
    head_b = bh("head")
    head_t = bt("head")

    L_tor = chest[2] - pelvis[2]
    # Body heights & widths (scaled by sc)
    rw = p["rib_w"] * sc
    ww = p["waist_w"] * sc
    hw = p["hip_w"] * sc
    sw = p["shoulder_w"] * sc
    # Chest/belly bottom Y relative to spine height
    top_chest_y = chest[1] + 0.20 * sc
    bot_chest_y = chest[1] - max(0.18 * sc, (p["withers_y"] - 0.22 - p["chest_y"]) * sc)
    bot_belly_y = s1[1] - max(0.10 * sc, (p["hip_y"] - 0.12 - p["belly_y"]) * sc)
    top_hip_y = pelvis[1] + 0.155 * sc

    def span_ring(z_val, y_top, y_bot, w_x, pitch=0.0, s_val=0.0, part_id=0,
                  square_top=0.0, square_bot=0.0, dent_eye=0.0):
        yc = (y_top + y_bot) * 0.5
        hh = max(0.02 * sc, (y_top - y_bot) * 0.5)
        return make_ring(v3(0, yc, z_val), w_x, hh, hh, pitch=pitch, s_val=s_val,
                         part_id=part_id, square_top=square_top,
                         square_bot=square_bot, dent_eye=dent_eye)

    # Spine ring stations (16 rings = indices 0..15)
    rings = []
    # i=0: rump back (around tail base)
    rump_z = pelvis[2] - 0.16 * sc
    rump_top = top_hip_y - p["rump_drop"] * sc * 0.9
    rump_bot = pelvis[1] - 0.12 * sc
    rings.append(span_ring(rump_z, rump_top, rump_bot, hw * 0.72, s_val=0.00, part_id=0))

    # i=1: rear hip / buttock peak (hindleg rear edge)
    rings.append(span_ring(pelvis[2] - 0.095 * sc, top_hip_y + 0.01 * sc, pelvis[1] - 0.16 * sc, hw * 1.04,
                           s_val=0.08, part_id=0))

    # i=2: mid hip (hindleg center)
    rings.append(span_ring(pelvis[2] + 0.11 * sc, top_hip_y, pelvis[1] - 0.15 * sc, hw * 0.98,
                           s_val=0.16, part_id=0))

    # i=3: front hip / flank transition (hindleg front edge)
    rings.append(span_ring(s1[2] + 0.03 * L_tor, (top_hip_y + s1[1] + 0.17 * sc) * 0.5,
                           bot_belly_y + 0.01 * sc, ww * 1.08,
                           s_val=0.25, part_id=0))

    # i=4: waist (deepest tuck for greyhound/wolf/cat)
    rings.append(span_ring(s2[2] - 0.02 * L_tor, s2[1] + 0.127 * sc, bot_belly_y + 0.02 * sc, ww,
                           s_val=0.35, part_id=0))

    # i=5: mid ribcage
    rings.append(span_ring(s3[2] - 0.04 * L_tor, s3[1] + 0.147 * sc, (bot_belly_y + bot_chest_y) * 0.5 - 0.02 * sc, rw,
                           s_val=0.46, part_id=0))

    # i=6: back of shoulder / foreleg rear edge
    rings.append(span_ring(s3[2] + 0.045 * L_tor, top_chest_y - 0.005 * sc, bot_chest_y, rw * 0.98,
                           s_val=0.56, part_id=0))

    # i=7: shoulder peak / foreleg center
    rings.append(span_ring(chest[2] - 0.035 * sc, top_chest_y + 0.005 * sc, bot_chest_y + 0.01 * sc, sw * 1.02,
                           s_val=0.63, part_id=0))

    # From sternum to occiput vary the dorsal and ventral landmarks
    # separately. The nape rises before the underside leaves the chest.
    nr0, nr1 = p["neck_r_base"] * sc, p["neck_r_top"] * sc
    sw_h, sh_h, sl_h = [p[k] * sc for k in ("skull_w","skull_h","skull_len")]
    mw_h, mh_h = p["muzzle_w"] * sc, p["muzzle_h"] * sc
    head_c = head_b + v3(0, 0.015 * sc, sl_h * 0.35)
    yc, zc = head_c[1], head_c[2]
    z0 = chest[2]
    def contour(top, bottom, width, s, **kwargs):
        ty, tz = top
        by, bz = bottom
        pitch = math.atan2(bz-tz, ty-by)
        r = math.hypot(ty-by, bz-tz) * 0.5
        return make_ring(v3(0,(ty+by)/2,(tz+bz)/2), width,r,r,pitch=pitch,
                         s_val=s,part_id=int(s>0.7), **kwargs)

    wz = z0 + 0.042 * sc
    chin_z = zc + sl_h * 0.24
    bottom = yc - max(sh_h*0.9, p["stop_drop"]*sc + mh_h*0.9)
    rings.append(contour((top_chest_y + 0.024*sc, wz), (bot_chest_y + 0.045*sc,z0+0.15*sc), sw*0.97,0.70))
    rings.append(contour((top_chest_y + 0.052*sc, wz*0.68 + head_b[2]*0.32),
                         (bot_chest_y*0.68 + bottom*0.32,z0+0.219*sc),nr0*1.03,0.746))
    rings.append(contour((top_chest_y*0.44 + (yc+sh_h*0.81)*0.56, wz*0.39 + head_b[2]*0.61),
                         (bot_chest_y*0.27 + bottom*0.73,chin_z-0.084*sc), (nr0+nr1)*0.5,0.798))
    rings.append(contour((yc+sh_h*0.78,zc-sl_h*0.46),
                         (bottom-0.016*sc,chin_z-0.043*sc),nr1,0.844))
    # Sculpt front skull, brows, cheekbone, stop, paired whisker pads and jaw.
    cb=p["cheek_bulge"]
    rings.append(contour((yc+sh_h*1.045,zc-sl_h*0.17),(bottom,chin_z-0.020*sc),
                         sw_h*1.025,0.875,cheek_bulge=cb))
    rings.append(contour((yc+sh_h,zc+sl_h*0.33),(bottom-0.012*sc,chin_z+0.025*sc),
                         sw_h,0.901,cheek_bulge=cb))
    brow=contour((yc+sh_h*0.72,zc+sl_h*0.584),(bottom+0.002*sc,zc+sl_h*0.568),
                 sw_h*0.865,0.923,dent_eye=0.65,cheek_bulge=cb)
    for j in (2,10):
        brow[j].co.y -= sh_h*0.081
        brow[j].co.z -= sl_h*0.036
    rings.append(brow)
    nz, ny = head_t[2], head_t[1]
    step = zc+sl_h*0.65
    mid = (step+nz)*0.5
    jaw = p["jaw_depth"]*sc
    breadth = p.get("broad_muzzle",0.0)
    pad_w = (mw_h*0.78 + p["jaw_wide"]*sc*0.22)
    rings.append(contour((ny+mh_h*0.8,step),(ny-jaw*1.46,step+0.006*sc),
                         (sw_h*0.44+pad_w*0.62),0.944,square_bot=0.45))
    rings.append(contour((ny+mh_h*(0.46+0.11*breadth),mid),(ny-jaw*1.37,mid),
                         pad_w*1.09,0.962,square_bot=0.32+0.4*breadth,square_top=breadth))
    pad=contour((ny+mh_h*(0.39+0.10*breadth),nz-0.021*sc),(ny-jaw*(1.08+0.16*breadth),nz-(0.048-0.014*breadth)*sc),
                pad_w*(0.51+p["muzzle_taper"]*0.5),0.981,square_bot=breadth,square_top=breadth)
    for j in (3,4,8,9):
        pad[j].co.z += sc*0.012
    rings.append(pad)
    rings.append(contour((ny+mh_h*0.20,nz-0.006*sc),(ny-jaw*0.69,nz-0.014*sc),
                         pad_w*(0.56+0.18*breadth),0.995,square_bot=breadth))

    # Track face creation with region tags for clean non-overlapping UV assignment
    f_region = {}  # bmface -> region name
    def add_f(verts, region):
        f = bm.faces.new(verts)
        f_region[f] = region
        return f

    # Connect spine rings (outward winding verified: ring i -> ring i+1 along +Z, j increases CCW looking from +Z)
    spine_faces = {}  # (i, j) -> bmface
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        reg_prefix = "head" if i >= 8 else "body"
        for j in range(12):
            jn = (j + 1) % 12
            side = "l" if j < 6 else "r"
            # Facing outward: (r0[j], r1[j], r1[jn], r0[jn])
            spine_faces[(i, j)] = add_f([r0[j], r1[j], r1[jn], r0[jn]], f"{reg_prefix}_{side}")

    # Helper: close a 12-vert ring with pure 4x2 = 8 quads using 3 interior verts
    def cap_12_grid(ring, forward_normal=True, s_val=1.0, part_id=1, region_l="head_l", region_r="head_r",
                    bulge=0.0):
        # Grid coords: u in {0..4}, v in {0..2}
        # Boundary mapping:
        # j=0:(2,2), 1:(3,2), 2:(4,2), 3:(4,1), 4:(4,0), 5:(3,0), 6:(2,0), 7:(1,0), 8:(0,0), 9:(0,1), 10:(0,2), 11:(1,2)
        g = {}
        mapping = {
            (2, 2): 0, (3, 2): 1, (4, 2): 2, (4, 1): 3, (4, 0): 4, (3, 0): 5,
            (2, 0): 6, (1, 0): 7, (0, 0): 8, (0, 1): 9, (0, 2): 10, (1, 2): 11,
        }
        for uv, j in mapping.items():
            g[uv] = ring[j]
        # 3 interior verts: (1,1), (2,1), (3,1)
        mid_top = ring[0].co
        mid_bot = ring[6].co
        left_mid = ring[3].co
        right_mid = ring[9].co
        c_mid = (mid_top + mid_bot) * 0.5 + Vector((0, 0, bulge))
        c_l = (c_mid * 0.45 + left_mid * 0.55) + Vector((0, 0, bulge * 0.7))
        c_r = (c_mid * 0.45 + right_mid * 0.55) + Vector((0, 0, bulge * 0.7))
        g[(2, 1)] = add_v(c_mid, (s_val, 0.0, 0.0, float(part_id), 0.0))
        g[(3, 1)] = add_v(c_l, (s_val, math.pi*0.5, 0.0, float(part_id), 1.0))
        g[(1, 1)] = add_v(c_r, (s_val, math.pi*0.5, 0.0, float(part_id), -1.0))
        cap_faces = {}
        for u in range(4):
            for v in range(2):
                vs = [g[(u, v)], g[(u + 1, v)], g[(u + 1, v + 1)], g[(u, v + 1)]]
                reg = region_l if u >= 2 else region_r
                cap_faces[(u, v)] = add_f(vs if forward_normal else list(reversed(vs)), reg)
        return g, cap_faces

    # Cap nose tip (i=16, outward +Z)
    cap_12_grid(rings[-1], forward_normal=True, s_val=1.0, part_id=1,
                region_l="head_l", region_r="head_r", bulge=0.014 * sc)

    # Cap rear rump (i=0, outward -Z) & extrude 8-vert tail from the 4 center quads!
    rear_g, rear_cf = cap_12_grid(rings[0], forward_normal=False, s_val=0.0, part_id=0,
                                  region_l="body_l", region_r="body_r", bulge=-0.032 * sc)
    # Center 4 quads: (1,0),(2,0),(2,1),(1,1) -> perimeter 8 verts:
    tail_loop = [
        rear_g[(2, 2)], rear_g[(3, 2)], rear_g[(3, 1)], rear_g[(3, 0)],
        rear_g[(2, 0)], rear_g[(1, 0)], rear_g[(1, 1)], rear_g[(1, 2)],
    ]
    for k in [(1, 0), (2, 0), (2, 1), (1, 1)]:
        bm.faces.remove(rear_cf[k])
        del f_region[rear_cf[k]]
    bm.verts.remove(rear_g[(2, 1)])

    # Build 5-segment tail along tail1..tail5 bone centers
    t_pts = [bh("tail1"), bt("tail1"), bt("tail2"), bt("tail3"), bt("tail4"), bt("tail5")]
    t_r0 = p["tail_r0"] * sc
    t_r1 = p["tail_r1"] * sc
    # Transport a fixed transverse axis along the sagittal curve. The dorsal
    # direction follows its tangent continuously, including vertical sections.
    tail_rings = [tail_loop]
    for seg in range(5):
        frac = (seg + 1) / 5.0
        r_now = (t_r0*(1-frac)+t_r1*frac) * (1.0+0.42*math.sin(frac*math.pi))
        c = t_pts[seg+1]
        tangent = t_pts[min(5,seg+2)] - t_pts[seg]
        tangent /= max(np.linalg.norm(tangent),1e-8)
        up = v3(0,-tangent[2],tangent[1])
        ring = []
        for k in range(8):
            ang = math.pi*k/4
            off = v3(1,0,0)*math.sin(ang) + up*math.cos(ang)
            ring.append(add_v(c+off*r_now,(0,math.acos(math.cos(ang)),frac,3,np.sign(off[0]))))
        tail_rings.append(ring)

    # Unwrap each appendage once around the circumference. The seam is on
    # the inside of the leg, at the back of the ear or below the tail.
    # Keep the anatomical angle independent of the UV coordinates.
    ring_uv = {}
    def unwrap(region, rings, seam):
        n = len(rings[0])
        for i, loop in enumerate(rings):
            for k, vert in enumerate(loop):
                ring_uv[(region, vert)] = ((k-seam) % n/n, i/(len(rings)-1))

    unwrap("tail", tail_rings, 4)
    # Connect tail rings
    for seg in range(5):
        a, b = tail_rings[seg], tail_rings[seg + 1]
        for k in range(8):
            kn = (k + 1) % 8
            add_f([a[k], a[kn], b[kn], b[k]], "tail")
    # Cap tail tip (8-vert loop -> 2x2 = 4 pure quads)
    def cap_8_quads(loop_v, tip_pt, region, flip=False, anat=(0.0, 0.0, 1.0, 3.0, 0.0)):
        c_v = add_v(tip_pt, anat)
        # 8 perimeter verts: 0(top),1(TL),2(L),3(BL),4(bot),5(BR),6(R),7(TR)
        pairs = [(0, 1, 2), (2, 3, 4), (4, 5, 6), (6, 7, 0)]
        for a, b, c in pairs:
            vs = [loop_v[a], loop_v[b], loop_v[c], c_v]
            add_f(list(reversed(vs)) if flip else vs, region)

    tip_d = (t_pts[5] - t_pts[4])
    tip_d /= max(np.linalg.norm(tip_d), 1e-8)
    cap_8_quads(tail_rings[-1], t_pts[5] + tip_d * (t_r1 * 0.8), "tail", flip=False,
                anat=(0.0, 0.0, 1.0, 3.0, 0.0))

    # -----------------------------------------------------------------------
    # Extrude 4 limbs from 2x2 quad patches (8-vert boundary loops)
    # -----------------------------------------------------------------------
    def extract_2x2_loop(i0, j0):
        """Removes 2x2 faces (i0..i0+1, j0..j0+1) and returns the ordered 8-vert boundary loop."""
        # Perimeter going CCW when looking from outside the body:
        # i0,j0 -> i0+1,j0 -> i0+2,j0 -> i0+2,j0+1 -> i0+2,j0+2 -> i0+1,j0+2 -> i0,j0+2 -> i0,j0+1
        j1 = (j0 + 1) % 12
        j2 = (j0 + 2) % 12
        loop = [
            rings[i0][j0], rings[i0 + 1][j0], rings[i0 + 2][j0],
            rings[i0 + 2][j1], rings[i0 + 2][j2],
            rings[i0 + 1][j2], rings[i0][j2], rings[i0][j1],
        ]
        for di in (0, 1):
            for dj in (0, 1):
                f = spine_faces[(i0 + di, (j0 + dj) % 12)]
                bm.faces.remove(f)
                del f_region[f]
        center_v = rings[i0 + 1][j1]
        if not center_v.link_faces:
            bm.verts.remove(center_v)
        return loop

    def build_limb(loop_root, joint_pts, radii_xy, part_id, region, side_sgn):
        limb_rings = [loop_root]
        # Opening order is fixed for all species and morphs.
        limb_rings[0]=[loop_root[(k-1)%8] for k in range(8)]
        # Contours around the larger proximal muscles narrow at the joint.
        # Additional rings on both sides of the wrist/hock retain the bend.
        upper, knee, wrist, ankle = joint_pts
        a, b, c, d = radii_xy
        heel = ankle.copy()
        heel[1] = p["paw_h"]*sc
        heel[2] += 0.32*pl
        pad = heel.copy()
        pad[1] = 0.0
        pad[2] += 0.065*pl
        sole = pad.copy()
        sole[2] += 0.008*pl
        contours = [
            (upper,a,0.13),
            (upper*0.44+knee*0.56,(a[0]*0.88,a[1]*0.90),0.22),
            (knee,b,0.32),
            (knee*0.48+wrist*0.52,((b[0]+c[0])*0.46,(b[1]+c[1])*0.44),0.46),
            (wrist,c,0.61),
            (wrist*0.4+ankle*0.6,(d[0]*0.92,d[1]*0.94),0.70),
            (ankle,d,0.77),
            (heel,(pw*1.06,pl*0.82),0.87),
            (pad,(pw*1.14,pl*0.89),0.96),
            (sole,(pw*0.92,pl*0.76),1.0)]
        for center,(rx,rz),frac in contours:
            ring = []
            for k in range(8):
                ang = math.pi*k/4
                lx,lz = math.sin(ang)*rx,-math.cos(ang)*rz
                if frac>=0.87 and k in (3,4,5):
                    if p["cloven"]:
                        lz -= (0.48 if k==4 else 0.04)*rz
                    else:
                        lz += (0.12 if k==4 else 0.29)*rz
                # Arch the paw above a broad, rounded sole.
                lift = (0.39 if frac==0.87 else 0.0) * p["paw_h"]*sc
                pt = center+v3(lx,lift,lz)
                if frac<0.31:
                    outer = math.sin(ang)*side_sgn
                    root = limb_rings[0][k].co
                    t=0.54 if frac<0.2 else 0.20
                    # Space the armpit rings by their actual distance from the
                    # trunk to the elbow. A horizontal ring collides with
                    # the inside of the rib cage on deeper chests.
                    pt[1] += outer*0.064*sc
                    pt = pt*(1-t)+np.array(root)*t
                    along = 0.295 if frac<0.2 else 0.642
                    y = root.y + (knee[1]-root.y)*along
                    pt[1] = y + (pt[1]-y)*0.24*max(0,outer)
                    # A shoulder lies well ahead of the elbow. Let the
                    # contour follow the socket instead of turning back
                    # into the chest, especially at the front axilla.
                    end = knee[2] - math.cos(ang)*b[1]
                    toward = root.z + along*(end-root.z)
                    bulge = math.sin(math.pi*along)
                    pt[2] = toward + bulge*(0.014*sc - math.cos(ang)*b[1]*0.17)
                    if outer<0:
                        pt[1] -= 0.068*sc*(-outer)*along
                elif frac==0.32:
                    pt[1] += min(0,math.sin(ang)*side_sgn)*0.068*sc
                ring.append(add_v(pt,(0.5,math.acos(math.cos(ang)),frac,part_id,side_sgn)))
            limb_rings.append(ring)

        unwrap(region, limb_rings, 6 if side_sgn > 0 else 2)
        # Connect rings
        for seg in range(len(limb_rings)-1):
            a, b = limb_rings[seg], limb_rings[seg + 1]
            for k in range(8):
                kn = (k + 1) % 8
                # Outward winding check by dot product with radial vector
                f_verts = [a[k], a[kn], b[kn], b[k]]
                add_f(f_verts, region)

        # Close foot bottom (y = 0) with 4 pure quads
        c_foot = sum((v.co for v in limb_rings[-1]), Vector((0, 0, 0))) / 8.0
        c_foot.y = 0.0
        cap_8_quads(limb_rings[-1], v3(c_foot.x, c_foot.y, c_foot.z), region, flip=True,
                    anat=(0.5, 0.0, 1.0, float(part_id), side_sgn))

    fg = p["fore_girth"] * sc
    hg = p["hind_girth"] * sc
    pw = p["paw_w"] * sc
    pl = p["paw_len"] * sc
    cloven = p["cloven"]

    # Forelimbs L (i=6..8, j=3..5) and R (i=6..8, j=7..9)
    for side, sgn, j0, pid, reg in (
        ("l", 1.0, 3, 4, "fore_l"),
        ("r", -1.0, 7, 5, "fore_r"),
    ):
        lp = extract_2x2_loop(6, j0)
        pts = [bh(f"{bone}_{side}") for bone in ("upper_arm","forearm","metacarpus","front_foot")]
        radii = [(0.072,0.118),(0.050,0.071),(0.032,0.036),(0.026,0.031)] if cloven else [
            (0.093,0.143),(0.067,0.082),(0.048,0.051),(0.044,0.046)]
        build_limb(lp,pts,[(x*fg,z*fg) for x,z in radii],pid,reg,sgn)

    # Hindlimbs L (i=1..3, j=3..5) and R (i=1..3, j=7..9)
    for side, sgn, j0, pid, reg in (
        ("l", 1.0, 3, 6, "hind_l"),
        ("r", -1.0, 7, 7, "hind_r"),
    ):
        lp = extract_2x2_loop(1, j0)
        thigh = bh(f"thigh_{side}")
        knee = bh(f"shin_{side}")
        pts = [thigh*0.35+knee*0.65-v3(0,0,0.067*sc),knee-v3(0,0,0.065*sc),
               bh(f"metatarsus_{side}"),bh(f"hind_foot_{side}")]
        radii = [(0.085,0.159),(0.062,0.098),(0.031,0.042),(0.026,0.031)] if cloven else [
            (0.10,0.17),(0.076,0.12),(0.043,0.058),(0.038,0.043)]
        build_limb(lp,pts,[(x*hg,z*hg) for x,z in radii],pid,reg,sgn)

    # -----------------------------------------------------------------------
    # Extrude integrated ears (2x1 quad patch = 6-vert flattened blade, 3 segments)
    # -----------------------------------------------------------------------
    ear_order = {}
    ear_w = p["ear_w"] * sc
    ear_th = p["ear_thick"] * sc
    ear_round = p["ear_round"]
    for side, sgn, j0, reg in (
        ("l", 1.0, 1, "ear_l"),
        ("r", -1.0, 10, "ear_r"),
    ):
        j1 = (j0 + 1) % 12
        # Remove 2x1 faces across rings i=11..13
        f0 = spine_faces[(11, j0)]
        f1 = spine_faces[(12, j0)]
        # Perimeter 6 verts
        ear_loop = [
            rings[11][j0], rings[12][j0], rings[13][j0],
            rings[13][j1], rings[12][j1], rings[11][j1],
        ]
        for f in (f0, f1):
            bm.faces.remove(f)
            del f_region[f]
        wire = bm.edges.get((rings[12][j0], rings[12][j1]))
        if wire is not None and not wire.link_faces:
            bm.edges.remove(wire)

        e_pts = [bh(f"ear_{side}_1"), bt(f"ear_{side}_1"), bt(f"ear_{side}_2"), bt(f"ear_{side}_3")]
        e_rings = [ear_loop]
        for seg in range(3):
            frac = (seg + 1) / 3.0
            # Width profile: full mid-ear for pointed (shiba/cat/wolf) vs rounded (lion/tiger/poodle)
            w_scale = (1.0 - 0.55 * (frac ** 1.35)) if ear_round < 0.5 else math.sqrt(max(0.20, 1.0 - 0.70 * frac * frac))
            w_now = ear_w * (0.09 if seg == 2 and ear_round < 0.5 else w_scale*(2.09-0.74*frac))
            th_now = ear_th * (1.0 - 0.35 * frac)
            c = e_pts[seg + 1]
            d = e_pts[seg + 1] - e_pts[seg]
            d /= max(np.linalg.norm(d), 1e-8)
            fwd = v3(0, 0, 1)
            # Ear flat axis (width across side/forward diagonal)
            w_axis = np.cross(d, fwd)
            if np.linalg.norm(w_axis) < 1e-4:
                w_axis = v3(1, 0, 0)
            w_axis /= np.linalg.norm(w_axis)
            # Slightly angle ear opening forward
            w_dir = (w_axis * 0.85 + v3(0, 0, -0.37 * sgn))
            w_dir /= max(np.linalg.norm(w_dir), 1e-8)
            t_dir = np.cross(w_dir, d)
            t_dir /= max(np.linalg.norm(t_dir), 1e-8)
            # 6 verts around flattened oval (front concave concha, back convex)
            offsets = [
                (-w_now * 0.54, -th_now * 0.70),
                (0.0, -th_now * 1.15),
                (w_now * 0.54, -th_now * 0.70),
                (w_now * 0.54, th_now * 1.08),
                (0.0, -th_now * 0.43),  # recessed concha between the raised rims
                (-w_now * 0.54, th_now * 1.08),
            ]
            if p.get("pendant"):
                # The blade lies along the cheek. Turn the broad axis from
                # the crown towards the nose without twisting the root loop.
                w_dir = v3(0.44,0,-sgn)
                t_dir = np.cross(w_dir,d)
                t_dir /= np.linalg.norm(t_dir)
                w_dir = np.cross(d,t_dir)
                width = ear_w * (0.95,0.96,0.37)[seg]
                offsets = [(width*math.cos(math.pi*(k-4.5)/3),
                            th_now*math.sin(math.pi*(k-4.5)/3)) for k in range(6)]
            r_v = []
            for k, (ow, ot) in enumerate(offsets):
                pt = c + w_dir * ow + t_dir * ot
                r_v.append(add_v(pt, (0.90, [0,0,0,0.3,1.0,0.3][k], frac, 2.0, sgn)))
            e_rings.append(r_v)

        # Freeze the correspondence once, before evaluating any morphs.
        if base_topo is None:
            def cost(pair):
                shift, reverse = pair
                loop = list(reversed(ear_loop)) if reverse else ear_loop
                return sum((loop[k].co - e_rings[1][(k+shift)%6].co).length_squared for k in range(6))
            options = ((sh, rev) for rev in (False, True) for sh in range(6))
            ear_order[side] = min(options, key=cost)
        else:
            ear_order[side] = base_topo["ear_order"][side]
        best_sh, best_rev = ear_order[side]
        base_r = list(reversed(e_rings[0])) if best_rev else e_rings[0]
        e_rings[0] = [base_r[(k - best_sh) % 6] for k in range(6)]

        unwrap(reg, e_rings, 1)
        for seg in range(3):
            a, b = e_rings[seg], e_rings[seg + 1]
            for k in range(6):
                kn = (k + 1) % 6
                add_f([a[k], a[kn], b[kn], b[k]], reg)
        # Close ear tip with 2 pure quads (0,1,4,5) and (1,2,3,4)
        tip = e_rings[-1]
        add_f([tip[0], tip[1], tip[4], tip[5]], reg)
        add_f([tip[1], tip[2], tip[3], tip[4]], reg)

    # Recalc outward normals ONCE consistently for the cage
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Assign strictly non-overlapping UV atlas regions per loop!
    uv_boxes = {
        "body_l": (0.02, 0.52, 0.46, 0.36),
        "body_r": (0.52, 0.52, 0.46, 0.36),
        "head_l": (0.02, 0.28, 0.28, 0.20),
        "head_r": (0.32, 0.28, 0.28, 0.20),
        "ear_l":  (0.63, 0.28, 0.16, 0.18),
        "ear_r":  (0.81, 0.28, 0.16, 0.18),
        "fore_l": (0.02, 0.03, 0.14, 0.22),
        "fore_r": (0.18, 0.03, 0.14, 0.22),
        "hind_l": (0.34, 0.03, 0.14, 0.22),
        "hind_r": (0.50, 0.03, 0.14, 0.22),
        "tail":   (0.66, 0.03, 0.17, 0.22),
    }

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        reg = f_region.get(f, "body_l")
        u0, v0, uw, vh = uv_boxes[reg]
        wraps = any((reg, v) in ring_uv for v in f.verts)
        if wraps:
            coords = [ring_uv.get((reg, v), (0, 1)) for v in f.verts]
            cap = all(y == 1 for x, y in coords)
            cross = max(x for x, y in coords)-min(x for x, y in coords) > 0.5
        for loop in f.loops:
            s, th, lt, pid, side = get_anat(loop.vert)
            if reg.startswith("body_"):
                uu = float(np.clip(s / 0.72, 0.0, 1.0))
                vv = float(np.clip(abs(th) / math.pi, 0.0, 1.0))
            elif reg.startswith("head_"):
                uu = float(np.clip((s - 0.70) / 0.30, 0.0, 1.0))
                vv = float(np.clip(abs(th) / math.pi, 0.0, 1.0))
            elif wraps:
                if cap:
                    # Disc for a sole, ear tip or tail tip above its strip.
                    uu, vv = 0.5, 0.921
                    if (reg, loop.vert) in ring_uv:
                        angle = math.tau * ring_uv[(reg,loop.vert)][0]
                        uu += math.cos(angle)*0.119
                        vv += math.sin(angle)*0.076
                else:
                    uu, vv = ring_uv[(reg,loop.vert)]
                    if cross and uu == 0:
                        uu = 1.0
                    vv *= 0.81
            else:
                raise ValueError(f"Missing atlas coordinates for {reg}")
            loop[uv_layer].uv = (u0 + 0.005 + (uw - 0.01) * uu, v0 + 0.005 + (vh - 0.01) * vv)

    if base_topo is None:
        non_man = [e for e in bm.edges if not e.is_manifold]
        bnd = [e for e in bm.edges if e.is_boundary]
        loose = [v for v in bm.verts if not v.link_faces]
        print(f"  cage check: verts={len(bm.verts)}, faces={len(bm.faces)}, non_manifold={len(non_man)}, boundary={len(bnd)}, loose={len(loose)}", flush=True)

        if non_man or bnd or loose or any(len(f.verts) != 4 for f in bm.faces):
            raise ValueError("Expected a closed, all-quad animal cage")

    # Convert to Blender Mesh & apply Subdivision Surface Level 2
    mesh = bpy.data.meshes.new("cage")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("cage", mesh)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = 2
    mod.render_levels = 2
    mod.uv_smooth = "PRESERVE_BOUNDARIES"
    deps = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(deps)
    eval_mesh = eval_obj.to_mesh()

    # Extract evaluated verts, triangulated indices, non-overlapping UVs, and interpolated anat
    n_verts = len(eval_mesh.vertices)
    verts = np.empty(n_verts * 3, dtype=np.float32)
    eval_mesh.vertices.foreach_get("co", verts)
    verts = verts.reshape(n_verts, 3)

    # Ensure lowest skin point sits at y = 0 (preserve exact alignment with skeleton)
    min_y_mesh = float(verts[:, 1].min())
    verts[:, 1] -= min_y_mesh

    if base_topo is None:
        eval_mesh.calc_loop_triangles()
        # Per-corner UV splitting (keep UV seams clean!)
        uv_data = eval_mesh.uv_layers["UVMap"].data
        corner_map = {}
        out_pos = []
        out_uv = []
        out_src_v = []
        out_tris = []
        for tri in eval_mesh.loop_triangles:
            ids = []
            for li in tri.loops:
                vi = eval_mesh.loops[li].vertex_index
                u, v = uv_data[li].uv
                key = (vi, round(u * 2048), round(v * 2048))
                ci = corner_map.get(key)
                if ci is None:
                    ci = len(out_pos)
                    corner_map[key] = ci
                    out_pos.append(verts[vi])
                    out_uv.append((u, v))
                    out_src_v.append(vi)
                ids.append(ci)
            out_tris.append(ids)

        # Read interpolated anat attributes
        anat_raw = np.zeros((n_verts, 5), dtype=np.float32)
        for k in range(5):
            attr = eval_mesh.attributes.get(f"anat_{k}")
            if attr is not None:
                buf = np.empty(n_verts, dtype=np.float32)
                attr.data.foreach_get("value", buf)
                anat_raw[:, k] = buf
        # Clean discrete fields (part_id rounded, side snapped)
        src_v_arr = np.array(out_src_v, dtype=np.int32)
        out_anat = anat_raw[src_v_arr]
        # Part labels are categorical. Resolve them from the UV islands
        # instead of rounding e.g. (body 0 + hind leg 6)/2 to tail 3.
        out_anat[:,3] = np.round(out_anat[:,3])
        for i, (u,v) in enumerate(out_uv):
            if v>0.51:
                out_anat[i,3]=0
            elif v>0.26:
                out_anat[i,3]=1 if u<0.61 else 2
            elif u>0.65:
                out_anat[i,3]=3
            else:
                out_anat[i,3]=4+int(u/0.16)

        out_anat[:, 4] = np.where(np.abs(out_anat[:, 4]) < 0.25, 0.0, np.sign(out_anat[:, 4]))
        skin_pos = np.asarray(out_pos, dtype=np.float32)
        skin_uv = np.asarray(out_uv, dtype=np.float32)
        skin_tris = np.asarray(out_tris, dtype=np.uint32).ravel()
        topo = dict(ear_order=ear_order, src_v=src_v_arr, n_eval=n_verts, triangles=skin_tris.reshape(-1,3))
    else:
        assert n_verts == base_topo["n_eval"], f"eval vertex mismatch: {n_verts} != {base_topo['n_eval']}"
        skin_pos = verts[base_topo["src_v"]].astype(np.float32)
        skin_uv = None
        out_anat = None
        skin_tris = None
        topo = base_topo

    eval_obj.to_mesh_clear()
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)

    # A fitted convex cornea inside an almond aperture. Cast the rim onto
    # the cheek so the eyelids follow the breed, stop angle and eye spacing.
    surface = BVHTree.FromPolygons(skin_pos.tolist(),topo["triangles"].tolist(),all_triangles=True)
    eye_pos_list,eye_uv_list,eye_anat_list,eye_tris,eye_bone_list = [],[],[],[],[]
    for side, sgn in (("l",1),("r",-1)):
        bi=BONE_INDEX[f"eye_{side}"]
        center=Vector(bh(f"eye_{side}"))
        center.y-=min_y_mesh
        yaw=1.10 if p["cloven"] else (0.36 if p.get("is_feline") else 0.55)
        outer=Vector((sgn*math.cos(yaw),0,-math.sin(yaw)))
        front=Vector((sgn*math.sin(yaw),0,math.cos(yaw)))
        rx=min(p["eye_size"]*1.21,p["skull_w"]*0.31)*sc
        ry=rx*p.get("eye_aspect", 0.765 if p.get("is_feline") else 0.578)
        base=len(skin_pos)+len(eye_pos_list)
        n=24
        def eye_vertex(x,y,r):
            origin=center+outer*(x*rx)+Vector((0,ry*y+rx*(0.04 if p.get("pendant") else 0.17)*x,0))
            point=surface.ray_cast(origin+front*0.6,-front,1.2)[0]
            if point is None:
                point=origin
            point+=front*(rx*(0.34*(1-r*r)+0.083))
            eye_pos_list.append(tuple(point))
            eye_uv_list.append((0.919+0.065*x, (0.074 if sgn>0 else 0.192)+0.051*y))
            eye_anat_list.append((x,y,r,8,sgn))
            eye_bone_list.append(bi)
        eye_vertex(0,0,0)
        for j,r in enumerate((0.42,0.78,1.0)):
            for k in range(n):
                angle=2*math.pi*k/n
                x,y=math.cos(angle),math.sin(angle)
                eye_vertex(x*r,y*r*(1-(0.23 if p.get("is_feline") or p.get("pendant") else 0.44)*x*x),r)
                a=base+1+j*n+k
                b=base+1+j*n+(k+1)%n
                faces=[[base,a,b]] if j==0 else [[a-n,a,b],[a-n,b,b-n]]
                eye_tris.extend([f if sgn>0 else f[::-1] for f in faces])

    all_pos = np.vstack([skin_pos, np.asarray(eye_pos_list, dtype=np.float32)])
    if base_topo is None:
        all_uv = np.vstack([skin_uv, np.asarray(eye_uv_list, dtype=np.float32)])
        all_anat = np.vstack([out_anat, np.asarray(eye_anat_list, dtype=np.float32)])
        eye_tris_arr = np.asarray(eye_tris, dtype=np.uint32).ravel()
        eye_bones = np.asarray(eye_bone_list, dtype=np.int32)
    else:
        all_uv = None
        all_anat = None
        eye_tris_arr = None
        eye_bones = None

    return all_pos, all_uv, all_anat, skin_tris, eye_tris_arr, eye_bones, min_y_mesh, topo


# ---------------------------------------------------------------------------
# Smooth analytic bone skinning weights (up to 4 deform bones, sum = 255)
# ---------------------------------------------------------------------------
def compute_weights(pos, anat, head_j, tail_j, eye_bones, skin_tris):
    """
    Computes smooth, tear-free skin weights across all 41 deform bones:
      1. Seed weights by closest bone segment within each anatomical region (including parent bone).
      2. Run Laplacian weight smoothing over the welded mesh graph (shared 3D position across UV seams)
         so limb/tail/ear/neck roots bend organically with ZERO seam cliffs!
      3. Keep top 4 bones per vertex normalized to sum = 255.
    """
    n = len(pos)
    n_skin = n - len(eye_bones)
    of = np.zeros((n, 4), dtype=np.uint8)
    hold = np.zeros((n, 4), dtype=np.uint8)

    b_head = head_j[:DEFORM_COUNT]
    b_tail = tail_j[:DEFORM_COUNT]
    b_vec = b_tail - b_head
    b_len2 = np.maximum((b_vec * b_vec).sum(axis=1), 1e-8)

    def seg_dist(p, j):
        t = np.clip(np.dot(p - b_head[j], b_vec[j]) / b_len2[j], 0.0, 1.0)
        return float(np.linalg.norm(p - (b_head[j] + b_vec[j] * t)))

    # Labels come from the atlas islands. Blend across the duplicated
    # borders below. The ventral wall must not follow a folded thigh.
    W = np.zeros((n_skin, DEFORM_COUNT), dtype=np.float32)
    for v in range(n_skin):
        p = pos[v]
        s, th, lt, pid, sign = anat[v]
        if pid==1 and s>0.866:
            jaw_weight = smoothstep(0.944,0.978,s)*smoothstep(2.18,2.88,th)
            W[v,8] = 1.0-jaw_weight
            W[v,9] = jaw_weight
            continue
        if 4 <= pid <= 7:
            start = [24,29,33,37][int(pid)-4]
            for k, (a,b) in enumerate([(0.22,0.42),(0.53,0.68),(0.69,0.80)]):
                if lt <= b:
                    t = smoothstep(a,b,lt)
                    W[v,start+k:start+k+2] = [1-t,t]
                    break
            else:
                W[v,start+3] = 1
            if lt < 0.23:
                # Fade the top ring into its parent to avoid dragging the
                # underside of a short-legged dog through the floor.
                amount = smoothstep(0.04,0.23,lt)
                W[v,start] *= amount
                W[v,5 if pid <= 5 else 1] = 1-amount
            continue
        if pid == 3 or pid == 2:
            n = 5 if pid == 3 else 3
            first = 18 if pid == 3 else (12 if p[0] > 0 else 15)
            along = max(0,min(n-1,lt*n-0.5))
            k = int(along)
            W[v,first+k] = 1-(along-k)
            if k+1 < n:
                W[v,first+k+1] = along-k
            continue
        cands = range(1,7) if pid == 0 else range(5,9)
        sharp = 0.067
        ds = [(j, seg_dist(p, j)) for j in cands]
        dmin = min(d for _, d in ds)
        row_sum = 0.0
        for j, d in ds:
            w = math.exp(-((d - dmin) / sharp) ** 2)
            if w > 1e-4:
                W[v, j] = w
                row_sum += w
        if row_sum > 0:
            W[v] /= row_sum

    # Build welded adjacency graph across shared 3D vertex positions (bridges UV seams!)
    pos_key = {}
    grp_id = np.empty(n_skin, dtype=np.int32)
    grp_members = []
    for v in range(n_skin):
        k = (int(round(pos[v, 0] * 1e4)), int(round(pos[v, 1] * 1e4)), int(round(pos[v, 2] * 1e4)))
        g = pos_key.get(k)
        if g is None:
            g = len(grp_members)
            pos_key[k] = g
            grp_members.append([v])
        else:
            grp_members[g].append(v)
        grp_id[v] = g

    n_grp = len(grp_members)
    Wg = np.zeros((n_grp, DEFORM_COUNT), dtype=np.float32)
    for g, members in enumerate(grp_members):
        Wg[g] = W[members].mean(axis=0)

    adj = [set() for _ in range(n_grp)]
    tris = skin_tris.reshape(-1, 3)
    for a, b, c in tris:
        if a >= n_skin or b >= n_skin or c >= n_skin:
            continue
        ga, gb, gc = int(grp_id[a]), int(grp_id[b]), int(grp_id[c])
        if ga != gb:
            adj[ga].add(gb); adj[gb].add(ga)
        if gb != gc:
            adj[gb].add(gc); adj[gc].add(gb)
        if gc != ga:
            adj[gc].add(ga); adj[ga].add(gc)

    # Smooth the influences across the welded attachment loops.
    for _ in range(5):
        W_next = Wg.copy()
        for g in range(n_grp):
            nb = adj[g]
            if nb:
                nb_avg = Wg[list(nb)].mean(axis=0)
                W_next[g] = Wg[g] * 0.45 + nb_avg * 0.55
        Wg = W_next

    # Write smoothed top-4 weights back to all corners (UV seams get identical weights!)
    for v in range(n_skin):
        row = Wg[grp_id[v]]
        top4 = np.argpartition(row, -4)[-4:]
        top4 = top4[np.argsort(-row[top4])]
        vals = [float(max(0.0, row[j])) for j in top4]
        tot = sum(vals) or 1.0
        ints = [int(round(w / tot * 255)) for w in vals]
        ints[0] += 255 - sum(ints)
        for k, (j, iw) in enumerate(zip(top4, ints)):
            of[v, k] = int(j)
            hold[v, k] = max(0, min(255, iw))

    for idx_e, bi in enumerate(eye_bones):
        v = n_skin + idx_e
        of[v, 0] = int(bi)
        hold[v, 0] = 255

    return of, hold


def build_family(family_name, base_name, base_p, species_map, dial_map):
    print(f"[make_bases] Building family: {family_name} (base={base_name})", flush=True)
    # Build base geometry & topology
    bh0, bt0, bu0, sc0 = compute_skeleton(base_p)
    pos0, uv0, anat0, skin_tris, eye_tris, eye_bones, min_y0, base_topo = build_cage_mesh(base_p, bh0, bt0, sc0)
    bh0[:, 1] -= min_y0
    bt0[:, 1] -= min_y0
    of0, hold0 = compute_weights(pos0, anat0, bh0, bt0, eye_bones, skin_tris)

    n_corners = len(pos0)
    print(f"  base corners={n_corners}, skin_tris={len(skin_tris)//3}, eye_tris={len(eye_tris)//3}", flush=True)

    # Pack binary blobs sequentially and record metadata
    blobs = []
    offset = 0
    def push_blob(arr):
        nonlocal offset
        b = np.ascontiguousarray(arr).tobytes()
        pad = (4 - (len(b) % 4)) % 4
        entry = dict(offset=offset, length=int(arr.size), dtype=str(arr.dtype))
        blobs.append(b + b"\x00" * pad)
        offset += len(b) + pad
        return entry

    meta = dict(
        family=family_name,
        baseSpecies=base_name,
        corners=n_corners,
        at=push_blob(pos0.astype(np.float32)),
        uv=push_blob(uv0.astype(np.float32)),
        anat=push_blob(anat0.astype(np.float32)),
        skin=push_blob(skin_tris.astype(np.uint32)),
        eye=push_blob(eye_tris.astype(np.uint32)),
        boneHead=push_blob(bh0.astype(np.float32)),
        boneTail=push_blob(bt0.astype(np.float32)),
        boneUp=push_blob(bu0.astype(np.float32)),
        of=push_blob(of0.astype(np.uint8)),
        hold=push_blob(hold0.astype(np.uint8)),
        species=[],
        dials=[],
    )

    for s_name, sp in species_map.items():
        if s_name == base_name:
            pos_s, bh_s, bt_s, bu_s = pos0, bh0, bt0, bu0
        else:
            bh_s, bt_s, bu_s, sc_s = compute_skeleton(sp)
            pos_s, _, _, _, _, _, my, _ = build_cage_mesh(sp, bh_s, bt_s, sc_s, base_topo)
            bh_s[:, 1] -= my
            bt_s[:, 1] -= my
            assert len(pos_s) == n_corners, f"{s_name} vertex mismatch: {len(pos_s)} != {n_corners}"
        # Per-bone girth factor relative to base
        girth_s = np.ones(len(BONE_NAMES), dtype=np.float32)
        fg_r = sp["fore_girth"] / base_p["fore_girth"]
        hg_r = sp["hind_girth"] / base_p["hind_girth"]
        for bn in ("scapula_l", "upper_arm_l", "forearm_l", "metacarpus_l", "front_foot_l",
                   "scapula_r", "upper_arm_r", "forearm_r", "metacarpus_r", "front_foot_r"):
            girth_s[BONE_INDEX[bn]] = fg_r
        for bn in ("thigh_l", "shin_l", "metatarsus_l", "hind_foot_l",
                   "thigh_r", "shin_r", "metatarsus_r", "hind_foot_r"):
            girth_s[BONE_INDEX[bn]] = hg_r
        meta["species"].append(dict(
            name=s_name,
            shoulderHeight=float(sp["shoulder_m"]),
            baseColour=sp["base_colour"],
            subColour=sp["sub_colour"],
            pos=push_blob(pos_s.astype(np.float32)),
            boneHead=push_blob(bh_s.astype(np.float32)),
            boneTail=push_blob(bt_s.astype(np.float32)),
            boneUp=push_blob(bu_s.astype(np.float32)),
            girth=push_blob(girth_s),
        ))
        print(f"  species {s_name} OK (shoulder={sp['shoulder_m']}m)", flush=True)

    for d_name, ov in dial_map.items():
        dp = dict(base_p)
        dp.update(ov)
        bh_d, bt_d, bu_d, sc_d = compute_skeleton(dp)
        pos_d, _, _, _, _, _, my, _ = build_cage_mesh(dp, bh_d, bt_d, sc_d, base_topo)
        bh_d[:, 1] -= my
        bt_d[:, 1] -= my
        assert len(pos_d) == n_corners, f"dial {d_name} vertex mismatch"
        girth_d = np.ones(len(BONE_NAMES), dtype=np.float32)
        fg_r = dp["fore_girth"] / base_p["fore_girth"]
        hg_r = dp["hind_girth"] / base_p["hind_girth"]
        for bn in ("scapula_l", "upper_arm_l", "forearm_l", "metacarpus_l", "front_foot_l",
                   "scapula_r", "upper_arm_r", "forearm_r", "metacarpus_r", "front_foot_r"):
            girth_d[BONE_INDEX[bn]] = fg_r
        for bn in ("thigh_l", "shin_l", "metatarsus_l", "hind_foot_l",
                   "thigh_r", "shin_r", "metatarsus_r", "hind_foot_r"):
            girth_d[BONE_INDEX[bn]] = hg_r
        meta["dials"].append(dict(
            name=d_name,
            pos=push_blob(pos_d.astype(np.float32)),
            boneHead=push_blob(bh_d.astype(np.float32)),
            boneTail=push_blob(bt_d.astype(np.float32)),
            boneUp=push_blob(bu_d.astype(np.float32)),
            girth=push_blob(girth_d),
        ))
    print(f"  {len(dial_map)} dials OK", flush=True)

    json_path = os.path.join(out_dir, f"{family_name}.json")
    bin_path = os.path.join(out_dir, f"{family_name}.bin")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(meta, f)
    with open(bin_path, "wb") as f:
        for b in blobs:
            f.write(b)
    print(f"[make_bases] Wrote {json_path} + {bin_path} ({offset / 1e6:.2f} MB)", flush=True)


_, c_base_name, c_base, c_species, c_dials = carnivore_params()
_, u_base_name, u_base, u_species, u_dials = ungulate_params()
build_family("carnivore", c_base_name, c_base, c_species, c_dials)
build_family("ungulate", u_base_name, u_base, u_species, u_dials)
