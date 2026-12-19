# How characters make decisions

A character can win a fight and immediately run away. Winning increases combat experience, but being attacked also creates fear, evidence against the attacker and a memory of danger at the scene. The next decision weighs all of those effects against hunger, thirst, injury and other priorities. The win counter itself has no influence.

This guide describes the default rules. Values in formulas run from 0 to 1 unless stated otherwise. A change of 0.10 means ten percentage points. One tick lasts 0.1 simulation seconds.

## Where to see a decision

Pause, select a character and open **Decisions**. In compact follow, select **Show details** (outward arrows) first. The first row is the chosen plan. Compare it with the alternatives, then use **Social** to check what that character believes about the people involved. Press the period key to advance one tick.

| View | What it tells you |
| --- | --- |
| Overview | Current needs, fear, discomfort, personality changes since birth, strength, combat experience, wins and kills |
| Decisions | Most recent evaluation tick, best target for each action and resource, score breakdown, remembered places and food prospects |
| Social | Partners, recent victimization, trust, affinity, familiarity, personal fear, first-hand evidence and warnings |
| History | Up to 40 recent personal events. Activity marks private collection, consumption and rest |
| Statistics → Survival & combat | Wins, kills and survival outcomes, including people who died |
| Event log → Download TXT | Matching public events for the run. Clear filters first for the full log. Search for `warned`, a name or an ID such as `#12` to trace a particular encounter. |

Each new evaluation replaces the previous scores. The event export preserves outcomes and reported learning events, but omits past rankings and private actions. Export before restarting or reloading. A world number repeats the initial population and environment. Fresh randomness starts with the first decision, so a restart can produce a different history.

## How an action wins

The [engine](../src/sim/engine.ts) updates needs and gives the [chooser](../src/sim/utility.ts) the character's own state, local observations and memories. The chooser scores available plans, often separately for each person or resource. The highest score wins. Scores can exceed 1 and do not represent probabilities.

```text
score = max(0, base motivation − destination risk + inertia + random bonus)
```

- **Base motivation** depends on the action. For example, a search considers current need, supplies, estimated travel time and expected depletion. A hungry character might eat, search, ask for food or try to steal it.
- **Destination risk** subtracts up to `0.32 × carefulness` for a targeted plan. The strongest nearby danger memory determines risk. Its influence fades over time and falls to zero at 140 world units. Carefulness also affects which destinations are considered.
- **Inertia** adds 0.09 while moving if the action and other person's ID match the previous plan. A continuing food or water search also gets 0.20 in its base score.
- **Random bonus** adds a fresh draw from 0 up to, but excluding, 0.096 per option. Close decisions can go either way.

The default decision interval is eight ticks. A moving plan with a destination normally lasts at least 13 ticks, flight 17 and rest 24. Other plans have a four-tick minimum. Both the interval and the minimum must elapse for routine reconsideration. Finishing an action, losing sight of a target or being attacked can trigger an earlier decision.

## Fear, discomfort and danger

| Signal | What changes it | What it changes |
| --- | --- | --- |
| General fear | Combat raises it for both participants. Aggressive characters gain less and recover faster. | Encourages flight, discourages attack, defense and social contact, reduces combat power and willingness to assist |
| Fear of a person | The target of a strike gains 0.36 toward the striker. The striker gains 0.06 toward the target. Successful social contact reduces it. | Encourages flight from that person and reduces social interest in them |
| Reputation for aggression | Seeing an initiating attack or hearing a credible warning | Encourages flight, reduces cooperation and weakens the pull to regroup with that person |
| Danger at a place | Seeing hostile intent, fighting there or receiving a location warning | Changes travel destinations and can make avoiding the area an option |
| Recent victimization | Each initiating attack received adds 0.42, even if the victim wins | Makes strong, healthy potential partners more attractive, especially when alone |
| Discomfort | Losing adds 0.32. Sanctuary expulsion adds 0.58 by default. | Encourages rest, shelter, exploration, avoiding danger and leaving partnerships |

