# Moonbase: game rules

These rules are also in the game: click **Help** at the top right.

## Goal
Make the colony progress. You run a lunar base: house your colonists, power the
base, give the colonists work, let the population grow and use the taxes they
pay to build more and bigger buildings. The colony must grow, but never faster
than you can house it and give it work: if it gets too crowded, or too many
colonists are out of work, the game is over.

## Starting the game
A new game starts on **1 January 2050** with:

- **5,000 credits**;
- **100 colonists**;
- at the center of the map, three buildings:
  - a **Medium Residential**, with room for exactly 100 colonists (it uses 100 kW);
  - a **Medium Commercial**, with 100 jobs (it uses 100 kW);
  - a **Large Solar Generator**, a little apart, producing 1,000 kW: plenty of
    spare power for the first new buildings.

  Medium buildings take 2x2 tiles and large ones 4x4 (see "Building").

## Time
- The game calendar has **12 months of 30 days** each.
- Time runs on its own, one day at a time. The speed selector at the top right
  sets how long a day lasts:

  | Speed | Button | One day lasts |
  |---|---|---|
  | Pause | ❚❚ | time stands still |
  | Normal | ▶ | 5 seconds |
  | Fast | ▶▶ | 2.5 seconds |
  | Max | ▶▶▶ | 1 second |

- The current date is shown next to the speed selector.

## Taxes
Taxes are the colony's income.

- At the end of every month, each colonist pays **0.1 credits**.
- The total is **rounded down** to a whole number: credits never have decimals.
- A message at the top of the screen shows how much was collected.

| Colonists | Taxes per month |
|---:|---:|
| 9 | 0 |
| 100 | 10 |
| 255 | 25 |
| 1,000 | 100 |

The more colonists you have, the more you earn. A bigger population is how the
colony pays for its own growth.

## Population and housing
### Growth
- The population grows by itself, by about **1% a month**.
- Births are random and are checked every day: each colonist has a 1-in-3,000
  chance each day (1% spread over the 30 days of the month) of bringing a new
  colonist. Over a month this averages 1% of the population, but some months
  have more births and some have fewer.
- With 100 colonists you get about one new colonist a month; with 1,000, about
  ten.

### Housing
Every residence houses a fixed number of colonists, and uses power:

| Building | Cost | Houses | Uses |
|---|---:|---:|---:|
| Small Residential | 10 credits | 20 colonists | 20 kW |
| Medium Residential | 100 credits | 100 colonists | 100 kW |
| Large Residential | 500 credits | 1,000 colonists | 1,000 kW |

The housing capacity of the base is the sum of the places of all its residences.

### Overcrowding
The population does **not** stop growing when the residences are full.

- When there are more colonists than places, the base is **overcrowded**: the
  **colony triangle** in the bottom-right corner gets a **red border** and the
  number of colonists turns red.
- Click the colony triangle to open the **colony status**: it tells you
  what is wrong and what to build (see "Colony status" below).

### Game over: overpopulation
If the colonists reach **30% more than the available places**, life support
can't cope, the colony is evacuated and **the game is over**.

| Places | Overcrowded from | Game over at |
|---:|---:|---:|
| 100 | 101 colonists | 130 colonists |
| 120 | 121 colonists | 156 colonists |
| 1,100 | 1,101 colonists | 1,430 colonists |

The game stops and shows an "Overpopulation" message. Click it (or press Enter,
Space or Esc) to start a new game.

Build ahead of the growth: each new residence immediately adds its places and
moves the limit further away.

## Power
Residences and commercial units use power; **solar generators** produce it.

| Building | Cost | Produces |
|---|---:|---:|
| Small Solar Generator | 10 credits | 20 kW |
| Medium Solar Generator | 100 credits | 100 kW |
| Large Solar Generator | 500 credits | 1,000 kW |

- The colony triangle (bottom right) shows the **power consumption** of the base.
- If the buildings use more power than the generators produce, there is a
  **power shortage**: the colony triangle gets a **red border** and the power
  consumption turns red. Build solar generators.
