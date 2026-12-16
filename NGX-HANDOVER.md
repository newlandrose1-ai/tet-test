# New Game Extra (NGX) — full design and implementation handover

**Last reconciled:** 2026-12-17
**Purpose:** Single handover document for the currently recorded NGX package, gameplay concepts, implementation state, open decisions, and quality gates.

## Current state at a glance

NGX is still a planned premium content layer, not a released game mode. The only NGX gameplay code written so far is a **Fire Barrel prototype** on a pushed review branch. It has passed code-level checks and an earlier cloud-preview smoke, but remains unmerged and awaits Hamish’s playtest and review.

| State | Meaning |
|---|---|
| **Implemented in isolated worktree** | Code exists on pushed branch `ngx/fire-barrel`, based on latest upstream `75c8742`, but is not in the primary checkout or an installed build. |
| **Unbuilt — design recorded** | Requirements or concepts are written down; no feature implementation is present in the baseline. |
| **Unbuilt — early idea** | A concept has been discussed, but requirements remain too open for implementation. |
| **Unspecified** | The package mentions an item or rule, but identity or behavior has not been decided. |

**No NGX feature is integrated or released.** No NGX ownership, store flow, mode-selection UI, new boss zone, or NGX content roster has shipped. The Fire Barrel code does not include entitlement or payment logic.

## Repository and branch handover

- Latest upstream: `75c8742` (`origin/main`), four commits ahead of `51a5efa`. The primary `main` checkout has been fast-forwarded to `75c8742`, and `ngx/fire-barrel` has been rebased on that same upstream commit.
- The handover document is kept with the NGX review branch. It does not modify game code.
- Isolated worktree: `/home/ubuntu/tet-test-ngx-fire-barrel`, branch `ngx/fire-barrel`, based at `75c8742`.
- The Fire Barrel implementation, reconciled candidate list, and this handover are committed and pushed to `origin/ngx/fire-barrel`. No integration to `main` or deployment is recorded.
- The latest upstream history included `d067cd1`, `95a59d8`, `710583f`, and `75c8742`. These include a change disabling Sarge and Mastodon rigs for now.
- The temporary preview used for the cloud smoke check has been stopped. The temporary dependency symlink and static-export output were removed.
- Hamish said he would playtest on 2026-12-12. No playtest result is recorded in this handover context yet.

The canonical planning reference is `NGX-CONTENT-PLAN.md`. The isolated worktree’s `NGX-CANDIDATES-DEFERRED.md` is the reconciled candidate backlog and records the gate that no other NGX candidate should be implemented before the Fire Barrel review is cleared.

## Package and access model

**Status: Unbuilt — early package design.**

The early package direction is a premium NGX mode containing two rigs, two ordnance offerings, and the planned NGX gameplay features. The names and full designs of the two rigs are not specified. The final mapping of the ordnance roster to “two offerings” also needs confirmation.

The recorded access concept is:

- All included NGX rigs, ordnance, and features are unlocked immediately after purchase. NGX content is not gated behind NGX leveling.
- Selecting NGX while unowned should prompt the player to open the store.
- After purchase, ownership should be associated with the player’s device and game profile.
- The NGX menu entry should then act as an on/off mode toggle.
- An early note mentioned a $5 price. It is not a final price decision; value is to be assessed against the finished package.

**Not implemented:** store prompt, purchase/restore behavior, entitlement persistence, NGX menu toggle, ownership checks, or purchase validation. The Fire Barrel work intentionally does not touch this system.

## Environmental hazards

All hazards below are intended for NGX matches only. Except for the Fire Barrel prototype, they are unbuilt.

### Fire Barrel

**Status: Implemented and pushed on isolated review branch; awaiting Hamish’s playtest and review. Not integrated.**

A destructible environmental object detonates when destroyed by player or enemy fire. The explosion deals moderate area damage, then leaves a ground-fire patch that damages any tanks remaining in the zone. Its visual treatment uses orange hazard banding and a pulsing warning; the ground fire uses a separate glowing, pulsing area cue.

