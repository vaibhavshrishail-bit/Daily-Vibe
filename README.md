# Daily Vibe

A mobile-first educational arcade. Open it on a phone:

**https://vaibhavshrishail-bit.github.io/Daily-Vibe/**

## What is in it

- **Name first.** A new player picks a leaderboard name before anything is played, so every finished run counts.
- **How to play.** Shown once, after the name and before the first game: four steps and a key to the squares.
  Settings can show it again. Anyone who played before it existed skips it.
- **Today.** Five rounds and a Final Clue with a wager, the same for everyone on the same day. From Daily № 4 the
  five rounds come from five different games, taken from a ring of all fifteen so that any fifteen runs in a row give
  every game exactly five rounds; geography gets the same share as the rest. Four are written rounds and one slot,
  moving along the run, is a computed question of that slot's game. No written round and no Final Clue is ever
  dealt twice.
- **Speed bonus** (from Daily № 3). A solid answer, 60 points or more, earns +50 within 3 seconds, +30 within 10
  and +10 within 30, counted from the end of the reading time, a quarter of a second per word on screen. The reading time
  counts down beside the answer button, and the visible clock starts at 0:00 only when it runs out.
- **Endless run.** Fourteen games strictly in turn, an equal share each (Field Guide, which has written questions only, sits this out). Computed questions only, so it never overlaps the daily: city pins, farther north or south,
  distances, which is closer, country sizes, outlines, capitals, borders and 21 kinds of calculation. It starts
  on well-known cities with wide margins and two options, and tightens after 5 and 15 solid rounds in a row.
  Each device keeps a record of what it has been asked and is never asked the same question twice.
- **Single games.** Fifteen games playable on their own. Each first offers written rounds that have already run in
  a daily, then its own computed questions, all outside the daily: Geography 3.9 million, Restless Earth 29,441, Night Sky 977,
  Body Of Evidence 4,621, Time Detective 4,531, Language Detective 3,647, Process Of Elimination 1,623, Art Of The Matter 752,
  Call The Experiment 479, Built World (computed from a table of sixteen dated works), and Close Enough with fresh numbers every
  time. Big Ideas, Matter Of Fact and Wide World gained computed questions on December 9, 2026 (elements and their symbols;
  Greek and Roman gods, compound interest, philosophers in order; flags drawn in their true shapes, berries, crops, Olympic
  host cities). Later the same day Language Detective gained ciphers and binary numbers (Caesar and Atbash messages to read,
  binary numbers to read and to write), Restless Earth gained time differences worked from two stated UTC settings, and Big
  Ideas gained monarchies and republics to sort. Field Guide has written questions only: they arrive through the daily and can be replayed afterwards.
- **Leaderboard.** A daily board and an endless-streak board.
- **Sharing a result is one tap.** The finished run has one button, Share result, fixed at the bottom of the screen.
  It opens the phone's share sheet with one link, which arrives as a card showing the score, the squares and each
  round (`c/<code>/`, drawn by the `card` function from numbers registered through `new_share`). The link is
  prepared as soon as the result is on screen so that the share sheet can open in the same tap; until it is ready,
  or without a database, the link is the plain score card (`s/<score>/`). A picture and a text version sit folded
  away under "Other ways to share".
- **Ten games.** On December 8, 2026, Sky and Stone became two games: Night Sky (stars, planets, the Moon, spacecraft) and
  Restless Earth (oceans, seasons, weather, rocks, earthquakes). Round ids are unchanged, so days already played still find
  their rounds. The daily reads five games at a time from a ring of ten, stepping by three, so every ten runs give each game five rounds.
- **Put in order.** A hands-on round type added on December 8, 2026: tap four or five items in the order asked for (earliest first,
  nearest first, softest first). Credit is for pairs the right way round, scaled so a random order earns nothing: all right 100,
  one neighboring pair swapped 67, two swaps 33. Three computed families reuse tables already in the game (four events in order,
  four planets by one measure, four minerals by hardness), and four written rounds reuse figures checked for other rounds.
- **Difficulty targets** (set December 8, 2026). A daily round is rated 4 to 8 out of 10, and the Final Clue is the hardest question
  of the day, about 8.5 on average. `source/src/difficulty.json` holds an estimate for every round and every Final Clue; rounds
  outside 4 to 8 are held back from the daily, and Final Clues rated 8 or more are dealt first. Twenty-two Final Clues were
  rewritten to ask for the harder detail of the same checked facts instead of the famous name. Number answers match exactly.
