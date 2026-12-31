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

## How the parcel clears the fold

Sixth study, on the loaded reveal. A heavy thing prevents the lower panels collapsing to the diameter of the channel. The supporting panel takes its shape before the free upper edge has finished paying out. In the first pass the right crust at the table stuck up to 30 mm out of the right wall at its first visible step. At that time the pile was already on the floor but its carrier was still at the hip. Do not move individual items to chase the deformation.

The left arm transfers the knotted opening from the sling, the right arm comes over to oppose it, and active elbow flexors brake the downward motion. Keep the top lifted while the lower seam reaches the floor. A light bag collapses with the seam. In a loaded one the belly takes the shape of the parcel under that channel. Give the support phase a lead over the slower release of the gathered edge. The pile can come into view below that edge once the carrier has reached its place. The approach and reverse must be functions of the same rule phase so that a cancelled opening never jumps between animations.

## Looking down while already moving

Seventh study. Tab can begin while W is held. The rules keep 55% of normal stride speed, reduced further by weight. There is no second key press to dismiss the view. In a 60 Hz recording the feet travelled 148 mm relative to the eye in the first 100 samples of that opening. Fixing the camera to the first point on the floor pulled the hips and arms behind him on every subsequent step. A carried inspection should transfer support from the lower seam to two opposing grips and the sling as walking begins. Keep the load in the trunk frame. While stepping, follow the character's measured displacement, including changes of floor height. Motion owns the support feet, pelvis turn and swing arc. Leave his stride clock intact. Use only a small settling movement on the suspended bag, so he can still see what he is reaching for.

In the deep crouch the eye is about 84 mm high. His hips are about 36 mm high. The shoulders move forward with the chest but sit farther behind the eye. To read the contents he can partly extend knees and hips, lean forward over the load with the back extensors braking the bend and the soles still planted. Let the side walls concertina onto the floor, keeping the pile below his eyes. Match the reduced fall of the cloth with a lower eye and a little more lean. His forearm, wrist and pinch should fit inside the same reach envelope. A crouch opening that lifts the eye to the standing height of 158 mm would uncoil his whole body. At a low beam the highest part of the head, not just the lens, needs clearance.

At 20 mm from the north wall the 100 mm wide working bag physically cannot open ahead. The feet must turn under him. The previous camera and body turned halfway to the target at 0.25 s but the grip was already in the final direction. That took the wrist over 50° and the shoulder 54 mm from the chest. Turn the binding and the palms together. Ease in, spend the main turn at a nearly constant rate, ease out. Reverse on interruption, keeping the initial pointer direction throughout. The eye can look down independently around the ear. Use the original settling test for permission to open, including near a plank or obstruction.

## Holding the sling while walking

Eighth study. The stand-in 20 mm wall clearance above is a deliberate stress pose inside the normal 45 mm player radius. The fitted sling must also work at the 45 mm gameplay limit. In the original side silhouette the suspension point stands 36 to 48 mm in front of him and 64 mm to his left. An empty lower panel then reaches another 39 mm behind that, while the fully grown parcel extends roughly 55 mm in either direction. He seems to have both arms up, but the fingers are at a distance from the load and the carrying tape hangs horizontally. To hang from the opposite shoulder, the heavy part needs to come under the line between the lower tape end and the outside of his left thigh.

Fit the rest endpoint on the existing hip target, before the original spring and pendulum. The underarm should stay clear of the tie. Leave the same planner in charge of pulling the sack around and releasing it. On the loaded side the shoulder girdle resists the downward strap force, the upper arm hangs by the ribs, the elbow flexes and the forearm pronates to steady a padded turn in the front tape. The curled fingers trap it against the palm, with the thumb on the other side. The right arm is free to counter the step. Leave the right-arm swing to Motion. Above a ledge the hem compresses before the seam contacts the floor. By a wall the bag can slide back round the hip, taking up slack on the front run and giving it back on the rear. Bag and hand should not move as though they could pass through masonry.

Use real arm lengths of 29.13 and 28.33 mm and the measured distal contact in the left palm. Prefer a 16 to 20 mm section of rolled tape for the four fingers. Let the fingers uncurl before the loaded hand leaves the loop. There should be no hand on the tape when climbing, holding an item, resting at home or when the sack is off the shoulder. Use the existing pose blend on those changes and a smooth ownership transfer for the inspection itself.

## Letting the loaf leave both hands

Ninth study. The kitchen loaf is 192 × 94 × 134 mm, nearly the thief's height. At its packed scale it is about 74 × 36 × 52 mm. In the measured table pose its centre is 109 mm below the eyes and 64 mm forward. The target beside him is 139 mm to his left. Treating the load as a growing ellipsoid all the way to the destination put the left thumb 11 mm inside the crust. At 67% of the action every sampled vertex of the left hand was inside the rising loaf.

The sequence needs two separate types of support. At first the quilt holds the load. The fingers open as the thumbs come apart. Both sides need a real contact before the elbows begin to lift. Bending through ankles, hips and spine gains the last few mm of reach. The forearms approach the near shoulders of the crust, rather than turning both palms face to face beneath the whole loaf. Finger flexors and thumb opposition provide purchase, wrist extensors resist the torque, and elbow flexors take the weight. Draw it up and a little toward him with a short return of the trunk. Aim the mass away from his head. Keep the opposing contacts in the same coordinates as the packed bread until the fingers have begun to release.

The hands cannot follow a load through a turn of 118° or a transfer more than twice the length of either arm. Release the leading hand, then the other. Let the wrists slip back over the binding, keeping the free fingers above it. The bread can expand and turn on its way out once past those hands. Clear the near sleeve before travelling to his side. A 65 mm drop has a free-fall time of 0.115 s at 9.8 m/s². Use that order of magnitude for the last descent and allow a short cushion on the table. An interrupted reach and the physical transfer times still belong to the rules. Record signed distance to the original triangles, not a sphere, at each part of the movement.

The game's native fine grip search measured 120 ms for one cold left-hand sample in Node here, with trials disabled. Run this search at authoring time for recurring packed orientations. Retain the actual pose and contact in the item's own coordinates. Pick by geometry and orientation. When no fit matches, use a bounded approach based on the visible item. Keep the existing arm solver in control of bone transforms, timing through interruptions and joint limits.

## Releasing a grip under interruption

Tenth study. On the 60 Hz table take, the hand has to be about 35 mm above the upper edge when the loaf starts to leave. If Tab closes 18% into the take, the player is already turning back to the room as the other wrist comes off the bread. In the first interrupted take the right hand moved to a world point behind his forearm, producing more than 44° of sideways bend. A natural response is to let the fingers fall open, draw the elbow back with the shoulder and stop tracking the far edge. Leave the action on the original rule time. Do not keep looking at the piece after Tab has been released.

One crust and a load of bread need different postures. The crest of the baked loaf can be several millimetres higher than a lone scrap. Over the lower item lean a little farther at the hips and ankle and advance the shoulder of the working arm. The other wrist should continue to steady the edge. In a crouch the game rig's shoulder reference rises relative to the eye and retreats up to 18 mm. The extra reach comes from the trunk. Never stretch the hand or allow the lower arm to exceed its measured length. At full extension there must still be elbow flexion. Return towards the neutral stance as the elbow bends. Keep the actual finger contact on the skin of the piece through that transfer.