Starter values in the prototype are **provisional**:

| Tuning | Starter value |
|---|---:|
| Blast radius | 126 |
| Blast damage | 34 |
| Fire-patch radius | 108 |
| Fire-patch lifetime | 4 seconds |
| Damage tick interval | 0.5 seconds |
| Damage per tick | 4 |

The arena spawner adds one Fire Barrel when a match is explicitly set to NGX. STANDARD remains the default. The engine has a development-facing `setMatchMode('STANDARD' | 'NGX')` method, but no player-facing NGX launch flow or entitlement check.

**Recorded checks after rebasing on `75c8742`:** six focused tests cover the mode gate, exactly-once burst behavior, repeat-trigger resistance, in-zone living-tank selection, tick cadence, lifetime, and cleanup. The full suite passed 23/23 tests. TypeScript, production build, and Android static export passed. The visual/gameplay cloud smoke was performed on the earlier `51a5efa` base before rebasing; it confirmed one Fire Barrel in NGX and none in STANDARD, while ordinary barrels remained in STANDARD. It exercised destruction, a single burst and patch, repeated callbacks, damage to the player and two in-zone enemies, patch expiry, and warning/ground visuals. The smoke was not rerun after rebasing.

The preview smoke used a dev-only engine hook to position tanks and trigger/freeze effects. It is not device gameplay validation. Existing build notices were a missing `metadataBase` and Next.js headers not applying to static export.

### Tesla Coil — environmental hazard

**Status: Unbuilt — design recorded; blocked pending Fire Barrel checkpoint review.**

A destructible NGX object creates an initial area hit, then sends visible, snappy electrical arcs from the blast centre to up to **four** nearby valid enemies, prioritizing the closest. The intended initial burst is solid; secondary or residual damage should be slightly below Fire Barrel’s directionally intended damage.

**Open:** blast and chain damage, radii, target eligibility, arc timing, and exact visual/audio implementation. This is an environmental hazard, not the removed default-game Tesla Coil ordnance.

### Ammo Barrel

**Status: Unbuilt — design recorded; blocked pending Fire Barrel checkpoint review.**

On destruction, the unstable cache enters a cook-off and fires high-damage projectiles in a random 360-degree pattern for **exactly four seconds**. The pattern should feel chaotic but readable, not perfectly accurate and not uncontrolled spam. It can threaten the player or damage enemy groups. It should glow, spark, or vibrate before and during the barrage. When the cook-off ends, it becomes inert debris or is fully destroyed.

**Fixed:** four-second cook-off duration.
**Open:** damage, rate of fire, spread/randomness, warning cues, and debris result.

## NGX enemy roster

The original roster candidates below are unbuilt. The rare-enemy concepts added later are also unbuilt and have unresolved spawn details.

### Sidecar Tank

**Status: Unbuilt — design recorded.**

A standard new enemy tank rides with one sidecar. The sidecar automatically targets the player and can be shot off and destroyed independently. The main tank remains defeatable as a whole enemy.

**Open:** sidecar durability, targeting/firing behavior, and the main tank’s behavior after separation.

### Hulking Armored Sidecar Tank

**Status: Unbuilt — design recorded.**

A larger marquee variant has one sidecar on each side, armor plating, and a small extra armor buffer that must be depleted before health takes damage. Weapons and sidecars can be destroyed individually; the whole enemy remains defeatable normally.

**Open:** armor amount and recovery, sidecar/weapon durability, behavior after component loss, and damage balance.

### Flame-Tank Carrier

**Status: Unbuilt — design recorded.**

A tank carries a large flame tank on its back. On death, it explodes if the player delivered the final shot, or if the player dealt at least 50% of the damage received by death into the enemy’s overall HP pool. The explosion and lingering fire patch damage all tanks, including the player and other enemies. The patch lasts **four seconds**.

**Fixed:** four-second fire-patch duration and the stated final-hit / 50%-damage trigger direction.
**Open:** exact damage attribution/accounting, warning cue, explosion and patch radii, and damage values.

