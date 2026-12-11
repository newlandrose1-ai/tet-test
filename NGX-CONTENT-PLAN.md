# NGX content plan and ordnance roster (draft)

**Status:** Early planning notes only. NGX is at the start of design; this is not a final content list or final price assessment. No gameplay code changes are included here. Implementation remains deferred until the foundation gate is complete and Hamish has playtested it.

## Foundation decisions locked before NGX

Hamish approved these rules on 2026-12-12:

- **Avarice stays Pit-only.** Its mastery uses `pitScore`, and its score multiplier affects Pit score only. Standard missions do not progress Avarice or show post-mission scores. The Pit's existing rules remain unchanged.
- **Boss sigil tiers use lifetime boss defeats in standard play.** Tier 1 is available from the start, Tier 2 follows the second defeat of that sigil's boss, and Tier 3 follows the third. NG+ is not required. Migration preserves an already-earned Tier 3 sigil from an NG+ save.

The Android workflow produced a test APK and a release AAB, but device gameplay and Google Play purchase/restore validation on a configured test track remain outstanding. NGX access and gameplay stay deferred until those checks and Hamish's playtest are complete.

## Shared design requirements

- All NGX hazards, weather, enemies, UI accents, Sigils, and NGX ordnance listed below are intended for New Game Extra only.
- Effects must read clearly from the top-down camera and communicate danger in time for players to react.
- Reuse existing explosion, projectile, and status-effect systems where they fit.
- Give detonations, activations, and weather impacts clear audio cues.
- Leave balance open unless a value is explicitly marked as fixed below.

## NGX package and access model

- Initial package scope includes **two rigs**, **two ordnance offerings**, and the planned NGX features. Their identities and full details are still being designed.
- After purchase, all included NGX rigs, ordnance, and features are unlocked from the start. No NGX content is gated behind NGX progression.
- If a player taps or clicks NGX before owning it, prompt them to open the store and purchase it.
- After purchase, record ownership for the player's device and game profile. The NGX menu entry then becomes available to tap/click as an on/off mode toggle.
- The product's final scope and value are still in progress; assess the $5 price against the completed package rather than this early note set.

## Default-game ordnance roster changes

These are the current/default roster direction recorded alongside the NGX notes. Black Hole ordnance and Tesla Coil ordnance are to be removed from the game. This removal applies to the ordnance item; the separate NGX Tesla Coil environmental hazard remains in the hazard plan below.

### Micro Warhead / Split Warhead

A default-game ordnance variant pair. Names are recorded; behavior and tuning have not yet been specified.

### Flechette / Flechannon

A default-game variant pair replacing the existing Siege-like, near-slug projectile behavior. The intended direction is to keep the same projectile concept but reduce its range sharply and give it a very wide, short-range area of effect—a close-range wall of damage spreading forward and to the sides.

**Open design:** Define how Flechette differs from Flechannon while keeping the shared short-range, wide-area identity.

### Calamity / Incendiary Salvo

Two default-game variants.

**Calamity:** Rework it as a smart missile that targets the highest-tier or highest-health enemy. It detonates with a localized, small-radius but high-damage explosion, then releases cluster projectiles that automatically target nearby enemies. The primary target selection should favor the strongest eligible enemy.

**Incendiary Salvo:** Fires full-auto bursts of smart-tracking incendiary rockets. The stated pattern is three bursts of four rockets each. Tracking should be decent. Damage should be low to medium, clearing fodder readily.

**Fixed direction:** Incendiary Salvo uses three bursts of four rockets each.

**Open tuning:** Smart-target priority details, explosion and cluster damage/radii, salvo timing, rocket tracking, and exact damage values.

## NGX environmental hazards

### Fire Barrel

An explosive environmental object that detonates when destroyed by player or enemy fire. The blast deals moderate damage within a clear radius. After detonation, it leaves a ground-fire patch that deals light damage over time to tanks that remain inside.

