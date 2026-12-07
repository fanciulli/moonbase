# Moonbase: game rules

These rules are also in the game: click **Help** at the top right.

## Goal
Make the colony progress. You run a lunar base: house your colonists, let the
population grow and use the taxes they pay to build more and bigger residences.
The colony must grow, but never faster than you can house it: if it gets too
crowded, the base has to be evacuated and the game is over.

## Starting the game
A new game starts on **1 January 2050** with:

- **1,000 credits**;
- **100 colonists**;
- one **Medium Residential** at the center of the map, with room for exactly 100 colonists.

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
Every residence houses a fixed number of colonists:

| Building | Cost | Houses | Cost per place |
|---|---:|---:|---:|
| Small Residential | 10 credits | 20 colonists | 0.5 credits |
| Medium Residential | 100 credits | 100 colonists | 1 credit |
| Large Residential | 500 credits | 1,000 colonists | 0.5 credits |

The housing capacity of the base is the sum of the places of all its residences.

### Overcrowding
The population does **not** stop growing when the residences are full.

- When there are more colonists than places, the base is **overcrowded**: the
  **Colonists** button at the top left gets a **red border**.
- Click the **Colonists** button to check the housing: it tells you if there
  are too few homes and you need to build new ones, or how many places are
  still free.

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

## Building
1. Click **Build** at the top right. The building catalog opens: each card
   shows the building, its cost and how many colonists it houses ("Houses N").
   Buildings you can't afford are dimmed, with the cost in red.
2. Click a building. The catalog closes and a semi-transparent preview follows
   the pointer over the map.
3. Click a tile to build there. The cost is taken from your credits right away.
   - A **red** preview means you can't build on that tile: it is already taken
     or outside the map. Pick another tile.
   - If you don't have enough credits, a message tells you how much the
     building costs and how much you have, and nothing is built.
4. Press **Esc** or **right-click** to cancel without building.

Notes:

- Every building takes one tile, and each tile holds one building.
- Dragging the map moves the view and never builds: only a click places a building.
- Buildings can't be demolished yet.

## Saving and loading
**Save / Load** at the top right saves the game to a file (map, credits,
date and colonists) or loads a saved one.
