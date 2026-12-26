"""Run by ./make.ts in Blender: -- <folder of the work> <model>..."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import airspeed
import bay
import bicycle
import casket
import calculator
import chopsticks
import comb
import feast
import flip_phone
import fluff
import goatcart
import hand_horn
import housefly
import jetliner
import landlines
import launchscreen
import mobiles
import motors
import necklace
import phone_web
import phones
import podium
import portrait
import radiator
import rocketbits
import rocketbody
import rocketpad
import scales
import serpent
import sheepdog
import skull
import stovecat
import teleprinter
import winding_key

work, *names = sys.argv[sys.argv.index("--") + 1 :]
# What makes each of them; one of which there are several is told which.
alone = {"bicycle": bicycle, "calculator": calculator, "chopsticks": chopsticks, "comb": comb, "goatcart": goatcart, "hand-horn": hand_horn, "housefly": housefly, "necklace": necklace, "radiator": radiator, "rocketapart": rocketbody.apart, "rocketbody": rocketbody, "rocketpad": rocketpad, "tankcap": rocketbody.cap, "scales": scales, "sheepdog": sheepdog, "skull": skull, "teleprinter": teleprinter, "winding-key": winding_key}
telephones = {
    "smartphone": (mobiles.smartphone, phone_web.smartphone),
    "flip-phone": (flip_phone.detailed, flip_phone.web),
    "first-iphone": (mobiles.iphone, phone_web.iphone),
    "brick-phone": (mobiles.brick, phone_web.brick),
    "rotary-phone": (landlines.rotary, phone_web.rotary),
    "red-payphone": (landlines.red_payphone, phone_web.red_payphone),
    "payphone": (landlines.payphone, phone_web.payphone),
}
for name in names:
    what, _, of = name.partition("-")
    if name in alone:
        alone[name].built()
    elif name in telephones:
        phones.built(name, *telephones[name])
    elif what == "airspeed":
        airspeed.built(of)
    elif what == "bay":
        bay.built(of)
    elif what == "casket":
        casket.built(of)
    elif what == "feast":
        feast.built(of)
    elif name == "fluff":
        fluff.mat()
    elif what == "fluffbot":
        fluff.robot(of)
    elif what == "launchscreen":
        launchscreen.built(of)
    elif name == "dynamo":
        motors.dynamo()
    elif what == "fieldmotor":
        motors.motor(of)
    elif name in ("motorsketch", "sandsketch"):
        motors.sketch(name)
    elif what in ("fuelpipe", "slosh", "wreck"):
        rocketbits.built(name)
    elif what == "jetliner":
        jetliner.built(of)
    elif what == "stovecat":
        stovecat.built(of)
    elif what == "serpent":
        serpent.drunk(of)
    elif name == "neck":
        serpent.neck()
    elif name == "tail":
        serpent.tail()
    elif what == "podium":
        podium.built(of)
    elif what == "portrait":
        portrait.built(of, os.path.join(work, f"{of}.png"))
    else:
        raise SystemExit(f"nobody knows how to make {name}")