The initial blast should be strong and easy to distinguish from normal debris. The lingering fire should use readable ground-level cues such as embers, heat distortion, and low flames. Its gameplay role is a classic “don’t stand there” hazard that also creates temporary area denial.

**Open tuning:** Blast radius and damage, fire-patch radius and damage, and patch duration.

### Tesla Coil — environmental hazard

This is a separate NGX environmental object, not the removed Tesla Coil ordnance. It detonates when destroyed and deals an initial area-of-effect hit to anything within the blast radius. From the centre, arcs then jump to up to **four nearby valid enemies**, prioritizing the closest targets.

The chain arcs should be clearly visible and feel snappy. The current damage suggestion is a solid burst with less residual or secondary damage than the Fire Barrel.

**Open tuning:** Initial and chain damage, radius, target eligibility, and arc timing. The four-target maximum is specified.

### Ammo Barrel

An unstable ammunition cache. When destroyed, it enters an active cook-off state for **exactly four seconds**. During that period, it rapidly fires high-damage projectiles outward in a random 360-degree pattern.

The pattern should feel chaotic but remain readable: avoid both perfect accuracy and uncontrolled projectile spam. The cook-off can punish a nearby player or devastate enemy groups when timed well. The barrel should visibly glow, spark, or vibrate before and during the barrage. When the four seconds end, it becomes inert debris or is fully destroyed.

**Fixed:** Active duration is four seconds.

**Open tuning:** Projectile damage, firing rate, spread/randomness, and final debris behavior.

## NGX weather events

### FlashStorm

A horizontal or vertical warning marker appears across the arena. Very shortly afterward, a fast-moving wall of fire tears through the map. The wall deals high damage to tanks caught in it and leaves a brief lingering damage zone behind.

The warning marker and moving wall should be clear from the top-down view. The fire should feel fast and threatening without making the telegraph unreadable.

**Open tuning:** Warning time, travel speed, damage, lingering-zone duration, and zone damage.

### Acid Rain

Acid Rain arrives in bursts. Each burst marks **three random points** on the map with large circular danger zones, then delivers quick but deadly acid rain effects in those areas.

Use clear visual and audio cues to distinguish the warning from the impact. The circles should communicate their large danger radius before the strike.

**Specified:** Three randomly selected locations per burst; large marked danger zones; quick, deadly strikes.

**Open tuning:** Warning time, exact radius, damage, strike duration, and burst spacing.

## NGX enemy roster additions

### Sidecar Tank — standard addition

A standard enemy tank with one sidecar. The sidecar automatically targets the player. It can be shot off and destroyed separately, while the main tank can also be defeated as a whole enemy.

**Open tuning:** Sidecar health, targeting and firing behavior, and how the main tank behaves after separation.

### Hulking Armored Sidecar Tank — larger variant

A much larger, hulking version of the sidecar enemy. It has one sidecar on each side, armor plating, and individually destructible weapons. Sidecars and weapons can be shot off separately. The whole enemy can still be defeated normally.

The larger unit has a small extra armor buffer that must be depleted before damage reaches its health. This is intended as the marquee version of the modular sidecar concept.

**Open tuning:** Armor-buffer size and recovery behavior, sidecar and weapon durability, and damage values.

### Flame-Tank Carrier

An enemy tank carries a large flame tank on its back and otherwise uses a standard enemy combat loop. On death, it explodes if either condition is met:

- The player dealt the final shot.
- By the time it dies, at least 50% of the damage it received was dealt to its large flame-tank overall HP pool.

The explosion and lingering fire patch damage **all tanks** in their area, including the player and other enemies. The explosion has a large radius and leaves a lingering fire patch for **four seconds**.

**Fixed:** Fire-patch duration is four seconds.

**Tuning by feel:** Set the explosion warning cue, radius, and damage, plus the fire-patch radius and damage. Keep the blast threatening and readable. Track cumulative damage applied to the overall HP pool for the 50% trigger.

### Buzz Saw