- **Fifteen games.** Field Guide (animals, plants, deep time) and Built World (bridges, canals, towers, inventions) joined on
  December 8, 2026, and later the same day Big Ideas (myths, beliefs, money, government), Matter Of Fact (chemistry and
  everyday physics) and Wide World (flags, food, sport, words, records). Body Of Evidence gained the mind, Art Of The Matter
  gained painting, literature and film, and Time Detective gained explorers. The daily reads five games at a time from a ring
  of fifteen, stepping by seven. A game with written questions only never takes the day's computed slot, and when its deck
  runs dry (the three newest hold 8 to 10 questions each, about a month of dailies) its place goes to a game outside that
  day's five.
- **Three more hands-on formats** (December 8, 2026). Sort into two groups (before or after a year, inner or outer planet), match
  four pairs, and tap the right part of a diagram. The diagrams are original drawings (a flower, a suspension bridge, the Earth's
  layers, the atmosphere, the Moon's orbit, the outline of the periodic table, an atom, a supply-and-demand chart, three flags
  in their true proportions with approximate colors). Sorting scores each item; matching scores each pair; a diagram is right or wrong.
- **Your stats.** One screen worked out from the runs saved on the device: average score, questions answered, Final Clues right,
  how much was wagered, a bar for each game, speed tiers, and the questions missed worst, each opening its review.
- **Rating reminder and tuning.** The result screen keeps one line asking for the six difficulty ratings until they are given.
  `node source/build/tune.js ratings.json` replaces the estimates in `difficulty.json` with players' averages once a question
  has enough ratings (ten by default); the input is an export of the `difficulty` view.
- **Harder at the easy end** (December 8, 2026). Close Enough rounds not yet played need a closer answer for full marks (three
  quarters of the old margin on typed answers) and lose all credit sooner (six tenths of the old limit). A slider keeps its
  full-marks width so that a slider stop can still earn it. Days 1 to 6 are scored as they were.
- **A faster start.** The drawn map plates, about 690 KB of the geography data, travel in their own file (`plates.js`) and load
  beside the game instead of ahead of it: what must arrive before the game can start fell from about 574 KB to about 344 KB
  compressed. A map round, or the review of one, opened before the plates are in shows "Loading the map", asks again after six
  seconds, and says so if that fails (`source/test/plates.js`).
- **Look.** Gold leads (every main action and every choice you make), phthalo green seconds (the ground, edges, tabs, counters),
  and neon cyan and magenta mark moments (hints, the clock, focus, summit marks, the Final Clue, a miss). The lines behind the
  page, the hero card, the icon, the link preview and the share picture are contour lines of a generated landscape
  (`source/src/topo.mjs`: a height field traced by marching squares, every fifth line firmer), drawn in faint gold.
  Anything tappable is raised off the page with a lighter face, a firm edge and a shadow, and sinks when pressed; panels that
  only inform are flat, and typing fields are sunk. The slowest speed tier is named Slow Solve.
- **App icon and Home Screen.** The icon is the initials DV in gold on phthalo green, with a neon rim light (`source/build/brand.js` draws every
  size); the same monogram is the mark in the page header. Settings has an Add to Home Screen walkthrough worded for the browser in use; a web page cannot open that sheet itself on an iPhone.
- **Process Of Elimination** joined on December 8, 2026: logic puzzles with one provable answer (who did it, the order of
  four runners, four boxes on the scales, whose pet, a number from its clues, days of the week). Each puzzle is built from the number
  in its id and kept only if trying every possibility leaves exactly one answer; `source/test/unit3.js` solves all 1,623 again with
  separate code. Every logic question is computed, so in the daily the logic slot is that day's computed slot.
- **Difficulty.** `source/src/difficulty.json` holds an estimate, 3 to 9, for every written round. They are first estimates, to be
  corrected from players' ratings. Each new day is dealt gentlest round first. Days already in the ledger are untouched.
- **Where the answer sits.** The written choice rounds were authored with the answer mostly second or third and almost never last.
  Options are now put in a fixed order worked out from each round's id (rounds already dealt keep their order; numbers and lettered
  evidence keep theirs), which spreads the right answer evenly over the four places.
- **Hints.** Every round with hints has two: the first helps and leaves the question hard, the second helps a great deal without
  stating the answer. The button to take one sits under the question and in the button bar beside the answer button.
- **Final Clue.** The wager screen shows the two scores the day can end on, updating as the wager moves.
- **Moving to another phone.** Leaderboard, Personal, Settings, "Move to another phone" gives a ten-character code good for 14 days
  (`save_backup`); typing it on another phone brings the saved progress and the leaderboard identity across (`load_backup`).
- **Review.** Each row of a finished run opens that question again: what was asked, the answer, what the player
  said (kept with the result from December 8, 2026), the explanation and the source. Finished past days offer the
  same from the Personal section.
