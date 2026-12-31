# Character movement study

These are animation choices, based on the shipped fantasy characters. No muscle forces or physical body masses are available. Joint envelopes are art constraints in the rig's own frames. They are not clinical measurements.

## Measure the characters first

Units are metres, +Y is up, +X is the character's right at yaw zero, and forward is −Z. Measured from the decoded bind pose of each GLB with `survey` in [models.mjs](../../scripts/motion/models.mjs). Lengths are distances between joints, including both twist bones in each arm segment.

| Rig | Height reference | Thigh / shank | Upper arm / forearm | Supports |
|---|---|---|---|---|
| Lantern walker | 1.985 crown, eyes 1.815 | 0.4954 / 0.5650 | 0.3846 / 0.3584 | Bare left foot and wrapped right foot. Pelvis 1.1668 high in bind pose. Ball joint 0.018 above ground. |
| Sleeper | 1.506 seated crown, hips 0.750 | One fixed lower body | 0.5518 / 0.4713 | Seat and shins fixed. Palms rest at y 0.660 on the knees. |
| Thief | Rules 0.200, eye 0.172, mesh hood 0.1863 | 0.03852 / 0.04184 | 0.02913 / 0.02833 | Bare feet, ball joint 0.00296 above ground. Arms and legs come from separate models. |

The walker's long neck already projects his head about 0.47 m ahead of the pelvis. A trunk correction of a few degrees shows in both silhouette and lamp height. His lantern wire spans 0.118 m and the tin base hangs 0.228 m below its origin. The thief's arm reaches just 57.5 mm from shoulder to wrist, the sack is 82 mm tall. A full bag needs a different carrying posture. Keep the existing visual and collision heights. Scaling up the thief to match a camera would break the game.

## Timing budget

One step goes from one footfall to the opposite one. A stride returns to the same foot. At steady speed, step length = speed × step period and stride = two steps. Planned values below serve as targets. The inspection report measures actual contacts, including the uneven right side, fixed game ticks and broken strides.

| State | Speed m/s | Step Hz | Step / stride m | Added forward lean | Whole-body flight |
|---|---:|---:|---|---|---|
| Lantern patrol | 0.45 | about 1.1 | 0.41 / 0.82 | 3–5° | 0 |
| Lantern hurry | 0.75 | about 1.4 | 0.54 / 1.07 | 4–7° | 0 |
| Turn in place | 0, up to 0.75 rad/s | about 1.5 while stepping | arc 0.06–0.12 / 0.12–0.24 at the foot | 0–3° | 0 |
| Listen / sniff / seated breathing | 0 | 0 | 0 / 0 | small head and rib movements | 0 |
| Thief walk | 0.21 | 2.47 | 0.085 / 0.170 | 2–6° | 0 |
| Thief low | 0.1155 | 2.10 | 0.055 / 0.110 | fold hips and trunk to the 84 mm eye | 0 |
| Thief run | 0.62 | 4.13 | 0.150 / 0.300 | 6–12° | brief foot overlap in swing |
| Thief drag | up to 0.12 or 0.19 × action modifiers | speed / 0.055 | 0.055 / 0.110 | brace away from the pull | 0 |
| Pickup, stow, sort | 0 at rest | 0 | 0 / 0 | hinge to the item's height | 0 |

The walker step targets span 0.39–0.51 of his 1.0604 m leg. His acceleration limit is 0.34 m/s² and yaw acceleration limit is 1.2 rad/s² in [walker.blood](../../rules/walker.blood). A stop from patrol takes about 1.32 s and 0.30 m. Watch for a sliding last step, premature settling and pivoting in place on two fixed feet.

The thief's steps are fixed in [game.blood](../../rules/game.blood), with a 1/120 s simulation overshoot. A 0.15 m run step consumes 1.87 leg lengths. At 0.62 m/s, v²/(g × leg length) is about 0.49. A short swing overlap of 0.22 of a step would give about 53 ms flight and a 3.5 mm ballistic rise (g × time² / 8). The body may show that beat without moving the collision capsule. Hops follow the rules' own height and duration. A sack load slows the actor through the existing rules. Do not force cadence back up or add extra sound events.

## Motion cues

### Loading, advancing, braking