A clumsy, sputtering tank with a large saw mounted on its front. It hunts the player and commits to a charge after a readable wind-up. During the charge, it has light steering that lets it arc toward the player, but it can miss if the player is paying attention.

The charge hits anything in its path, including the player and other enemy tanks. It destroys fodder and deals moderate damage to mid- and heavy-tier enemies. After the charge, it sputters through a recovery before pursuing the player again. Its movement should remain clumsy rather than precise or perfectly homing.

**Open tuning:** Health, wind-up and recovery timing, charge speed, hit feedback, and balance. Tune the attack so an attentive player can dodge it while its collisions remain dangerous to every tank.

## NGX UI and presentation

### Border glow and screen-juice accents

Add a restrained visual treatment for a premium gloss, using border glow and screen-juice accents. It should be subtle but effective and must not obscure gameplay or important telegraphs.

Settings should let players switch or swap the style/variant and toggle the accents on or off.

**Open design:** Available variants, intensity levels, performance behavior, and any accessibility settings.

## NGX ordnance

### Repeater

A high-pierce, dual-fire heavy-cannon barrage. The described attack is a triple burst of three high-damage, high-precision projectiles. It should shred fodder and deal heavy damage to mid- and heavy-tier units. The intended result is that only bosses survive a full triple-burst contact.

**Open tuning:** Fire cadence, pierce behavior, exact damage, and how the nine-projectile barrage is distributed between the dual-fire barrels.

### Oxide Wardrum / Toxic Coating

The latest NGX roster note lists Oxide Wardrum and Toxic Coating as an ordnance pair/variant set.

**Oxide Wardrum:** Applies a large dose of radiation and acid damage, with matching effects across a vast area at low-to-mid range. It can erase battlefields, but also damages the player’s health by **20%**.

**Toxic Coating:** A flamethrower-like acid sweep over a short-to-mid range radius. It deals low-to-medium damage, applies a slowing effect, and leaves a lingering acid pool at projectile impact for **15 seconds**.

**Specified:** Toxic Coating pool duration is 15 seconds. Oxide Wardrum has a 20% player-health damage/cost as stated.

**Open clarification and tuning:** Confirm whether the 20% Oxide Wardrum health effect is self-damage or a health cost, and when it applies. Set ranges, radius, damage, slow strength/duration, and effect duration.

**Roster note:** The earlier Payload ordnance draft is omitted from this revised roster direction. Repeater is listed as one NGX ordnance, with Oxide Wardrum / Toxic Coating as the newly stated pair. Confirm whether Repeater itself has a second variant.

## NGX Sigils

### Onyx

- All damage sources life-steal a small portion of enemy health.
- Gadget cooldown is reduced by **15%**.

**Open tuning:** Exact life-steal fraction, eligible damage sources and enemies, and stacking rules.

### Ember

- Damage from all sources is increased by **10%**.
- Health is reduced by **10%**.

**Specified:** Both percentages.

### Vortex

- Dash distance is reduced by **20%**.
- Dash cooldown is reduced by **30%**.

**Specified:** Both percentages.

## Decisions and tuning still open

- Final damage, radius, timing, and visual intensity for most hazards and weather events.
- Exact cumulative-damage accounting for the Flame-Tank Carrier’s 50% overall-HP-pool trigger.
- Flame-Tank Carrier explosion warning, radius, and damage values; tune them by feel. The explosion and patch hit all tanks.
- How detachable sidecars and weapons behave after destruction.
- The difference between Flechette and Flechannon.
- The intended timing and targeting details for Calamity and Incendiary Salvo.
- Whether Repeater has a second variant.
- The exact scope of Oxide Wardrum’s 20% health effect.
- Onyx’s life-steal fraction and stacking rules.
- Interactions between new content, existing Sigils, and difficulty settings.

## Explicit removal distinction

Black Hole ordnance and Tesla Coil ordnance are being removed from the default game roster. The Tesla Coil environmental hazard remains a separate planned NGX object. This ordnance change is recorded here as design direction; no code change has been made in this document update.