- **How hard was it?** The result screen asks for a 1 to 10 difficulty rating of each of the six questions, one
  tap each. Ratings are saved on the device and sent through `rate_round` to the `ratings` table (one row per
  device, day and slot; rating again replaces). The `difficulty` view gives one line per question for reading the
  results; players cannot read either. After rating, a player sees the average so far once two people have rated.
- **Staying current.** The stylesheet travels inside the script, the page and script must carry the same build
  stamp, and the game checks `version.json` whenever it returns to the front.
  **Friends boards** show the same scores for one group, joined through an invite link.
- **Your record and past dailies.** Streaks, averages by game and a four-week calendar. A missed day can be
  played once for practice, off the leaderboard and off the streak.
- **Where things are** (December 9, 2026). The Games tab holds only games: today's run, the endless run and the fifteen single
  games, with no notes beneath. Everything about the player is in the Leaderboard tab under a third switch, Personal, beside
  Daily Run and Endless Streak: the Hall Of Badges, the record, the stats page, past dailies and Settings (sound, motion, how
  to play, Add to Home Screen, move to another phone). Screens opened from there return there.
- **Capitals.** Badge names, game names and headings carry a capital on every word. Headings are capitalized as they are put on
  the page (`titleCase` in `source/src/app.js`); a heading that is a sentence or a question is left alone, and so is a word
  that brings its own capitals or a digit (pH, iPhone).
- **Hall Of Badges** (December 9, 2026; it replaces the milestone list and its four cards). 103 badges, each a struck medal:
  eight ladders (days in a row, daily runs, best daily score, Final Clues right, hard Final Clues right, Lightning Solves,
  endless streak, questions answered), a four-step ladder for each of the fifteen games (5, 25, 100 and 250 questions
  answered there), and six one-time badges on a compass star, named for what was done (Five Full Squares, Full Wager Won, No
  Hints Used, Five Lightning Solves, Every Game Played, Friends Board Joined). The metal shows the step: bronze, silver, gold, jade, onyx, and a neon-rimmed medal for the top of a ladder. An
  empty socket is a badge not yet earned. Each cell shows the distance to the next step; tapping one opens its ladder with
  the day each step was earned. Earning one shows the medal, and the day's result lists the medals earned that day. A badge
  is kept once earned. A device whose counts predate the hall gets the newer counts from its saved runs, marked quietly.
- **Thin areas built out** (December 9, 2026). Fifty-eight written rounds in two batches. Big Ideas: philosophy (the cave,
  the trolley problem, Occam's razor, the ship of Theseus, the Stoics, Confucius), law and government (Hammurabi, choosing by
  lot, the vote, the veto, monarchies and republics) and money. Matter Of Fact: the pH scale, alloys, plasma, salt, rust,
  sound, the rainbow, dry ice, magnets. Wide World: team sizes, the first basketball goals, Tour de France jerseys, rugby
  scoring, soccer's first rules, the Games that were never held, tea, saffron, umami, the Union Jack, the Stars and Stripes.
  Art Of The Matter: the first film show, the first Academy Awards, A Trip to the Moon, Snow White, Thespis, kabuki, the
  First Folio and a stage plan to tap. Language Detective: Atbash, SOS, ASCII, the Vigenère cipher, Linear B, frequency
  analysis, the spelling alphabet and binary. Restless Earth: China's single time zone, the date line, Samoa's lost day, the
  nautical mile, contour lines to read, GPS, Harrison's sea clock and the five circles of latitude. New titles say plainly
  what the question is about. The details list under an answer now caps its left column at 62% of the width, so a long label
  wraps instead of squeezing the text beside it.
- **Hints.** A hint costs 20 points. When one is taken the screen stays where it was and the new hint is
  outlined and kept clear of the button bar.
- **Works offline** after one visit, installs to the home screen, and shared links carry a preview picture.

## The written bank

316 rounds (40 geography, 26 language, 24 estimation, 21 experiments, 18 history, 24 space, 23 Earth, 20 life,
13 nature, 29 arts, 16 built, 23 ideas, 18 matter, 21 world), 83 Final Clues and 3 themed days. Sixty-five of the Final Clues are rated 8 or more out of 10. Every round was checked against the source linked on its reveal,
which was read on the day the round was written, and each carries a second, longer explanation. Rounds that could
not be verified were left out. `source/src/shelf.json` lists rounds kept in the files but not dealt.

## How the computed questions are kept accurate

None of the endless run's questions is recalled from memory. Each is worked out from a table or from the numbers
on screen, and `source/test/unit.js` checks all of them before a release:

- **City positions** come from Natural Earth. Each of the 267 is matched to the same place in the GeoNames
  gazetteer; the largest gap is 10 km.
- **Country areas** are used only where the listed figure agrees, within 5%, with the area measured from the
  country's Natural Earth outline. That leaves 135 countries and drops every one whose extent depends on a
  definition.