### Buzz Saw

**Status: Unbuilt — design recorded.**

A clumsy, sputtering tank with a large front-mounted saw. It winds up, charges toward the player with light steering, and can arc toward the player while remaining dodgeable. It collides with any tank in its path, including friendly enemy tanks. It destroys fodder and deals moderate damage to mid- and heavy-tier enemies, then sputters through a recovery before pursuing again.

**Open:** health, wind-up and recovery, speed, collision feedback, and balance.

### Rare Tooth hunters

**Status: Unbuilt — new design concept; spawn/collection rules need confirmation.**

The current concept adds four rare enemies that can appear during NGX deployments. Defeating the four rare enemies earns **four Teeth**. The Teeth together unlock access to the new boss encounter.

The recorded chance is **10% per deployment**, increased to **20% when playing the Pit**. Hamish described one spawn chance per deployment. Confirm whether this means one shared roll selecting at most one rare enemy, or a separate chance for each named enemy. Also confirm how already-earned Teeth affect future encounters and whether each enemy always awards its unique Tooth.

| Rare enemy | Current concept | Status |
|---|---|---|
| **Ichor** | Medium-sized, purple-themed tank. It teleports short distances to reposition, tries to avoid the player, and takes long-range shots using a purple artillery-style projectile. | Unbuilt; concept only. Teleport tells, cooldown, projectile tuning, and exact size/health are open. |
| **Red-Mast** | Artillery-sized melee tank. It spots the player, deploys a damage-blocking shield, and waits for the player to approach. A quick blade swipe punishes players who charge into it rather than waiting out the shield. | Unbuilt; concept only. Shield duration, swipe tell/reach, recovery, and counterplay windows are open. |
| **Vex** | Three fodder-sized enemies target and circle the player like sharks. They have overshields, fire in short spaced bursts, and deflect or absorb incoming shots to annoy and distract. | Unbuilt; concept only. Overshield behavior, group spacing, firing cadence, and shot-deflection limits are open. |
| **Sir Robokiller** | A tank that does not fire. When shot, it becomes aggressive but stays stationary while charging an expanding laser-style AoE aura that damages any tank in its path, including the player. The aura grows until the unit is killed. | Unbuilt; concept only. Charge telegraph, growth rate, radius cap, damage, and line-of-sight behavior are open. |

The four Teeth are a boss-unlock collection goal, not a general NGX progression system. The package concept otherwise makes included content available immediately after purchase.

## Boss encounter and Deploy-map zone

**Status: Unbuilt — concept established; encounter design and implementation remain open.**

Hamish’s current boss direction is a **blimp or aircraft** that bombards the arena, deploys fodder, and alternates its attacks. Its dedicated zone appears on the Deploy map for all players to see. The zone moves from locked to unlocked once the player has all four Teeth. NGX owners can select the boss zone after earning them.

The boss is **never invincible**. It can always take damage from the player. Landing is used to deploy fodder and change its attack pattern; it is not a vulnerability gate.

Three capture zones around the map activate three anti-air (AA) cannons:

- Each active cannon deals a steady amount of damage to the blimp’s armor.
- Each cannon can be captured, lost, and re-earned during the encounter.
- Three active cannons provide three times the effectiveness of one cannon.
- The player can still damage the boss with direct weapons when no cannons are active. Without AA support, the fight takes longer.

**Open:** boss name and silhouette, exact flight/landing schedule, bombing patterns, fodder types, cannon damage rate, capture/recapture rules, what lets a zone be lost, whether the AA attacks blimp armor continuously or on firing windows, and boss health/phase balance. The phrase “handyman’s” in Hamish’s last clarification appears to refer to the player’s direct damage, but confirm if it names a specific unit or attack.

The Deploy-map visibility and ownership rules are design requirements, not implemented UI. The AA capture contest is also design-only.

## NGX ordnance

These are unbuilt. The earlier Payload draft is omitted from the current roster direction.

### Repeater