- During a power shortage some residences and commercial units are
  **disconnected** from the grid: just enough of them that the buildings still
  connected use no more power than the generators produce. If the shortage comes
  from a building you just built, that building is the first to be disconnected;
  any others needed are chosen at random. A new building that was disconnected
  is also the last to be reconnected. Disconnected buildings
  look dark, with every light off. When you build new generators they are
  reconnected, as far as the spare power allows. The full-screen colony status
  shows how many buildings are disconnected.
- Every residence and commercial unit uses as many kW as its size figure
  (20, 100 or 1,000): keep an eye on the power consumption as you build.

### Damage from power cuts
A building left without power can break down.

- Every disconnected building has a **1 in 10 chance per month** of being
  **damaged** (the chance is spread evenly over the days of the month). You are
  warned with a red message; the damaged building shows cracks, scorch marks and
  holes, and stays dark.
- A damaged building is **repaired as soon as it gets power back**: build solar
  generators. When power becomes available, damaged buildings are reconnected
  before the others.
- A damaged building is **out of use**: its housing places and jobs no longer
  count (its colonists are left without a home or a job), while it still needs
  its power to be repaired. Damage can therefore cause overcrowding or
  unemployment, and even end the game.
- If it is not repaired within **3 months**, it **explodes**: 0 to 100 colonists
  (at random) die, and its housing places, jobs and power use are lost.
- An exploded building leaves **ruins** that still take its tiles: demolish them
  (Build → Demolish) to free the tiles. Demolishing a damaged building also
  prevents the explosion.
- While a building is damaged, the colony triangle shows a red border and
  "⚠ N damaged"; the colony status lists every damaged building with the days
  left before it explodes.

## Colony ships
During the **first 100 years** of the base (2050 to 2149), a ship brings new
colonists from Earth **every year**.

- On **1 January** you are told when this year's ship will land (any day from
  1 March to 30 December) and how many colonists it carries. That depends on the
  colony at that moment:

| Colonists on 1 January | Colonists on the ship |
|---|---:|
| fewer than 500 | 500 |
| 500 to 4,999 | 1,000 |
| 5,000 to 10,000 | 5,000 |
| more than 10,000 | 10,000 |

- On the landing date a message tells you the ship has arrived, and its
  colonists join the base at once. Prepare housing and jobs before then: the new
  colonists count for overcrowding and unemployment like everyone else.
- The full-screen colony status shows the next ship under **Housing**.

## Meteorites
The Moon has no atmosphere to stop them.

- Every day there is a **1% chance** that a meteorite hits the base, on a random
  tile of the map.
- One time in 20 it is a **meteor shower** instead: **5 to 20 meteorites** fall
  the same day, each on its own random tile (the same rules apply to each).
- It leaves a **crater** on the tile it hits. Craters are only scars in the
  regolith: you can build on them, and they show again if the building is
  demolished.
- On free ground it does no other harm. On a building it **destroys it whole**, all its
  tiles, leaving **ruins** (demolish them to free the tiles): its housing places,
  jobs, power produced or used are lost.
- A meteorite on a **residence** or a **commercial unit** kills up to **50
  colonists** (at random). Losing a solar generator may cause a power shortage.
- A message tells you what it destroyed and where, or that no buildings were hit.
  For a meteor shower, one message tells you how many meteorites fell, what they
  destroyed (or how many buildings, when more than three) and how many colonists died.

## Jobs
**Commercial units** give jobs to the colonists.

| Building | Cost | Jobs | Uses |
|---|---:|---:|---:|
| Small Commercial | 10 credits | 20 | 20 kW |
| Medium Commercial | 100 credits | 100 | 100 kW |
| Large Commercial | 500 credits | 1,000 | 1,000 kW |

- If there are jobs for **less than 60% of the colonists**, the colony
  triangle shows a **warning**: a **yellow border** and the line
  "⚠ Jobs below 60%". Build commercial units.

