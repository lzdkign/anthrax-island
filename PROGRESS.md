# PROGRESS

STATUS: v0.1 checkpoint being pushed.

## v0.1
- Intro, suit picker (yellow A / blue B / white C), dock spawn, friends Pip/Moss/Beep (tap to talk, voiced)
- Island terrain, sea, landmarks: camp, ruins, Charlie pad, bunker doorway, facility
- Map overlay with pins, mobile stick + action + replay

## v0.1.1 (realistic looks + walk/run)
Done:
- Suit picker cards re-cropped + object-position top: all three hoods/face windows fully visible, no neighbouring sleeves in B/C (shots/v011-suits.png).
- Dock: removed the bright white dock beacon beam behind Beep; friends stand on the slope.
- Softer grass: new island_grass_* texture set (greener), thinner/denser/lighter grass tufts (less blocky/dark).
- Suits: oxygen tanks on all four suits, tank hose, tape bands at wrists and ankles, slightly wider/clearer reflective face window. Close-up front: shots/v011-closeup-front.png (face visible through window).
- Movement: analog speed blend (small stick = slow walk ~1.2 m/s measured, full push = jog), Run button on phone (hold) + Shift on keyboard (sprint ~5.4 m/s), smooth accel/decel, stride lengthens and body leans forward when running, turn-rate limited so turning doesn't snap. Hip bob / leg & arm swing come from the existing gait rig. shots/v011-walk-stride.png shows a side-view walking stride.
- Map: dock pin moved up onto the dock; player "me" pin mapping fixed (it used to fall off the bottom of the map).
- Landmark beams made shorter and fainter.

Honest notes / still open:
- Characters still read as smooth toy-like figures: chunky boots/legs, plain round hoods, little wrinkle/fabric detail, weak contact shadows. Not yet PS5-realistic; needs a proper suit mesh/material pass.
- Grass tufts are softer but still card-like clumps.
- Bunker mound is still a smooth green dome.
- Map: at the dock the red "me" pin overlaps the dock pin.
- Some landmark shots still show a faint "Dock" label / pale beam; the box renders at ~0.6 fps so CSS fades lag in screenshots (may not happen on a real device).
- Run side-view shot: shots/v011-run-stride.png. Legs are split in a stride, but the pose is not clearly a run and the boots are cut off at the bottom edge. Sprint speed was checked separately: with Shift+W held, speed kept climbing past jog (3.4 m/s after a few seconds of slow software rendering) toward the 5.4 run speed.
- Live-site smoke check: zero console errors, no failed requests.
- No tools/smoke.mjs exists; console errors were collected by the screenshot script instead.
