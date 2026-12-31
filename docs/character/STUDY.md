# What the hands have to do

Pre-animation study for the original House, 2026-12-31 UTC. The game supplies kinematics, time and normalized load. Muscle activity and the centre of mass below are visual hypotheses for the rig. There is no measured force or muscle simulation.

## Scale and support

A rule height of 200 mm puts the eye at 172 mm. Decode the meshopt GLBs in metres, multiply distances by 1,000 for this table. The arms have their own rest origin. Use differences between the joints there, never the height of that origin in the world.

| Measured on the shipped character | Millimetres |
| --- | ---: |
| Pelvis above the sole in bind pose | 88.74 |
| Crown of the outer hood | 186.3 |
| Left or right shoulder from centre | 23.69 |
| Upper arm and forearm including twist bones | 29.13 + 28.33 |
| Wrist to middle fingertip, extended | 30.3 |
| Wrist to centre of knuckles | 14.4 |
| Femur and tibia | 38.52 + 41.84 |
| Ankle to ball, forward | 15.68 |

At 95% extension the wrist can travel 54.6 mm from the shoulder. Allow a flexed elbow for shocks. A 71 mm lateral hand target, 74 mm forward of the eye as on the original inspector, already demands about 96 mm from the nearest shoulder before vertical differences. The original wrist solver can move the shoulder itself to meet that request. The 120 mm displacement of the old shirt tube does not lengthen the bones. Bring the bearing points closer and leave the upper edge soft enough to conform. Compare both wrists and the deformed pads, separately.

For walking, use the rules' own cadence and the existing Motion solver. In [game.blood](../../rules/game.blood), effective load is held weight plus 0.8 times sack load. Away from obstructions, multiply walking speed by (1 − 0.35 × effective load) and running speed by (1 − 0.45 × effective load). Beyond half full multiply again by (1 − 0.16 × snug). Volume and mass have different roles. The rule clock ticks at 120 Hz and can overshoot a step slightly.

| Uniform case | m/s | step / stride in mm | steps/s | flight |
| --- | ---: | ---: | ---: | --- |
| Walk | 0.210 | 85 / 170 | 2.47 | none |
| Walk low, speed × 0.55 | 0.1155 | 55 / 110 | 2.10 | none |
| Run | 0.620 | 150 / 300 | 4.13 | see below |
| Full, normalized load 1, walk | 0.1270 | 85 / 170 | 1.49 | none |
| Full, normalized load 1, run | 0.3541 | 150 / 300 | 2.36 | shorter, measure from contacts |
| Drag on flat ground | up to 0.12 or 0.19 before pull and weight | 55 / 110 | speed ÷ 0.055 | none |
| Inspect at rest | 0 | 0 | 0 | none |

At 0.62 m/s, v²/(g × 0.08036) is 0.49. Using Motion's visual swing overlap target of 22% of a step gives 53 ms aloft and 3.5 mm of ballistic rise. A loaded run at 0.3541 m/s has a ratio of 0.16. Avoid reproducing the same bounce at that slower speed. Body lean should follow acceleration and weight. Aim for 2–6° forward walking, 6–12° running, with a rightward countermoment against the loaded left hip. Never add flight to the collision capsule.

On a plant let the quadriceps absorb weight, the gluteals stabilize the pelvis and the calf take over towards toe release. Preserve Motion's world-space bearing foot and blend towards hip-led swing. Clothes rotate with the pelvis against the chest. Lowering needs eccentric hip and knee extensor work, shins forward and hips back. Keep both soles loaded while sorting. The chest inclines and the head compensates. On straightening, hip and knee extension precede the heel settling and the loose end of the cord. A support change is a cue from the actor, never a new gameplay sound.

## From strap to rim

The rule in [stash.blood](../../rules/stash.blood) gives 0.5 s each way. Keep the operation reversible under another Tab or a movement key. The bag hangs from a diagonal strap at the left hip. Its combined centre of mass moves lower as it fills. Look for tension in the strap, inertia below the knot, a slight late change of direction in the belly and slack in the two tails. Once the base bears weight its movement should reduce. The cavity must not pulsate with idle breathing.

1. **Find the cord.** Maintain a stable base. Let the eyes follow the object down as the left shoulder rounds and the elbow flexes. Serratus anterior brings the scapula around, anterior deltoid drives the reach. Keep the wrist near neutral. The right hand opens before it crosses the torso.
2. **Lift and settle.** Elbow flexors take weight before the bag moves. Draw the closed neck forward, then let the bottom settle. Transfer the apparent load from left arm and strap to the support. The hand leads the rim and the hem leads the last swinging thread.
3. **Spread.** Pull in opposite directions. Thumb opposition and finger flexors clamp the rolled binding. The wrist extensors resist the flexors. Digits 2–5 curl around the edge, with slightly different depths. At the bearing patches flatten the binding and let folds radiate out of the grip. Loose cloth sags nearer the sternum, giving sight of the contents. Resist the temptation to scale the whole bag like a balloon.
4. **Choose.** Keep the left bearing patch. The right fingers release, clear the lip and descend to the selected item. Move from shoulder through elbow to wrist. For bulky loot shift support to the bottom, open the left fingers too and support opposite sides. Increase grip before lift, rise above the binding, carry across and cushion before release. `Out` takes 0.7 + 0.8 × weight seconds. Preserve the game's transfer time and use the same item through the move.
5. **Close.** Unload the edge, gather before bringing it back. Eye and shoulder recover without changing the player's requested aim. A weighty belly and the free rope should arrive after the hand.