### Game over: unemployment
If there are jobs for **less than half of the colonists** (50%), the economy
collapses, the colony is abandoned and **the game is over**.

| Jobs | Warning from | Game over at |
|---:|---:|---:|
| 100 | 167 colonists | 201 colonists |
| 1,100 | 1,834 colonists | 2,201 colonists |

The game stops and shows an "Unemployment" message. Click it (or press Enter,
Space or Esc) to start a new game. The population keeps growing: add commercial
units as you add residences.

## Colony status
The **colony triangle** in the bottom-right corner always shows the colonists
and the power consumption. Click anywhere on it to open a full-screen page with
the state of the colony. It has four sections, each marked **OK**, **WARNING** (yellow) or
**ALARM** (red):

- **Housing:** colonists, housing places, and how many colonists would end the game.
- **Power:** power produced and used, buildings disconnected.
- **Damage:** buildings damaged by power cuts, with the days left before each one
  explodes, and the ruins on the map.
- **Jobs:** jobs, colonists, and the share of colonists that ends the game.

When something is wrong, the section explains why and what to build. Click the
colony triangle again or press Esc to close it.

The colony triangle shows the worst problem: a **red** border for an alarm
(overcrowding, power shortage, damaged buildings), a **yellow** one for a warning (jobs below 60%).

## Building
1. Click **Build** at the top right. The building catalog opens, divided into
   **Residential**, **Power** and **Commercial**. Each card shows the building,
   its cost and, inside the picture, what it gives: places ("Houses N"), power
   ("+N kW") or jobs ("Jobs N"); residences and commercial units also show the
   power they use ("Uses N kW"), under their name. Buildings you can't afford are dimmed, with the cost in red.
2. Click a building. The catalog closes and a semi-transparent preview follows
   the pointer over the map, centered on it.
3. Click to build there. The cost is taken from your credits right away.
   - A **red** preview means you can't build there: at least one of the tiles
     the building needs is already taken or outside the map. Move it until the
     preview is no longer red.
   - If you don't have enough credits, a message tells you how much the
     building costs and how much you have, and nothing is built.
4. Press **Esc** or **right-click** to cancel without building.

Notes:

- Buildings take a square of tiles by size: **small 1x1**, **medium 2x2**,
  **large 4x4**. A building can only go where all its tiles are free and on
  the map; each tile holds one building.
- Dragging the map moves the view and never builds: only a click places a building.

## Demolishing
1. Click **Build** and pick **Demolish** (the lunar bulldozer) in the **Tools**
   section, at the bottom of the catalog.
2. Move the pointer over the map: the bulldozer follows it and the building it
   would demolish turns **red**.
3. Click a tile to demolish the building on it. A building that takes several
   tiles is demolished **whole**, whichever of its tiles you click; all its tiles
   go back to bare regolith, free to build on.
   - Demolishing is free, and nothing is refunded.
   - What the building gave is lost and what it used is released: its housing
     places, jobs, power produced or power used. Demolishing a solar generator
     may cause a power shortage; demolishing a residence may leave colonists
     without a home, and **the game is over at once** if that takes the colony
     30% or more over its housing places.
4. The tool stays active, so you can demolish several buildings in a row. Press
   **Esc** or **right-click** to put it away. Dragging the map never demolishes.

## Tile info
The triangle in the bottom-left corner shows what is on the tile under the
pointer: the building's picture, its name and its figures (colonists housed,
jobs, power produced or used), or the bare regolith if the tile is free. A
building without power, damaged (with the days left before it explodes) or in
ruins is shown as such.

## Messages
Messages about the base (taxes, damage, explosions, meteorites, and so on) appear
for a few seconds at the top of the screen. **Messages**, at the top left next to
the credits, opens the list of the **last 50**, newest first, each with the game
date and the real time it was shown; red ones are alarms. The button counts the
messages you haven't seen yet. Click it again or press Esc to close the list.

## Saving and loading
**Save / Load** at the top right saves the game to a file (map, damaged
buildings and ruins, credits, date and colonists) or loads a saved one.