An initial pressure shift toward the moving foot is distinct from mass transfer toward the supporting foot. Ankle dorsiflexors activate as the calf relaxes. Hip abductors stabilize the pelvis. Let the stance knee yield, transfer weight first, then allow heel release. [Gait initiation and balance](https://pmc.ncbi.nlm.nih.gov/articles/PMC3598600/) [Mediolateral preparation](https://pmc.ncbi.nlm.nih.gov/articles/PMC5015477/)

The support leg carries the trunk through mid-stance. At low speed retain a comparatively long leg and leave time on both feet. Hip extensors and calf supply propulsion. The lead leg's vasti brake on stopping. Shorten the final swing, lower into the receiving leg, then settle the trailing foot and let the arm and lamp keep moving. Keep some asymmetry on the wrapped foot. [Speed and support](https://www.sciencedirect.com/science/article/pii/S0021929008003771) [Braking and propulsion](https://pubmed.ncbi.nlm.nih.gov/25096545/) [Stopping strategies](https://pubmed.ncbi.nlm.nih.gov/15336282/)

At contact, lock heel or ball to the world and solve hip–knee–ankle by IK. On swing, guide flexion from the hip, fold the knee early, clear the toes, then recover to the contact target. Counter-rotate pelvis and thorax with opposing arm swing. Compare the head against the chest in the world frame. Preserve the gaze cue when countering trunk roll.

### Turning, hearing and the light

Turn the eyes and head into the change of direction first, then the shoulders, pelvis and stepping feet. Turning with a fixed pair of soles winds up the legs. At a stop use a small repositioning step under the body. [Whole-body turns](https://www.nature.com/articles/s41598-023-49201-2) [Curved walking](https://pubmed.ncbi.nlm.nih.gov/18688604/)

For listening, catch the breath, turn an ear toward the supplied sound point and hold still long enough for the player to see it. Allow one restrained reassessment instead of continuous tracking. This is an authored suspense cue. Hearing, detection and noise remain authoritative in Blood. [Active listening and head motion](https://pmc.ncbi.nlm.nih.gov/articles/PMC10338176/)

The lit hand stabilizes load with elbow flexion and a closed grip. The shoulder leads, elbow and wrist cushion motion, and wire and tin pendulate from the actual hand. Check the visible wire against the fingers as well as the transform origin. A hand target is insufficient proof of contact. [Grip and load coupling](https://pubmed.ncbi.nlm.nih.gov/7964530/)

### Seated sleep and waking

Inspiration lowers the diaphragm, displaces the abdomen and expands the lower ribs via the intercostals. Quiet exhalation largely follows elastic recoil. Keep shoulders subdued and stagger belly, chest, jaw and chin. [Breathing mechanics](https://pmc.ncbi.nlm.nih.gov/articles/PMC5709795/) [Exhalation](https://pmc.ncbi.nlm.nih.gov/articles/PMC11228173/)

Keep the chair, hips and feet still. Use the game's 5.4 s sleep, 11 s stir and 3.8 s awake periods, with its intake before phase 0.4 and exhale at 0.5–0.85. On waking, the snore fades, eyes open, neck extensors lift the head and the trunk takes its weight. On reaching, brace through the seat and resting hand while the working shoulder rounds forward. The hand must still land when the rules strike. [Seated reaching](https://pubmed.ncbi.nlm.nih.gov/10502647/) [Monster timing](../../rules/monster.blood)

### Low stance, reaching and load

Knee extensor demand increases with crouch. Keep the travel short and effort legible through sustained hip and knee flexion, chest inclination and controlled return. Minimize head jolt. The source study is a gait simulation, used only for the qualitative relation. [Crouch mechanics](https://pmc.ncbi.nlm.nih.gov/articles/PMC3524281/)

When picking up, stabilize the support side before the reach. Lead with the collarbone, flex the elbow around obstacles, open the fingers during transport and close before the object accelerates. Use the rules' action fraction for touch, grip and stow. Counterbalance a load hanging on the left with the pelvis and trunk, brace the strap with a free hand, and let cloth follow with damped lag. Preserve two-hand holds, dragging, climbing and stowing over this secondary motion. [Trunk and grasp coordination](https://pubmed.ncbi.nlm.nih.gov/9860274/) [Load torque](https://pubmed.ncbi.nlm.nih.gov/9861711/)

## Joint checks

Working envelopes in degrees for upright and crouched motion, selected before tuning. Measure elbow and knee between adjacent segment directions (straight = 0), shoulder elevation from chest-down, hip flexion from pelvis-down and ankle dorsiflexion from a vertical shank in the foot frame. A bent joint must also keep the correct hinge direction. Measure wrist deviation using the palm's forward axis relative to the forearm. Inspect axial twist separately. The characters' extended reach, clothing and loaded squats require slack beyond typical midrange activity. Flag excursions instead of hiding them by averaging across a clip.

| Joint | Working envelope |
|---|---|
| Shoulder | 0–165° elevation |
| Elbow | 3–150° flexion |
| Wrist | Up to 60° total bend, aim for less than 35° lateral deviation |
| Hip | −30° extension through 135° flexion |
| Knee | 3–145° flexion |
| Ankle | −60° plantarflexion through 32° dorsiflexion |

These bounds draw on the [CDC range of motion study](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index_1704899060.html) and [functional wrist movements](https://pubmed.ncbi.nlm.nih.gov/1861019/). They are chosen thresholds for these meshes. The reference values describe humans and do not prescribe animation limits for fantasy creatures.

### Support calibration

The walker has an unusually long forefoot. Its bare toes and wrapped heel use different support points. The original bone pivot lay at the nominal floor, below the actual unloaded heel. Rolling through it moved the lowest material. The revised heel pivot passes through a low vertex of the rendered heel. A convex outline of the sole supplies vertical compensation as pressure moves off the heel. The leg solver can raise the heel around a planted ball to avoid forcing the ankle during a deep crouch. Heel height and ankle flexion are coupled. [Heel height during squats](https://pmc.ncbi.nlm.nih.gov/articles/PMC9312299/) [Squat to stand](https://www.jstage.jst.go.jp/article/jpts/20/1/20_1_31/_article/-char/en)

The additional ±24° lateral shank screen measures the tibial direction in the foot frame. Its value includes knee abduction. The mesh lacks independent subtalar bones, so that proxy cannot resolve anatomical inversion and eversion. [Ankle motion in multiple planes](https://pmc.ncbi.nlm.nih.gov/articles/PMC4994968/)

The neck counteracts part of the vertical and lateral travel of the pelvis, leaving independent gaze intact. Compare vertical speed at the skull and pelvis in a steady interval to test the result. [Neck and trunk stabilization](https://pubmed.ncbi.nlm.nih.gov/16489437/) [Kinematics and muscle activity](https://pubmed.ncbi.nlm.nih.gov/11352192/)

### Seated support before the reach

The seated model measures 1.506 m from the floor to the crown in the bind pose. Hips sit at 0.750 m, with shoulder to elbow 0.552 m and elbow to wrist 0.471 m. Use the 1.023 m arm as the distance and speed reference for this actor. The entire lower body has a single support bone. Seat and soles share weight throughout. Step cadence, step length, stride, travel speed and airborne time are all zero. The starting spine line from hips to chest leans 9.9° forward. His neck extends much further over his knees. Separate cervical stabilization from trunk inclination.

With feet supported in sitting, preparatory leg activity is reduced while the trunk still prepares for motion. Preserve that support, press through the off hand, recruit the abdominal wall and spinal extensors before the long reach, then let the neck compensate. Allow the collarbone to advance on the working side, with less elevation in the slump. These choices are qualitative cues for a seated fantasy rig. [Anticipatory adjustments](https://pubmed.ncbi.nlm.nih.gov/12740726/) [Seated head and trunk support](https://pubmed.ncbi.nlm.nih.gov/28350227/) [Scapular motion with different seated postures](https://pubmed.ncbi.nlm.nih.gov/12690596/)

Quiet breathing runs at 11.1 cycles per minute, thinning to 5.45 in the stir and 15.8 awake. The rule-driven reach has 0.8 s of preparation, then 0.5 s of tracking before a 0.27 s downward strike. The last part of a 0.4 m stroke at that duration and the rules' power of 1.8 approaches 2.67 m/s. Check the actual hand velocities and target velocities separately, especially during a second pat or sweep. The contact target takes priority over the decorative finger movement.

### The small thief with a load

The bind measurements come from both rig files. The upper and lower leg are 38.5 and 41.8 mm. The arms are 29.13 and 28.33 mm. At eye height 172 mm the shoulder starts around 133 mm. A coin on the floor is therefore well outside a straight-arm reach, even when the existing reach camera drops by 40 mm. Measure the residual at the shoulder before changing anything. Get the knees and hips ready early, advance the upper trunk with the working shoulder, transport the fingers to the actual object, then raise the weight back over the feet. Forward reach and lift both involve anticipatory adjustments. [Forward reaching](https://pubmed.ncbi.nlm.nih.gov/9512378/) [Whole-body lifting](https://www.sciencedirect.com/science/article/pii/S0167945797000079)

At rest the sack mouth is 64 mm left and 36–48 mm forward of the local eye. These are substantial offsets compared with an 80.3 mm leg. The arm must actually help with the strap, or the neck must come closer to him. Plan a rightward upper body counterbalance with an active right hip abductor during right support. Shorten axial rotation on the sack side. In the empty case recover the free arm swing. Lowering the sack should release strap pressure before the shoulder catches up. Human data guide the direction and sequencing, without equating an inventory weight to a fraction of body weight. [Single strap motion](https://pubmed.ncbi.nlm.nih.gov/23220810/) [Hip abductor EMG](https://pubmed.ncbi.nlm.nih.gov/8199623/) [Asymmetric carriage](https://pubmed.ncbi.nlm.nih.gov/18343665/)

Check the stance hip as well as the swinging toe over a ledge. The stance side participates in clearance, including its frontal-plane motion. The rig has one toe hinge per foot. Track ball, heel and toe after skinning to separate roll from material sliding. Test a sweep across the house's 30 mm bed, 36.5 mm plank and 50 mm hearth, and examine the separate wall-climb action. [Toe clearance and multijoint coordination](https://pubmed.ncbi.nlm.nih.gov/33691277/)

### Getting a hand to the boards

The 69 mm hall approach puts the original wrist target 59 mm in front of the feet, only 11 mm off the boards. At touch the original camera still sits about 144 mm high. Moving the shoulders alone left the sockets a whole arm's length from the shirt. Split the stance first. Let the lead knee clear the working arm, load that shoe, roll the trailing heel and lower the pelvis under eccentric control of the knee and hip extensors. They reverse their role on rising. The long approach needs a longer preparatory step. Keep the simulated root fixed and the same grasp clock throughout. [Foot placement while lifting](https://pubmed.ncbi.nlm.nih.gov/16879043/)

Guide the elbow in an arc around each knee. Use the actual wrist orientation to test forearm rotation. At the object, slow fingers into the local surface normal, flex the thumb against the fingers and keep the contact through initial acceleration. Separate a hand leaving a prop from one accepting weight at the sack. Inspect the rendered pads against the object surface. [Approach to contact](https://pubmed.ncbi.nlm.nih.gov/16307243/) [Choosing grasp points around obstacles](https://pubmed.ncbi.nlm.nih.gov/22698834/)

### Carrying a dish and pulling at a low handle

A dish carried in front moves the combined mass ahead of the standing foot. As the legs accept weight, the elbow flexors and shoulder stabilizers can isolate the object from some vertical motion of the torso. Here the rules already stabilize the carried goods. Let the elbow and shoulder absorb the difference, allow a small rearward shift of the pelvis and preserve the tilt of spilled honey. [Upper limb damping during transport](https://pubmed.ncbi.nlm.nih.gov/32248244/) · [Trunk and leg timing in load carriage](https://pubmed.ncbi.nlm.nih.gov/21752647/)

The bowl has a 75.6 mm span, the honey pot 70.6 mm and the lidded pie 161.0 mm, measured on the original meshes. The shoulder centres are only 47 mm apart. Covering both ends of the pie would require straightening both 57.46 mm arms horizontally with no forward reach left. Bring the wrists around its near arc and flex the fingers toward the side walls. Lower the knees before lifting and keep the head clear of the near rim. During a put-down transfer the weight to the surface before opening the hands. For the bowl the highest speed of the short reverse is 0.192 m/s. An 85 mm upright step gives 2.26 steps/s and a 170 mm stride if sustained. Covering or uncovering the pie is a stationary reach with zero travel, stride and flight.

At the ham the bone narrows to about 27 mm, centred 55 mm above the table. A low handle requires a different line of pull from a high one. Use knee and hip flexion to get down to it, load the more distant foot, then extend the hips with the chest braced, shoulder blades retracting and fingers flexed. Allow elbow extension for the first part of a backward step. Ease the tension as the joint follows the end of the bone. A turn can move the hand from the near to the trailing side. Let a hand release if its path would pass through the torso. [Force direction in dynamic pulling](https://pubmed.ncbi.nlm.nih.gov/10755660/)

The rules' heavy pull travels at 0.120 m/s. A 55 mm step is 0.685 of this character's leg, giving 2.18 steps/s, a 110 mm stride and no intended flight. Its measured steady displacement before the hand pass is 55–56 mm per beat. The on-axis approach starts 198 mm from the ham centre. The side approach starts 140 mm from the centre, over 200 mm from the grip. There is no physically plausible straight-arm contact with that grip at the start of the side approach. Measure contact with what is actually facing the player, including the changing orientation as the ham turns. These are animation targets. The weight values are game parameters.

### Guiding the lid

The neck is 43.40 mm above the chest joint along its bind line and the head joint a further 14.52 mm away. When the entire back folds, extend the cervical chain relative to the chest to keep the face out of the bowl. When the back straightens, retain the loading posture of the head until the shoulders come back under it. The first-person view keeps its own aim.

The lid knob starts 90.5 mm above the boards. As the right arm reaches, let that shoulder blade move forward and the right hip take weight. The other hand can take support on the lower dish. Extension of the legs helps raise the knob, followed by a lateral transfer and the fingers opening. At the other end of the move, the lid centre is 170 mm right of the dish. That is more than twice the sum of arm length and half shoulder width. Do not fake a sustained grasp by stretching the arm through the entire prescribed path. Check separation as the fingers release the moving lid and it travels under its own momentum.
