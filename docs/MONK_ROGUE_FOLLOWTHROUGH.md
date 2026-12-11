# Monk and Rogue follow-through

This patch follows the live review of Flowguard and the Rogue subclass visuals.

- **Monk · Flowing Water identity.** Check every spender with Flow and movement
  input, then repeat while stationary. The palm, kick and punch releases should
  follow the moving rig and each impact should read at the actual delivery point.
- **Rogue · Assassin.** Coated Blade and One with Shadow's Shadowstep each arm
  a coating. One eligible hit can apply both, and poison left by Vial can tick
  alongside them. Reapplying the same coating respects the stronger active
  application. Field residue keeps the strongest field rate per caster and the
  existing three-target limit. Ordinary Deadly Poison and Envenomed Blades
  retain the base Vial and Backstab tells.
- **Rogue · Shadow Reprise identity.** The return reaches 120u beyond the
  outgoing blink's reach. The prepared hit still opens a two-second return window
  and the existing movement and control restrictions still apply.
- **Rogue · Arcane Trickster.** Compare Echoing Cut with ordinary Mirror Cut,
  then compare shields from the subclass skill and grand identity. Check
  Ensnaring Strike on a boss and a summon. The web follows the rooted target.
  Freeze scales over the rendered body with translucent facets and moving glints.
  The shield moves with the Rogue’s offhand across Shield Spell, Double Deception
  and Sleight of Time.

[Flowing Death Touch and freeze on the Lich](images/monk-flowing-death-touch-freeze.png) ·
[Echoing Cut and paired damage numbers](images/rogue-echoing-cut-followthrough-phone.png) ·
[Living Snare on a rooted Lich](images/rogue-living-snare-followthrough-phone.png) ·
[Double Deception with both shield charges](images/rogue-double-deception-followthrough-phone.png)

The Rogue identity text names the affected abilities and their bonuses. Future
reviews should trace concurrent bonuses through one build, read the actual
numbers in the resolved skills, and check variant art from both direct casts and
upgrades.

Next is the Bard specials pass, followed by Valor and Whispers coverage and
the [encounter and arena revamp](BOSS_AND_ENCOUNTER_REVAMP.md).

## Second playtest follow-up

- Shadow Reprise now allows **300u beyond the outgoing Shadowstep range**. A
  prepared hit still opens a two-second return window.
- Each active poison adds one green pip to the victim. Poison ticks use green
  text and the same spacing as simultaneous direct hits and echoes, including
  hits received in separate network batches.
- Flowing Water keeps the art and body on the same buffered path in co-op.
  Walking prediction yields during the ability glide. The active attack uses
  a material layer, with the solid local direction preview limited to setup.
- Freeze uses a translucent frost texture sized to the target, animated frost
  highlights and drifting vapor for the duration of the status.

[Wave Palm in motion, slowed to half speed](images/monk-flowing-wave-motion.gif) ·
[Textured freeze on the Lich](images/monk-textured-freeze.png) ·
[Three poison ticks shown separately](images/rogue-stacked-poison-ticks.png)