For taking from the floor brace at hips and knees. The hand opens on approach and makes contact at the existing 0.42 fraction. The other hand frees the neck once the object is supported. On a throw transfer weight into the forward support as the chest turns, then the elbow opens, followed by the wrist and fingers. The other hand balances at the sack. For putting it down let the arm pay out the strap, the cloth spread and the rope settle last. On recovery the shoulder takes up slack before the load clears the support. Leave the solver, release events and timing to Motion and Blood.

## Review limits

In the same frames as [Motion's study](https://github.com/namespace-irhad/small-hours/blob/2daa65f/docs/motion/BIOMECHANICS.md), flag shoulder elevation beyond 165°, elbow outside 3–150°, wrist bend above 60° or lateral deviation beyond 35°, hip outside −30…135°, knee outside 3–145° and ankle outside −60…32°. The original wrist has a soft stop at 0.70 rad and a hard asymptote at 0.90 rad. Watch twisting and look for elbow poles crossing the torso even if the angles pass. These bounds are art review thresholds. Measure the rendered sole and pads, support drift and penetration, changes in pelvis and load centre, loop closure and discontinuous speed or rotation across handovers. A stable grip marker alone cannot establish contact.

## References used

[Wang and Stelmach](https://pubmed.ncbi.nlm.nih.gov/9860274/) inform the staged trunk and hand reach. [Johansson and colleagues](https://pubmed.ncbi.nlm.nih.gov/3477448/) describe correcting grip for friction at first touch. [Flanagan and Tresilian](https://pubmed.ncbi.nlm.nih.gov/7964530/) describe temporal coupling of grip and load. [Anticipation of off-centre loads](https://pubmed.ncbi.nlm.nih.gov/9861711/) motivates the left-hand brace. [Fast transport](https://pubmed.ncbi.nlm.nih.gov/12122221/) cautions against a rigid force relationship during quick lifts. The timing, tiny scale and character proportions come from the game.

## Looking, blinking and loose clothing

Second study, before animating the eyes or loose garments, 2026-12-31 UTC. In the bind pose the globe centres are about ±3.41 mm from the midline and 171.85 mm above the floor. The opening between the lids is about 0.96 mm at the centre. The upper lid must travel over the eye surface, with a smaller contribution from the lower lid. Orbicularis oculi closes the lid, the upper lid levator relaxes and then lifts it again. Rapid closure and slower recovery help distinguish a blink from a cut. Use an elapsed-time curve with about 65 ms to close and 130 ms to reopen. Vary the interval around four seconds. [This eye-openness review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11133197/) describes the short closing phase and longer opening. The [blink review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10466800/) gives the order of magnitude for spontaneous frequency.

Gaze should begin a turn with the head rather than lag the feet. [Grasso and colleagues](https://pubmed.ncbi.nlm.nih.gov/9774163/) measured anticipation in a walking turn. With no knowledge of the player's intended future path, use measured yaw velocity only. Bias the iris toward that side over a small arc, then return as the head catches up. Preserve convergence at close work. Lid travel changes neither camera direction nor gameplay vision. A slight brow raise should emphasize alertness without a constant scowl. The face is an observer surface. The wearer never sees an eyelid, hair or eyebrows on the camera.

A bound scarf is supported by the trapezius and clavicles. The upper turns can follow a fraction of neck rotation. Heavy folds settle down towards the front of the chest, leaving the chin free. A cross-body strap bears on the outer third of the shoulder and runs in front of the ribs. Keep its two ends under tension while he walks. The moving bag and strap pull first against the standing leg, with a delayed change of direction in the suspended cloth. On setting it down, release that load into the floor. Loose hair roots follow the skull, with less angular response at the tips. Cloth and hair inertia are secondary and should not add another sway to the head or shoulders.

For a quiet sole, heel contact leads to a flat midstance followed by release around the ball. Preserve the ankle-to-ball lever and allow bending at the existing toe joint. Use the original sole as the target ground plane. Build the shoe up around it, so the new toe does not lengthen the gait or drag below the support foot. A calf tie follows the lower leg and the instep follows the foot. Check both at the deepest bend. These changes leave the existing centre of mass and the base of support intact.

## Shifting the load and spreading the cloth

Third study, before changing the carried silhouette and the line dynamics. The simulated sack has 96 points round the opening, 40 rows and a draw channel at row 5. The input cut is approximately 208 mm round by 104 mm deep. Its gathered neck is 54.5 mm round. In the empty sample the bottom hangs 71.7 mm below the tie and 14.2 mm to one side. In the loaded sample the knot stays put while the belly fills out. Those differences are a better starting point for the swing than translating an entire rigid prop.

At rest the shoulder bears the vertical component of the load through the strap. The long front run crosses the ribs while the short back run restricts forward sway. A freely suspended load tends to align under its support. An empty bag folds against the outer thigh, with a hanging corner below its centre. A full bag keeps wider clearance for the same leg swing. Bias the upper attachment toward the waist, allow the base to follow, and keep the simulated asymmetric folds. Upper trapezius and serratus stabilize the shoulder. The trunk resists the offset load. That effort and support timing belong in Motion. Cloth should respond to existing body acceleration without feeding a second impulse into the pelvis or camera.

As he lowers the bag the first hand draws the near binding under tension. The second arm opens out to the free edge. Elbow flexion gives way, both shoulders protract, and finger flexors trap the roll against the opposing thumb. The lowest panel then takes weight on the floor. Hands pull laterally, reducing tension on the shoulder. The near fold falls toward his waist. The farther edge stays high enough to hold the contents. During retrieval the thumb releases first, the wrist clears the edge and the hand approaches from above. The opposite hand can keep the opening under control. In reverse, remove that lateral tension before drawing the cord and returning weight to the sling. Interrupted inspection should retrace this transfer continuously from any point on the rules clock.

A 26 mm tie end has a small-angle period of about 0.32 s at the game's 9.8 m/s². Use elapsed-time damping and short constrained steps for both loose tips. A tip needs clearance from the floor and the moving cloth. The threaded part may slip along the channel as the gathers open. It should never turn into a chord through the centre. Distinguish local cord lag from the existing pendulum of the carried sack. A tie-down, floor contact, a large teleport and picking it up again are separate boundary conditions.

## Taking one thing out

Fourth study, before revising packed item trajectories. The rules in `rules/sack.blood` and `rules/stash.blood` own all events. A release before 30% can still be cancelled. At 30% the chosen item leaves the purse. At 86% the world takes it at the exact point beside him. The whole movement takes 0.7 s plus 0.8 s times the normalized item weight. An egg gets a shorter reach than a loaf. The stretched-arm limit is about 57.46 mm from shoulder to wrist, before finger purchase. The hand cannot complete a 140 mm sideways reach to the floor from a 168 mm eye without either leaning or letting go early.

The opposite hand and planted feet steady the load while the lead thumb abducts and the fingers uncurl over the rim. Shoulder flexion, scapular protraction and elbow extension bring the wrist over the part being taken. Brake with the elbow and roll the hand down. For a small piece oppose the thumb to index and middle pads, for a broad one bring in the other hand to cradle it. A useful visual grasp begins when the pads meet, before the weight transfers. The other contents should stay in place until this point. Lift by bending the elbow, keep the wrist in the forearm plane and carry the item on a shallow arc past the near side. Drop the shoulder toward the delivery side before relaxing the fingers. Leave the world handover at the original time. The torso, support and reach limits remain Motion's. If the grip runs out of reach, measure the break and shorten the visual hold.

The sack is larger inside in the original game. Keep its logical grid. Make a piece regain scale only after the supporting hand has raised it clear of the adjacent pieces. Centre the scale change on the actual mesh bounds. Early return of neighbouring pieces through the hand, an item expanding about an unrelated origin, and a step in scale on a pointer press all break the sense of weight. These are separate from the item changing owner in the rules.

## The hand under tension

Fifth study, after inspecting the inner and outer faces of the grip. In the first full spread the right forearm points roughly (0.07, −0.39, −0.92) while the third metacarpal points (−0.69, −0.36, −0.63). The angle between those lines is about 48°. The dorsal view shows most of it is sideways bend. The first two joints of the thumb oppose the middle and ring pads, so putting a glossier nail on the hand will not correct the wrist posture.

A softer grip starts with where the weight is supported. Both soles and the lower panel take the downward force. The forearms now have to spread the opening against cloth tension, keep the other edge away from the face and still have some elbow bend left. Wrist extensors hold the hand steady against the pull of the finger flexors. Thumb opposition and an oblique crease in the palm make a slot for the binding. A distal phalanx can contact the side wall while the middle phalanx holds the roll. The shoulder should allow the elbow to drop under its weight. Align the middle metacarpal with the forearm by bringing the grip closer and turning the folds in the palm. Aim for modest extension and less than 20° sideways bend at steady inspection. Measure the two components separately and keep the attachment reachable. Use the existing elbow and wrist solver unchanged.