A high-pierce, dual-fire heavy-cannon barrage. The described attack is a triple burst of three high-damage, high-precision projectiles. It should shred fodder and heavily damage mid- and heavy-tier enemies; the intended result is that only bosses survive a full triple-burst contact.

**Open:** cadence, pierce behavior, exact damage, distribution between the dual barrels, and whether Repeater has a second variant.

### Oxide Wardrum

A wide-area, low-to-mid-range ordnance attack applying substantial radiation and acid damage/effects. It can devastate groups but damages the player’s health by **20%**.

**Open:** whether 20% means self-damage or a health cost, when it applies, area/range, eligible targets, and effect tuning.

### Toxic Coating

A flamethrower-like acid sweep over short-to-mid range. It deals low-to-medium damage, slows targets, and leaves an acid pool at projectile impact for **15 seconds**.

**Fixed:** pool duration.
**Open:** range, damage, slow strength/duration, pool damage, and visual/audio effects.

The notes describe Oxide Wardrum and Toxic Coating as a pair/variant set. The early package note separately says “two ordnance offerings.” Confirm the final product mapping and whether Repeater has a paired variant.

## NGX Sigils

All are unbuilt. These are intended as NGX additions; exact interactions need testing against the existing Sigil system.

| Sigil | Recorded effect | Status and open details |
|---|---|---|
| **Onyx** | All damage sources life-steal a small portion of enemy health; gadget cooldown reduced by **15%**. | Unbuilt. Lifesteal fraction, eligible damage sources/enemies, stacking, and presentation are open. |
| **Ember** | Damage from all sources increased by **10%**; health reduced by **10%**. | Unbuilt. Percentages recorded; edge cases and interactions open. |
| **Vortex** | Dash distance reduced by **20%**; dash cooldown reduced by **30%**. | Unbuilt. Percentages recorded; edge cases and interactions open. |

## Weather events

All weather candidates are unbuilt and intended for NGX matches only.

### FlashStorm

A horizontal or vertical warning marker spans the arena. Shortly afterward, a fast wall of fire crosses the map. It deals high damage to tanks caught in it and leaves a brief damage zone behind.

**Open:** warning time, travel speed, damage, lingering-zone duration/damage, audio cues, and how often it can occur.

### Acid Rain

Each burst marks **three random map points** with large circular danger zones, then delivers quick but deadly acid strikes. The warning and impact should be visually and audibly distinct.

**Specified:** three random points per burst and large marked danger zones.
**Open:** warning time, radius, damage, strike duration, spacing between bursts, and audio/visual treatment.

## NGX presentation settings

**Status: Unbuilt — design recorded.**

Add subtle premium border glow and restrained screen-juice accents. They must not obscure gameplay, warnings, or accessibility needs. Settings should let players switch between styles/variants and turn the accents on or off.

**Open:** style variants, intensity controls, performance options, and accessibility settings.

## Adjacent roster plan that is not NGX content

These items appear in the same planning source, but they are **default-game ordnance changes**, not NGX features. Their code status is design-only in the planning notes; do not count them as implemented NGX work.

- Remove Black Hole ordnance and Tesla Coil ordnance from the default roster. This does not remove the separate NGX Tesla Coil environmental hazard.
- **Micro Warhead / Split Warhead:** names recorded; behavior and tuning unspecified.
- **Flechette / Flechannon:** short-range, wide-area forward and side damage, replacing the prior Siege-like near-slug behavior. The distinction between the two variants is open.
- **Calamity:** smart missile prioritizes the highest-tier/highest-health enemy, makes a small high-damage localized blast, then releases auto-targeting cluster projectiles.
- **Incendiary Salvo:** full-auto firing of three bursts of four smart-tracking incendiary rockets. Damage should be low-to-medium and effective against fodder.

## Foundation constraints around NGX

These existing project rules remain in force and should not be changed as part of NGX content work:

