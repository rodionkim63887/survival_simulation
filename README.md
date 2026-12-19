# Battle royale

A local TypeScript and Canvas 2D simulation of survival and cooperation. Each run starts paused. The default world starts with 50 individuals. Restarting gives the same people a fresh chance to make different choices. No model service, network API, accounts, or runtime downloads are needed.

## Run locally

Use Node.js 22.18+ or 24+ with npm. Development and tests were verified with Node 24.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local address printed by Vite, usually [127.0.0.1:5173](http://127.0.0.1:5173/). Use `npm run build` to type-check and produce `dist/`, then `npm run preview` to serve that build. Serve the files over HTTP.

## Observation guide

- Choose **Start** or press Space to play and pause. The step button or period key pauses and advances exactly one tick. The circular arrow restores the same starting population, traits, positions, supplies and plants. Decisions can differ from the first observation onward. Speed changes wall-clock playback only. After four seconds of inactivity the bottom-left playback bar folds down to play/pause and a chevron. Tap the chevron to show or hide the other controls.
- Click or tap a character to inspect them. The crosshair toggles tracking. Choose **Compact follow** (inward arrows) to track with a portrait, food, hydration and energy bars, and a current-action label on the map. Compact follow folds the overview to the day and time. Tap that row for counts. The outward arrows restore the detailed inspector and the previous overview setting. Dragging stops tracking and leaves the inspector open.
- Pan with one finger or a mouse drag. Pinch or scroll to zoom. The **+** and **−** keys zoom and **0** centers the map at 100%. **World** fits the entire map and clears the selection. The fullscreen button next to **Layers** hides the header and fills the screen, or the available browser viewport when native fullscreen is unavailable. Tap it again to exit.
- The overview folds up to reveal the map underneath. Each individual has a unique Japanese given name and a numeric ID. The world number determines the name and sex from two name pools using a separate random stream. Names and sex do not affect decisions or physical attributes.
- The map keeps its 25:14 proportions on every screen. At 100% zoom it fills the view. Drag or swipe to see the edges. Doubling world width doubles height and travel distances, and halves the displayed size of characters, plants, trees and shelters. Names stay legible. The ruler above playback measures distance in world units on both axes. It appears only in free navigation.
- Yumi, Saori, Maki, Akane, Tatsuya, Ryota, Daisuke and Kazuki use sprites based on the supplied character sheets and avatars. Namesakes use their own designs. Everyone else shares the available models for their sex by roster ID. Men currently share Tatsuya, Ryota, Daisuke and Kazuki, and women share Yumi, Saori, Maki and Akane. Each model gets eight hair colors and eight clothing colors. A separate seeded draw assigns all 64 combinations before repeating, keeping the same colors on the map, in the roster, and in portraits and previews. Namesakes draw colors like everyone else, with beards matching hair. Select any villager and click the portrait to rotate the model, pick an animation, pause and step through its frames. Closing the preview restores the previous playback state. Yumi’s rapier, Saori’s broadsword, Maki’s dagger, Akane’s twin daggers, Tatsuya’s heavier one-handed broadsword, Ryota’s wooden club, Daisuke’s spear and Kazuki’s quarterstaff are cosmetic.
- The inspector portrait shares the map character's colors and hairstyle. Expressions reflect actions and condition, including fear, low energy and injuries. Hover over the portrait for its current expression. Animations follow simulation ticks, freeze on pause and respect the device's reduced-motion setting.
- **Overview** shows resources, needs, combat attributes and the change in each trait since birth in percentage points. **Decisions** shows the most recent evaluation, with the best target for each action and item combination. The score is the nonnegative sum of a base value, risk penalty, inertia and a small random bonus. **Social** shows the selected individual's own beliefs. **History** shows the last 40 personal events, newest first, with the day and time. **Activity** marks private collection, consumption and rest. Hover over a timestamp for the exact tick.
- Names appear by default. Their color tracks current aggression from green (peaceful) through amber to red (aggressive). **Layers** toggles names, IDs, zone labels, cooperative links, perception, movement targets and memories. Select an individual to isolate its perception, targets and memories. Memory rings are gold for food, blue for water, white for shelter and red for danger. Combat flashes red, positive encounters mint, and refusals or partings amber.
- **Statistics** can stay open during playback. It shows current values and charts over the last 12 simulation minutes, sampled every two seconds. Counts of attacks, violations, successful cooperation and deaths are cumulative. The group list is a snapshot, so its numbering can change. Inventory bands count individuals by units held.
- **Statistics → Survival & combat** keeps a record for every character, including those who died. Each resolved exchange awards one win. A fatal injury credits the opponent with a kill, even if both die. Combat deaths are split by who initiated the attack, including when a defender counters. The inspector also shows personal wins and kills.
- The aggression comparison uses current values for living characters and final values at death. Survival rates show the living fraction of each group. Characters are classified as cooperative if they spent at least half their lifetime with a partner, measured at the start of each tick. The rest are independent. A dash means there is no data yet. Membership can change during a run, so the comparison alone cannot tell you whether cooperation caused better survival.
- Click **Living** in the upper-left overview to see names, health and current actions. Select a row to inspect and follow that character. Click **Dead** to see names and causes of death, most recent first. Both lists temporarily pause playback.
- **Event log** temporarily pauses playback for filtering by event type, name or text such as `#07`. The browser remembers the last event type and search text across reloads. Use **Clear** to reset both. Choose **Death** to see when each character died.
- **Download TXT** saves all matching events in chronological order, including older pages. Clear the filters to download the full run. The UTF-8 file starts with metadata lines prefixed by `#` for the starting world, configuration, filters and initial roster. The following tab-separated table includes ticks, seconds, day, time, category, participant IDs, names, sexes and event text. Export before restarting or reloading. A timestamp includes the simulated clock and tick. The clock starts at 08:00 and advances one day per 240 simulation seconds. Time of day is informational.
- In **Settings**, use **Shuffle world** to pick a different world number or enter one yourself. **Defaults** restores the original settings. **Apply & restart** clears the run and starts from the chosen setup. Runs live in memory. Reloading returns to defaults.
- Choose **Settings → Scarcity → Apply & restart** to try 30 food plants, 0.3 new plants per second and two slots per resource. This preset leaves the world number and all other fields unchanged.
- To see a character's foraging strategy, select them and turn on **Layers → Remembered places**. Large dashed gold circles show areas that previously had food. Small gold rings show individual plants the character remembers. **Decisions → Food areas** shows the estimated prospects for each patch before distance and risk are considered.

## Behavioral rules

See [How characters make decisions](docs/behavioral-model.md) for the scoring formulas, personality traits, fear and discomfort, social memory, combat experience and examples from simulation runs.

The world number seeds only the initial setup and appearance. Starting with the first decisions, the engine draws fresh randomness in small batches from Web Crypto (`crypto.getRandomValues`) for action scores, exploration, social interactions, combat, plant regrowth and learning. Small differences can accumulate as people meet, share resources and remember encounters. Reusing a world number and settings cannot replay an event history. Export the log before restarting if you want to compare runs.

Each tick lasts 0.1 simulation seconds. The canvas interpolates between ticks using separate decorative randomness. Display layers, frame rate, speed and camera controls do not consume simulation randomness. A suspended tab drops wall-clock time beyond a half-second frame gap.

### Environment and needs

The continuous world is 56% as high as it is wide. The forest has the greatest density of edible plants. Each harvest removes one plant and supplies one food unit. The river and its access strip provide unlimited water, subject to capacity. Everyone knows the river and the two bridges from the start. Individuals can walk along the banks and collect water from the access strip or bridge decks. Open water is impassable. Travelers compare routes via the two bridges, steer along curved banks and finish crossings on the deck. Trees, rocks and trails are scenery. Food, shelters, hazards and other individuals still require local perception or reports.

Individuals estimate how much food satisfaction or hydration they will lose on the way to a source, using their walking speed, the route and the configured depletion rates. They start searching earlier when a trip is long or reserves are low. Nearby sources make it worthwhile to fill remaining slots even when fed and hydrated. They tend to save their last serving, especially when a potential recipient already has supplies. Urgent needs can outweigh stocking up.

Food satisfaction, hydration and energy decline. Moving costs extra energy. One consumed unit restores up to 49 percentage points. Empty food satisfaction and hydration drain health independently. If both are empty on a lethal tick the recorded cause is dehydration. Rest restores energy, and restores health if fed and hydrated. Shelters accelerate both. Death permanently removes the individual and its partnerships, with no reproduction or replacement.

### Perception, utility and memory

The chooser sees personal state and a local observation. Nearby individuals expose visible condition, supplies, strength and signs of hostility. Nearby partners can communicate search destinations. The chooser has no world roster, global resource list or global reputation. Locations carry an observation time, confidence and optional source. Reliability declines exponentially. Revisiting a depleted location removes the stale food belief. Reports are weighted by trust and familiarity. Encounter records lose emotional intensity over time.

Each individual also remembers up to 32 food areas. Discovering plants within 150 units of a remembered spot increases its estimated richness. After an empty visit the spot becomes less attractive, then gradually recovers as time passes. Further unsuccessful trips reduce its longer-term value. A character can pass on first-hand knowledge of an area. Without a strong lead, scouts favor unfamiliar ground and the surroundings of previously productive places. No part of the map is designated as a preferred search destination.

Utility compares exploration, searching, collecting, consuming, resting, seeking shelter, avoiding danger, fleeing, approaching, sharing or requesting goods, exchanging information, forming or leaving partnerships, joint searches, regrouping, attacking, defending and robbery. Only feasible options compete. A current movement gets an inertia bonus. Minimum commitments are 13 ticks for travel, 17 for flight, 24 for rest and 4 otherwise. Completion, missing targets, a source coming within reach or an attack can interrupt a commitment. The configured interval controls normal reconsideration after these minimums.

### Relationships and conflict

Victims and bystanders who see both participants remember who initiated an attack or robbery. Counterattacks do not count against defenders. During a conversation, witnesses can warn someone who has never met the aggressor. Trust and familiarity affect how much weight the listener gives the warning. Hearing the same story repeatedly cannot inflate the risk. Only first-hand observations can generate new attack warnings. Both kinds of evidence fade over time.

The **Social** inspector shows the selected character's recent victimization, first-hand evidence and the source of any warning. These percentages are memory strengths, not predicted attack probabilities. Search the **Event log** for `warned` to trace conversations. The **Decisions** inspector explains when perceived danger encourages flight, when a character seeks protection and how nearby support discourages attacks or robbery.

After repeated attacks, characters are more likely to seek strong, healthy partners. This incentive fades with time and diminishes as they acquire partners. Aggression reduces a character's own willingness to initiate or accept a partnership, especially at high values. Both parties consider what they know about each other. They cannot read another character's aggression trait. An attacker can recognize a potential target's partners within 68 units of the target if both are visible. Tired partners, mutual allies and those inside the sanctuary do not deter an attack. Actual combat assistance remains a separate decision.

A hungry partner with no stored food can motivate a joint search or a food delivery. Partners can meet to exchange a serving, try a partner's search destination or bring food back to their last sighting. The incentive depends on need, bond, loyalty and the helper's own condition. Look for `food search` in the event log for joint searches and `gave food to` for transfers.

Hunger without reserves raises the utility of robbing someone carrying food. Aggression and a perceived strength advantage increase the incentive. Fear, caution, partnership, nearby plants and sanctuary rules discourage theft. Robberies count as attacks when combat starts. Only successful transfers appear under **Theft**.

Trust, familiarity and personal fear range from 0 to 1. Affinity is signed from −1 to 1. Each direction changes independently. General fear is separate. A proposal competes with the initiator's other actions, then the recipient independently evaluates it. A partnership is a mutual edge. Groups are connected components of these edges, computed for observation only. There are no assigned roles. Partners may pursue the same search target, pass along discoveries, share, refuse, assist in combat, betray or leave. A **Regroup** decision encourages partners to stay close without stacking on the same spot. Interest depends on separation, loyalty, sociability, trust, affinity, travel cost and personal urgency. Individuals track visible partners or try a fading last sighting for about 46 simulation seconds. Food, water, energy, health or fear can interrupt ongoing shared travel. Successful cooperation counts accepted partnerships, successful exchanges and combat assistance.

Strength, experience, health, energy, fear, nearby willing help and bounded randomness determine combat power. Both parties spend energy and risk injury. Winners gain experience. A successful robbery transfers one unit if available. Victims may counterattack or escape. A fresh hostile action is interrupted if either participant is inside the marked sanctuary. Only the initiator loses everything carried, is expelled and gains discomfort and a learned aversion. A defensive counter inside the sanctuary does no damage and incurs no penalty.

Experience nudges traits according to adaptability, the current trait, context and random variation. One adjustment is capped at 2.5 percentage points. Changes of at least five points since the last report generate a learning event. Adaptability itself is the individual learning coefficient.

## Configuration

Defaults live in `src/sim/model.ts`. Form bounds and units live in `src/view/details.ts`. Rates use simulation seconds.

| Parameter | Default | Meaning |
| --- | ---: | --- |
| seed | 48291 | Starting world number, 0–4294967295 |
| population | 50 | Initial living individuals, 1–150 |
| width | 1500 | World units, also scales zones and height |
| maxPlants | 68 | Upper bound on available plants |
| regrowth | 0.8 | Plant creation attempts per second up to the cap |
| hunger / thirst / fatigue | 0.006 / 0.008 / 0.004 | Base satisfaction, hydration and energy loss per second |
| capacity | 3 | Separate limit for each resource |
| perception | 175 | Base radius, varied by up to 20% per individual |
| damage | 0.23 | Combat injury scale |
| combatNoise | 0.18 | Maximum absolute random power adjustment per side |
| learning | 1 | Multiplier for trait changes, zero freezes traits |
| punishment | 0.58 | Discomfort added on expulsion |
| expulsion | 60 | Relocation distance beyond the sanctuary boundary |
| decisionTicks | 8 | Normal utility evaluation interval in ticks |

## Code map

| File | Responsibility |
| --- | --- |
| src/sim/model.ts | Shared types, defaults, random stream, logging and learning |
| src/sim/world.ts | Continuous geometry, resources and initial population |
| src/sim/identity.ts | Seeded names, sex and roster |
| src/sim/navigation.ts | Riverbank steering, bridge routes and collision constraints |
| src/sim/perception.ts | Local observations, beliefs and directional relationship updates |
| src/sim/foraging.ts | Learning, depletion, recovery and exchange of food area memories |
| src/sim/utility.ts | Candidate generation, scoring, target selection and debugging data |
| src/sim/social.ts | Proposals, transfers, information exchange and dissolution |
| src/sim/combat.ts | Combat resolution, assistance and sanctuary enforcement |
| src/sim/engine.ts | Fixed tick, interruption, movement, needs, action execution and death |
| src/sim/stats.ts | Read-only group detection and metric sampling |
| src/view/art.ts, terrain.ts, map.ts | Pixel sprites, cached terrain, camera, hit testing and rendering |
| src/view/details.ts | Inspector, charts, log and configuration markup |
| src/view/log.ts | Filtering and tab-separated text export |
| src/view/roster.ts | Living and dead character lists |
| src/main.ts | Wall clock, controls, selection and browser UI |

The engine rotates the first mover each tick to distribute priority for contested resources. Space queries use direct scans, suited to the default population. Location memory is capped at 120 entries per individual and private history at 40 events. The global log is retained in memory until restart or reload, with 250 events shown per page. Memory usage grows with the number of events.

## Verification

```sh
npm test
npm run bench
npm run bench -- 976 4000
npm run bench -- 48291 12000 --scarcity
```

The tests exercise the headless engine, including matching starting conditions, diverging histories, memory, safe-zone enforcement, river access, combat assistance, cooperation and long-run invariants. The benchmark accepts a starting world number and tick count and prints observed actions, group sizes, population and event totals. It excludes rendering and browser costs. Repeat the same command to sample different outcomes from the same start.

The last command runs the scarcity preset for 20 simulation minutes. After the first five minutes, the benchmark samples living characters once per second. Occupancy measures the fraction of those observations in the western quarter, its upper 33% (northwest), and east of the river centerline. The northwest is part of the western quarter.


### Character art and animation

Select Saori or a villager who shares her model and click the portrait to change **Hairstyle** for the current run. **Forward braids** keeps Saori’s original dress, with the plaits crossing over her shoulders. **Back braids** pairs the trailing plaits with the [Wayfarer outfit](docs/characters/saori-back-braids.png). Both styles use the villager’s existing hair and clothing colors. Saori starts with forward braids. The other villagers sharing her model alternate between styles in roster order, starting with back braids. See the [pose sheets and color checks](docs/characters/saori-art.md).

`src/view/characters/motion.ts` quantizes actual displacement into eight directions and selects poses from actions and recent combat. Add new designs to `modelsBySex` in that file to include them in shared assignments. Map frames follow simulation ticks. The preview uses an independent clock while the world is paused. All eight models use 27 full poses in three rows of nine 240 × 208 cells. `fullBody.ts` maps the drawings to actions. Yumi and Saori kneel to pick up an apple or flask, then stand with it in hand. Yumi’s clips sit on her left temple and disappear in right profile, rear-right and straight-back views. The shared `rest.png` sheet uses 128 × 128 cells, with Yumi above Saori and three seated poses per row (front, three-quarter and rear). The renderer mirrors left-facing views and reuses the nearest seated angle. Maki, Akane, Tatsuya, Ryota, Daisuke and Kazuki each use a single resting sprite, reclining for Akane, Maki and Tatsuya and seated for Ryota, Daisuke and Kazuki. Akane wears a scarf in her seeded outfit color and sleeps sprawled out with one arm behind her head. Kazuki rests with a book in his lap and keeps his round glasses on throughout. Maki curls up on her side with her arms in front. Her centered cape clasp lets her use whole drawings in both directions. Daisuke wears a short cape with a diamond clasp on his left and uses a spear for guards and thrusts. He shares the standard height and combat rules. The attack uses guard, strike and follow-through on the same timing as the other models. Front and side attacks share a drawing, with separate art for the back views. Gathering and eating or drinking share a three-quarter view. Walking, running and standing keep shoulder straps and sheathed swords on the wearer’s left. Tatsuya and Ryota’s diagonal poses use the corresponding front or rear torso with directional heads and legs. The rear stride mirrors only the legs. Combat and gathering use the original mirrored action art. The boots align to a fixed anchor, and frames are cached on demand. `face.ts` uses landmarks on the 512 × 600 avatar textures for expressions. All of this runs in the view layer.

`palette.ts` separates hair and cloth by color and by position within each original sprite, including the resting sheet and portrait. These masks preserve the source shading. If the drawings move within a cell, update the hairlines, eye positions and braid outlines there. `atlas.ts` caches the recolored sheets on demand and renders resting cells at 64 × 64 to match the standing art.

#### Adding a character

- Mark the character’s own left and right on the reference sheet. Record the weapon hand, scabbard hip, strap path, shoulder armor, pouches and any asymmetric hair accessories. A left shoulder appears on the viewer’s right from the front and on the viewer’s left from behind.
- Check the source drawings for swaps before wiring up the animation. Use separate views or layers for asymmetric details. Turn the legs independently when alternating steps. Hide gear that passes behind the body.
- Step through idle, every walk and run frame, and the return to idle in all eight directions. Check weapon and accessory placement at turns and when switching to action poses. Include the new design in the direction checks in `tests/character-art.test.ts` and verify a contrasting recolor on the map.