- **Capitals and borders** are used only where the countries dataset and Natural Earth agree (168 capitals, 299
  border pairs). Countries whose capital is moving, split or contested are left out, as are countries where a
  border's existence depends on a disputed territory. Outlines that depend on a disputed boundary are not drawn.
- **A comparison is asked only with a clear margin**: latitudes at least 3° apart, distances that differ by at
  least 30%, areas by at least 25%.
- **Every answer is recalculated a second way.** All 35,227 distances are recomputed on the WGS84 ellipsoid with
  GeographicLib (the game uses a sphere; the worst gap is 0.55%, against a 10% full-marks band). All 3.9 million
  which-is-closer answers are confirmed under both models, and 180,000 four-option draws are re-derived.
  Each calculation type is recomputed from the text the player sees, by a different method.
- **The six newer games follow the same rule** (`source/src/quick2.js`, checked by `source/test/unit2.js`).
  Country, day and month names are kept only where two datasets agree (mledoze/countries or date-fns against
  Unicode CLDR). History uses a table of 70 dated events, each year read on the cited page, and compares two
  events only when 15 or more years apart. Sky questions are computed from city latitudes and longitudes, Earth's
  tilt and the NASA planetary fact sheet. Life, music, color and experiment questions apply one stated rule
  (the genetic code, ABO inheritance, the red-cell chart, key signatures, Ohm's law and so on) to numbers shown
  on screen. Every listed question, about 84,000, is built and recomputed by a second route in the tests.
- **Map plates zoom.** Pinch, or use the + and − buttons, to zoom a map up to four times; a pin dropped while
  zoomed lands under the finger.
- **Pin rounds say what is scored.** Each states its target and full-marks radius beside the map. The full-marks
  zone is never smaller than a fingertip on a phone. A pin on the right river but the wrong spot earns 60%.
  Small islands near any pin target are added to the globe, and the build stops if a target could not be seen.

## How the site is put together

The repository root is the finished site, served as-is by GitHub Pages. There is no build step on GitHub.

| File | What it holds |
| --- | --- |
| `index.html` | page shell, styles, and the link-preview tags |
| `app.js` | the game, bundled from `source/src` |
| `bank-geo.js` | geography rounds, generated by `source/build` |
| `plates.js` | the drawn map plates for those rounds, loaded beside the game (`splitGeo` in `source/build/lib.js`) |
| `bank.js`, `bank-more.js` | every other written round and the Final Clues |
| `deep.js` | the longer explanation for the older rounds |
| `cities.js` | the tables behind the endless run: cities, countries, capitals, borders, outlines |
| `config.js` | the site address and the leaderboard database |
| `sw.js`, `manifest.webmanifest`, `og.png`, icons | offline copy, home-screen install, link preview |
| `data/`, `img/`, `fonts/` | map data, NASA Blue Marble crops, typefaces |

`source/` holds the readable code (`src`), the builder (`build`) and the tests (`test`).
Rebuilding the maps needs NASA Blue Marble and Natural Earth data, which are not stored here.

## Changing the bank without changing a day already played

`source/src/served.json` is a ledger of days already served. A day in the ledger never changes.
**Before** adding, removing or shelving rounds on any day later than the last one in the ledger, run
`node build/freeze.js`: it records every day up to tomorrow as currently planned. Then edit the bank.

To add a round, follow the entries in `bank-more.js`. A round needs its answer, explanation, `deep` text, hints or
a mental route, and at least one source that was actually read.

## The leaderboard

Scores live in a free Supabase project. `supabase.sql` is the complete setup. The key in `config.js` is
Supabase's publishable key: it is meant to be public. With it a visitor can read names and scores and call a
handful of functions. `submit_run` accepts a score only for yesterday, today or tomorrow, refuses offensive names,
refuses a daily score that its own round pattern could not produce, keeps the first daily score per device and the
best endless streak, and limits how many new players one network can add in a day. `create_group`, `join_group`
and `group_board` run the friends boards. Device ids are never readable.

What is stored: the name a player chose, their scores, each daily run's round pattern, a random device id, and a
one-day fingerprint of the network a score came from (a hash that changes daily, never the address).
No accounts, no email, no tracking.

Scores are sent by each player's own browser, so the board is for friends, not for prizes. To remove an entry,
delete its row in the Supabase table editor.

## Credits

Satellite views: NASA Blue Marble (Visible Earth), public domain. Relief: NOAA ETOPO1. Map data: Natural Earth,
public domain. Countries, capitals and borders: the mledoze/countries dataset. City cross-check: GeoNames.
Typefaces: Besley, Hanken Grotesk and Caveat, SIL Open Font License.
