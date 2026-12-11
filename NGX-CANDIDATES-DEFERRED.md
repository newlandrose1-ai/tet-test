# Deferred NGX Candidates — Notes Only

**Status:** Deferred. Do not implement or begin NGX content planning until the revised foundation gate is complete and Hamish has playtested the foundation. These notes capture candidate ideas only; they are not approved balance specifications.

## Environmental Hazards

### Fire Barrel
- Explodes when destroyed by player or enemy fire.
- Immediate moderate-damage area explosion with a clear radius.
- Leaves a lingering ground-fire patch that deals light damage over time to tanks inside it.
- Visual read: strong initial blast followed by persistent burning ground, embers, heat distortion, and low flames; visually distinct from ordinary debris.
- Role: readable “don’t stand there” temporary area denial.

### Tesla Coil
- Detonates when destroyed and deals an initial area hit.
- Sends chain arcs from the blast centre to up to four nearby valid enemies, prioritizing the closest targets.
- Arcs should be clearly visible and snappy.
- Directional damage intent: solid burst damage, with residual/secondary damage slightly below Fire Barrel; exact values remain open.
- Role: satisfying chain reaction that rewards destroying it near enemy groups.

### Ammo Barrel
- On destruction, enters an active cook-off state for exactly four seconds.
- Rapidly fires high-damage projectiles outward in a random 360-degree pattern during that state.
- Pattern should be chaotic but readable: not perfectly accurate and not uncontrolled spam.
- Can threaten a nearby player or devastate enemy groups if timed well.
- Visual read: glowing, sparking, or vibrating before/during the barrage.
- After four seconds, becomes inert debris or is fully destroyed.

## Enemy Roster Concept

### Standard Sidecar Tank
- A tank rides with one sidecar.
- The sidecar automatically targets the player.
- The sidecar can be shot off and destroyed independently; the main tank can also be destroyed as a whole enemy.
- Candidate standard addition to the new roster.

### Hulking Armored Sidecar Tank
- Much larger variant with one sidecar on each side.
- Has armor plating and a small additional armor buffer that must be depleted before health takes damage.
- Individual weapons can be shot off/destroyed separately; the full enemy remains defeatable normally.
- Candidate marquee/stand-out variant.
- Health, armor, weapon behavior, targeting, and balance remain open.

### Flame-Tank Enemy
- A tank carries a flame tank on its back.
- On death, it explodes if either the final killing shot was dealt to the tank or the player dealt at least 50% of its total lifetime damage/health. Clarify damage attribution and the 50% denominator during later design.
- The explosion has a large radius and leaves a lingering fire patch for exactly four seconds.
- Explosion damage, radius, and fire-patch damage/tuning remain open for later design and playtesting.

### Buzz Saw
- A tank with a large saw mounted on its front blindly charges toward the player tank.
- It destroys or deals high damage to tanks in its path, including other enemy units. It will collide with or damage friendly enemies if that gives it a shot at the player.
- Its movement and personality should feel clumsy and sputtering, not precise or tactical.
- Health, charge speed, damage, targeting, and balance remain open for later design and playtesting.

## Sigils

### Onyx
- All damage sources life-steal a small portion of enemy health.
- Gadget cooldown is reduced by 15%.
- Lifesteal fraction, eligible damage sources and enemies, stacking rules, and UI/visual/audio treatment remain open for later design and balance.

### Ember
- Damage from all sources is increased by 10%.
- Health is reduced by 10%.
- Further implementation details and interactions remain open for later design and balance.

### Vortex
- Dash distance is reduced by 20%.
- Dash cooldown is reduced by 30%.
- Further implementation details and interactions remain open for later design and balance.

## Premium Visual Accents

- Subtle premium-gloss treatment using border glow and restrained screen-juice accents.
- Enhance NGX presentation without becoming visually noisy or obscuring gameplay/readability.
- Include Settings controls to switch/swap style or variant and toggle accents on/off.
- Exact styles, intensity, performance and accessibility options remain open for later design and testing.

## Weather Additions

### FlashStorm
- Telegraph a horizontal or vertical warning marker spanning the arena/map.
- Shortly after the warning, a fast-moving wall of fire crosses the arena.
- Leaves a brief lingering damage zone in its wake.
- Being caught in the moving wall should deal high damage.
- Keep warning clear and the wall fast, threatening, and readable from the top-down view.

### Acid Rain
- Arrives in bursts with sudden, clearly marked circular danger zones.
- Marks three random map points per burst; circles communicate a large danger radius before impact.
- VFX/SFX should be quick but deadly, with strong telegraph-to-impact readability.
- Telegraph timing, damage, zone duration, and audiovisual tuning remain open.

## Shared Constraints

- All listed candidates are for New Game X matches only.
- Reuse existing explosion, projectile, status-effect, audio, and visual systems where suitable.
- Exact damage, radii, projectile rates, durations, telegraph timings, and other balance values are intentionally not fixed here.
- Do not implement any item until the revised foundation gate passes and Hamish has completed the foundation playtest.