- Preserve The Pit and its existing logic unless there is a very strong reason to change it.
- NGX is an extra content layer; it is not New Game Plus and must not replace or degrade standard play.
- Keep the profile focused on lifetime kills, favorite Rig, favorite ordnance, favorite Gadget, and a player Level derived from lifetime playtime. Favorites should not show per-item counts; favorite ordnance should use ordnance kills, not shots fired.
- Golden Stars and post-mission score/rating presentation were to be removed while preserving non-star currencies, unlocks, paid entitlements, boss sigils, and BASELINE.
- Existing boss-sigil Tier 2/3 progression is based on lifetime boss defeats in standard play. NG+ is not required, and a previously earned Tier 3 sigil must survive migration.
- Sarge/Mastodon device playability and the single-bundle Google Play purchase/restore flow remain separate validation work. The configured test-track and physical-device checks have not been recorded as passed.

The earlier baseline `51a5efa` passed tests, TypeScript, production build, and Android static export in a stability check. The NGX review branch is based on current upstream `75c8742` and passed those automated/build checks after rebasing. Android static export alone does not validate physical-device gameplay or purchase/restore behavior.

## Open decisions before broader implementation

1. Hamish’s Fire Barrel playtest result and explicit review clearance.
2. Whether to proceed next with Tesla Coil or Ammo Barrel after the Fire Barrel gate.
3. Rare-enemy spawn interpretation: one shared 10%/20% roll per deployment or per enemy; how selection favors missing Teeth; duplicate reward behavior; persistence of collected Teeth.
4. Boss title, detailed phase schedule, bombing/fodder patterns, AA capture/loss rules, cannon damage, and balance.
5. Names and designs for the two NGX rigs, plus final mapping of the two ordnance offerings.
6. Repeater variant status; Oxide Wardrum’s 20% health semantics; detailed Onyx behavior; candidate-by-candidate balance and accessibility requirements.
7. Store prompt, purchase/restore, entitlement ownership scope, and NGX mode-selection flow. Validate these on the configured Play test track and a physical device before claiming purchase readiness.
8. Timing and dependency of wider NGX release relative to the outstanding Sarge/Mastodon and Play purchase/restore validation.

## Brainstorm ideas not adopted into the NGX plan

The following assistant brainstorms were not confirmed as planned features and should not be treated as backlog commitments: Scrapfall, Siege Beacon, Blackout Pulse, and Breach Charge. Earlier alternative boss pitches such as Crown Engine, Redline Colossus, Glasshouse, and Last Foundry were superseded by Hamish’s current blimp/aircraft direction. They remain discarded/optional inspiration unless Hamish explicitly revisits them.

## Implementation and release guardrails

- Implement planned NGX content in isolated stages with a quality checkpoint chosen before each next feature.
- The authorized first gameplay slice was Fire Barrel only. Keep it isolated until Hamish reviews it.
- Before Tesla Coil or Ammo Barrel, verify destruction trigger, exactly-once burst, lingering damage/timing, cleanup, any tank in the zone, NGX-only spawn, and absence in STANDARD.
- Run automated tests, TypeScript, production build, Android static export, and a focused visual/gameplay smoke check at the relevant checkpoint.
- Keep provisional balance values named and clearly marked provisional.
- Do not change The Pit, payment/entitlement flow, unrelated hazards, or other enemy/content systems within a narrow NGX feature slice.
- Do not commit, push, or deploy until Hamish explicitly requests integration or release.

## Source documents and status basis

- Primary planning source: `NGX-CONTENT-PLAN.md`.
- Reconciled deferred candidate backlog: `/home/ubuntu/tet-test-ngx-fire-barrel/NGX-CANDIDATES-DEFERRED.md` on branch `ngx/fire-barrel`.
- Fire Barrel implementation: `app/game/fire-barrel.ts`, `app/game/fire-barrel.test.ts`, `app/game/game-engine.ts`, `app/game/renderer.ts`, `app/game/types.ts`, and `app/game/env-theme.ts` on the isolated worktree.
- Status reflects repository and conversation state checked on 2026-12-17. Hamish’s Fire Barrel playtest result remains pending. The pushed review branch is not a Play Store or device release.