Each combat exchange raises general fear by `0.12 × (1 − 0.74 × aggression)` for the character striking and `0.34 × (1 − 0.74 × aggression)` for the target. These roles switch on a counterattack. Fear falls by `0.011 + 0.023 × aggression` per second. Discomfort falls by 0.008 per second, so it takes 40 seconds to shed the discomfort from one loss if nothing else happens.

General fear above 85% interrupts regrouping and joint foraging. Discomfort has no direct combat penalty. Each ten percentage points of discomfort add 0.031 to the drive for recovery, 0.023 to exploration, 0.030 to avoiding a dangerous area and 0.018 to leaving a partnership.

## Personality and learning

The [starting world](../src/sim/world.ts) assigns seven independent traits. Names, sex, appearance and weapons have no effect on decisions.

| Trait | Effect of a higher value | Events that usually change it |
| --- | --- | --- |
| Aggression | More attacks, theft and counterattacks, faster fear recovery, less willingness to partner | Winning an initiated attack or robbery raises it. Sanctuary punishment lowers it. |
| Carefulness | Greater sensitivity to dangerous places, stronger opponents, hostile reputations and visible backup | Losing a fight raises it. |
| Curiosity | More exploration, preference for unfamiliar ground and interest in strangers | Discovering a new resource or shelter while exploring raises it. |
| Sociability | More interest in contact, cooperation and traveling together | Successful exchanges raise it. Rejection and betrayal lower it. |
| Generosity | More offers of supplies and a greater chance of granting requests | Giving resources voluntarily raises it. |
| Loyalty | More regrouping, joint searches, food deliveries and combat assistance, less incentive to betray or leave | Successful social interactions while partnered can raise it. |
| Adaptability | Larger learning adjustments and stronger learned aversion to sanctuary violations | Remains fixed throughout life. |

Aggression has a nonlinear effect. It adds `0.53 × aggression²` to attack and robbery motivation. Raising aggression from 80% to 100% adds 0.191 to that score, compared with 0.021 for a rise from 0% to 20%. High aggression also reduces willingness to form a partnership on both sides through a cubic term.

[Learning](../src/sim/model.ts) scales each adjustment by the configured learning multiplier, adaptability, the current trait and a random factor that can occasionally reverse the direction. Each adjustment is capped at 2.5 percentage points. A **Learning** event appears after a net change of at least five points since the last report. Smaller changes are visible in Overview.

## What characters know about each other

[Perception](../src/sim/perception.ts) exposes a visible person's position, strength, health, energy, food and water levels, inventory, sanctuary status, hostile intent and intended victim. Characters can recognize nearby eligible allies of a target. Visible partners also reveal their current task and destination.

Other people's personality, general fear, private opinions, combat experience, wins and kills stay hidden. A character can underestimate an experienced opponent. A missing partner's last sighting can guide regrouping for about 46 seconds. Characters cannot track an absent partner's live position.

Relationships are directional. Trust starts at 0.38. Affinity ranges from −1 to 1. Familiarity and personal fear start at zero. Over time, trust drifts toward its starting value and the other three fade toward zero.

```text
bond = 0.55 × trust + 0.30 × affinity + 0.15 × familiarity
```

A stronger bond generally favors cooperation and discourages aggression. A proposal can win the initiator's decision and still be refused. [Social interactions](../src/sim/social.ts) account for the other person's needs, willingness and beliefs. A recent victim may seek a protector, but the incentive shrinks as they acquire partners.

### How a warning spreads

1. An initiating attack or robbery adds 0.55 to the victim's evidence against the aggressor and 0.34 for each bystander who sees both people. A counterattack creates no such evidence against the defender.
2. A witness can pass on a warning. The listener weights it by `0.13 + 0.62 × trust + 0.22 × familiarity` toward the speaker. Only first-hand evidence can generate these warnings.
3. The listener uses the stronger of personal evidence and a received warning. Repetition cannot stack the same story. Both fade with a half-life of about 250 seconds.
4. Once the person is visible, perceived danger above 0.12 can make fleeing an option even when they are peaceful. The percentages in Social measure evidence strength, not the chance of a future attack.

Ordinary reports can separately influence trust, affinity and personal fear. Characters also exchange food locations, productive areas and danger locations. There is no shared global reputation.

## Strength, combat experience and outcomes

### Deciding whether to fight

The character compares visible condition and strength with their own. Each difference below is self minus opponent.

```text
perceived advantage = strength difference
                    + 0.60 × health difference
                    + 0.30 × energy difference
                    + 0.45 × own combat experience
```

Attack and robbery gain `0.19 × advantage`. Hunger, proximity and aggression can raise their scores. Fear, carefulness, strong bonds, visible backup and sanctuary rules discourage them. Desperation gives stealing food an extra incentive when the character has none stored.

**Defend** becomes available against a visible recent attacker during a 26-tick alarm. Its base score is `1.13 + 0.30 × advantage + 0.21 × aggression − 0.30 × general fear`. **Flee** gains from immediate threat, proximity, both kinds of fear, perceived disadvantage and reputation. A counterattack also targets the location of a recent fight, which can incur a risk penalty. These effects help explain why even a winner may run.

### Resolving a fight

[Combat](../src/sim/combat.ts) deducts 0.12 energy and applies fear to both fighters before comparing their power. Each side uses its own actual experience.

```text
power = 0.23 + 0.38 × strength + 0.33 × experience
      + 0.25 × health + 0.19 × energy − 0.22 × fear
      + allied assistance + random variation
```

Willing nearby allies can contribute up to 0.52 total per side. Their loyalty, trust and fear influence whether they help. Default random variation is up to ±0.18 per side. Strength also increases damage inflicted. Both fighters can be injured, and even a winner can die.

If either participant is inside the sanctuary, an initiating attack causes expulsion, loss of carried supplies, discomfort and a learned aversion to repeating the violation. A defensive counter there causes no damage or punishment.

### What winning and losing teach

Strength stays fixed. Combat experience starts between 0% and 12%. Every win closes 5.5% of the remaining gap to maximum experience. A loss does not remove experience.

```text
new experience = experience + 0.055 × (1 − experience)
```

| Wins starting at 5% experience | 0 | 1 | 5 | 10 | 20 | 50 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Experience, rounded | 5% | 10% | 28% | 46% | 69% | 94% |

Wins and kills are statistics. There is no dedicated loss counter, streak bonus, confidence score or record of which opponent a character has defeated. Lasting effects come through experience, injury, discomfort, learning and memories of conflict. Winning as the target grants experience without the aggression adjustment awarded to a successful initiator.

## Observations from simulation runs

Each sample used the default settings for worlds 48291 through 48300, one run per world, 2,400 ticks each. The table counts the victim's chosen action on the tick immediately after an initiating strike. It excludes cases without a next-tick decision. These are observations from two samples, not fixed probabilities or a controlled comparison of versions.

| First response | Earlier seeded runs (`2a95435`) | Fresh randomness (`0f0fdcb`) |
| --- | ---: | ---: |
| Flee | 198 | 194 |
| Search for food | 14 | 15 |
| Search for water | 10 | 9 |
| Seek shelter | 2 | 1 |
| Collect or consume | 3 | 1 |
| Defend | 1 | 0 |
| **Immediate decisions** | **228 of 236 attacks** | **220 of 228 attacks** |

In the fresh sample, eight victims died before the next decision. Among the 29 victims who won and made a next-tick decision, 26 fled. The earlier sample saw 19 of 21 do so.

### Three examples from the earlier world 48291

- **Kazuki, tick 105.** Kotone attacked and lost. Kazuki scored fleeing at 1.617 and defending at 1.070. Removing only his fear of Kotone still left flight ahead at 1.437.
- **Yumi, tick 431.** At 52% discomfort, seeking shelter scored 0.947 against 0.879 for flight. With discomfort set to zero, shelter fell to 0.786 and flight won.
- **Hikari, tick 547.** Yumi warned her about Mayu one tick earlier. That warning made flight available and it won. Removing the warning left shelter as the highest-scoring action.

These examples held the other inputs and random draws for each option fixed for a single decision. They do not predict how an entire run would unfold after a change.
