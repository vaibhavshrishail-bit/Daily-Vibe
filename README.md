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
  distances, which is closer, country sizes, outlines, capitals, borders and 21 kinds of calculation. The goal is the
  longest streak of solid rounds (60 points or more); a round under 60 sets the streak back to 0 and the run goes on.
  The questions climb with the streak in three levels, at streaks of 0, 5 and 15, in every game (see "The endless
  run's goal and its ladder" below).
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
  prepared as soon as the result is on screen, and the button waits for it: it reads "Preparing your card…" for the
  second or two that takes (December 9, 2026: a friend's link had arrived as the plain score card because he tapped
  before the card's link came back). If the numbers cannot be registered, or after six seconds with no answer, the
  button opens with the plain score card (`s/<score>/`), which was redrawn in the current look the same day. A score
  already being sent is waited for before the rank is read, so the card carries the rank. From December 11 a score of
  1,000 or more is set a size smaller on the card (`BIG4` in the kit), so it no longer runs into the squares, and a
  card whose total differs from the score on the board is refused. A picture and a text version sit folded away
  under "Other ways to share".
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
- **Question first** (December 9, 2026, from a player's note that boxes shown ahead of the question were confusing). On
  choice, order, sort, match and estimate rounds the question is now the first thing on the screen; the cards, sign, figure
  or table of givens follow it, then the hint and the answers. Review pages use the same order. Forty-three written
  questions and the computed templates that leaned on the boxes ("Which film was it?", "How far is that in miles?") were
  reworded to read on their own, and the experiment templates label their box as the starting values. Map rounds still
  show the map first, and the drawn experiments still show the scene and its description before the question.
- **Naming what is on show** (December 11, 2026, from a player's note that a round of unnamed foreign words would teach
  more with the language named). Language Detective rounds now carry a label under the question and again after the
  answer: "Language: Swahili", "Script: Cyrillic", "Code: Morse code", "Cipher: Caesar". A round's `shows` field holds
  it. Five written rounds and two computed families keep the name back because it is the answer or a hint (which script
  is Kannada, which language a name belongs to, which script a word is in); each records the reason in `showsNot`,
  which is never displayed. `test/unit2.js` holds every written and computed language round to one field or the other
  and checks that a label never contains the answer; `test/labels.js` checks the screens. The two rounds of Italian
  music terms in Art Of The Matter are labelled as well.
- **The endless run's goal and its ladder** (December 11, 2026). The run now says what it is for. The Games tab card
  leads with the goal and the rule; the first time the run is opened a screen sets out how a streak grows and breaks
  and the three levels; every round shows a strip with the streak, the level and the best streak; and every reveal
  says what the round did ("Streak 3. 2 more to Level 2.", "Streak 5: Level 2. The questions get harder from here.",
  "Streak over at 6. A round under 60 points starts the count again from 0, back on Level 1.").
  Until this date only geography got harder with the streak. Now every game does. Geography keeps its own table
  (better-known cities, wider margins and two options first; four options and closer calls later). Every other
  computed question has a rating from 1 to 3 by its kind (`RATING` in `src/quick.js`): 1 for a two-way choice, a plain
  look-up or a one-step sum; 2 for four options that take a step of working, sorting, or ordering well-known things;
  3 for matching, ordering by figures few people carry, estimates with little to lean on, and experiments whose answer
  goes against the first guess. Experiments are rated by the law behind them and arithmetic by its template. A level
  deals only its own rating, the kinds taking turns; if a game has nothing left at a level the nearest rating steps in.
  The ratings are first estimates made from the questions themselves, like the written rounds' difficulty figures.
  The daily run and the single games do not use the ladder, so no past or future daily changes.
- **A different name is not a typo** (December 15, 2026). The Final Clue is the one place a player types words, and the checker
  forgives small typos: one wrong letter in an answer of five to eight letters, two in a longer one. On Daily Trivia № 11 the
  answer was Ever Given. The owner typed "Evergreen", the company that operates the ship, and it was counted, because EVERGREEN is
  two letters from EVERGIVEN. Another player typed "evergreeen", three letters away, and was refused. The same wrong idea got two
  different results, decided by letter count.
  **The rule now:** typos are still forgiven, but a wrong answer that is itself a different real name or word is refused, alone or
  inside a longer answer, and a slip counts only if it is nearer the right answer than any such wrong one (EVERGREN is a slip of
  EVERGREEN). A player refused this way is told so and is not offered the spelling appeal; for Ever Given the reveal explains that
  Evergreen is the company and the name on the hull (checked in Wikipedia's Ever Given article, now cited on the question).
  **How the wrong answers are found:** `node build/decoys.js` puts all 172,823 words of the ENABLE list, and every country,
  capital and city name and Final Clue answer the game knows, through the checker for each of the 255 typed questions (87 written
  Final Clues and 168 computed capital clues). A name that passes is refused automatically (Kingstown for Kingston, Guinea-Bissau
  for Bissau, New Amsterdam for Amsterdam). A dictionary word that passes needs a ruling by hand in `build/decoys-review.json`:
  "not" if it answers the question differently (WANDERING for MEANDERING), "ok" if it could only be a slip (SOUL for SEOUL, PLAGUE
  for PRAGUE). 285 words are ruled slips and 42 answers are refused across 19 questions, including wrong answers no word list
  would find and that were reasoned out question by question (GREAT WESTERN for GREAT EASTERN, NORTHEAST PASSAGE for NORTHWEST
  PASSAGE, PIERRE CURIE where Marie is wanted, JUSTINIAN II). A word with no ruling stops that script, and `test/decoys.js` fails
  if `src/decoys.json` is not what the script produces, so a new or edited typed question cannot ship unreviewed.
  **Also:** the answer box now turns iPhone autocorrect off, so the phone cannot swap a typed answer for a dictionary word.
  **Limits:** the hand-reasoned list is my judgment of what a player might plausibly confuse; a confusable I did not think of, and
  that is not a dictionary word or a place the game knows, would still pass as a typo. Results already recorded are not
  re-judged: the owner's 846 for that day stands unless he asks for it to be changed. `test/final.js` plays the case in a browser.
- **Good Score and Great Score** (December 11, 2026): the owner's benchmark for Daily Trivia is that "anything over 500 is a good
  score", with more credit at 1,000. A total of 500 to 999 earns one star and the words Good Score; 1,000 or more earns two stars
  and Great Score, shown as a filled gold banner. The marks appear on the result screen, beside each score on the Daily Trivia
  leaderboard (with a key under the list), beside past days on Your Record, on the Games card ("Finished with 740 points: a good
  score.") and at the end of the first line of the share text ("Daily Vibe Trivia № 7: 760 pts ★"). The start
  screen says what the marks are before a run begins. Nothing about scoring changed. Not changed: the picture cards made for
  shared links, which carry no star. `test/kudos.js` checks 499, 500, 999, 1,000 and 1,340.
- **Daily Puzzles** (December 11, 2026): a second daily run, built at the owner's request for games "less oriented to trivia" and
  "more oriented to numbers, words, logic, puzzles". Five games, always the same five in the same order, the same puzzles for
  everyone that day, 100 points each (500 a day). № 1 is December 11, 2026. It has its own card on the Games tab, its own
  leaderboard tab and its own share text ("Daily Vibe Puzzles № 1: 372 of 500" and five squares).
  **No game has a clock.** The first version timed three of the games (the word game 45 seconds, Number Target 60, Split It 30) and
  took points off One Line for every half minute past the first. The owner played it on the first day and wrote "the daily
  puzzles should be timerless - the pressure is too high", so the clocks and the time penalty came out the same day. No time is
  shown, kept or scored anywhere in Daily Puzzles; a game ends only when the player solves it, locks it in or gives up.
  1. **One Line.** A 6 by 6 grid. Drag one path from 1 through every cell, meeting the numbered stops in order and ending on the
     last; thick bars are walls. Solving it scores 100, a hint (three more cells of the true path) costs 15, giving up scores 0.
     In the style of LinkedIn's Zip; the puzzles are this game's own.
  2. **Seven Tiles.** Seven letter tiles and one row of seven squares. Tap tiles to spell a word along the row;
     tap a tile on the row to take it back. Every word is checked and scored as it is spelled, and the best one counts, so there
     is nothing to place and nothing to submit; Lock in ends the game (Give up, if no word has been spelled). Each tile has a value; one square doubles the tile on it (2L), one triples it (3L),
     and the fourth square doubles the whole word (2W), so a word of four letters or more is doubled. Par is the best everyday
     word of five letters or fewer; the score is the share of par reached, up to 100. Tile values are this game's own: they come
     from letter frequency in 17,773 common words (1.5 x log2 of how often E appears over how often the letter does, from 1 to 9).
     Every day's tiles spell at least 15 everyday words of three letters or more, at least 8 of four or more and 3 of five or
     more, and at least 3 everyday words score within 15% of par. Across the 400 stored days a typical four-letter everyday word
     scores 67 of 100 and a typical five-letter one 88 (the middle day's middle word).
     **This game replaced Word Board on December 11, 2026, the day it launched.** Word Board was a part-filled 7 by 7 board
     where tiles were placed with a cursor and every crossing had to be a word; the owner played it and called it "much too hard
     and clunky". A day-1 result earned on the board keeps its score; a board game left half played starts again as Seven Tiles.
  3. **Number Target.** Six number tiles (one or two of 25, 50, 75, 100, the rest 1 to 10) and a three-digit target.
     Any two tiles combine with + − × ÷ into one; whole numbers above zero only. The closest tile made counts: exact 100,
     within 2 scores 85, within 5 scores 70, within 10 scores 50, within 25 scores 25. Every day's target can be made exactly
     and needs three or four steps at the least. The format is the numbers round of the television game Countdown.
  4. **Card Square.** A 24-card deck (nine to ace, four suits). Sixteen cards arrive one at a time, with the next one in view,
     and go into a 4 by 4 square; each row and column scores as a four-card hand: four of a kind 60, straight flush 50, flush 30,
     three of a kind 15, two pair 12, straight 10, pair 2. No clock. Par is six tenths of a strong total found by a long
     search over arrangements with the whole deal in view; reaching par scores 100. A stand-in for a careful player, run on
     24 deals, averaged 54% of that strong total (from 32% to 80%), which is why par sits at 60%. The idea is the old
     solitaire Poker Squares.
  5. **Split It.** A shape with six to ten corners. Draw one straight line to cut it into two equal parts, and the
     split is shown only after it is locked in. Within half a point of 50/50 scores 100; each point further off costs 9.
  **How the puzzles are made and checked.** `node build/puzzles.js` makes 400 days ahead of time from seeds (the game's name
  and the day number), so the same command always gives the same puzzles, and writes `dist/puzzles.js`. Nothing is made on a
  player's phone. `test/puz-unit.js` then solves every stored day again with the rules in `src/puz.js`, the same file the
  screens use: each One Line is proved to have exactly one path; every word each day's seven tiles can spell is found again by brute
  force over the shipped list, scored, and par and the top word recomputed; each Number Target is re-solved for its fewest steps; the hand counts behind the Card Square
  points are counted over all 10,626 four-card hands; each Split It outline is checked not to cross itself and a level
  halving line is found. `test/puzzles.js` plays all five in a phone-sized browser with the stored answers and checks the rules,
  that nothing ends by itself (games saved by the timed version a second before its limit stay open), refreshes in the middle of
  each game, the result and the share text.
  **Word list.** `dist/lex.js` (51,948 words of two to seven letters) loads when Seven Tiles opens. Sources and licenses are in
  `source/build/words/README.md`: ENABLE for what may be played (public domain as generally documented; the copy's own README
  states no license), SCOWL sizes 10 to 35 for common words and sizes 10 and 20 for the 6,003 everyday words that set par (its copyright notice
  is kept beside the lists), and the LDNOOBW
  list (CC-BY-4.0) for 101 words that stay playable but are never shown by the game.
  **Database.** One migration, `daily_puzzles_board` (at the end of `supabase.sql`): the scores table and its two functions accept
  a third mode, `puzzle`, 0 to 500 points with a five-square pattern the score must fit. A day's first puzzle score stays.
  **Limits.** Card Square's "strong total" is the best a search found, not a proven maximum. Par for Seven Tiles depends on
  which words count as everyday words. A puzzle result shares as text and a link to the site, not as a picture card. A puzzle day
  already played on another phone is not yet recognized the way a trivia day is, though the board keeps the first score.
  Puzzle data runs to day 400 (January 14, 2028); run the build with a larger number before then.
- **Hints encouraged, Final Clue flagged as hard** (December 11, 2026). On that day 12 of the 30 rounds played scored 0 and three of six players lost their wager, one of them nearly the whole score. Now: the start screen and How To Play tell players to take a hint when unsure (20 points against a round that can be lost whole) and that the Final Clue is the hardest question of the day and has no hints. A player still on a question 20 seconds after its reading time, with no hint taken, sees both hint buttons light up with one line on the price. A round under 40 with no hint taken, where hints were on offer, gets one line on its reveal, the first two times in a day. A finished run with two or more such rounds says so once. The wager screen carries the warning and the player's own record ("So far you have answered 1 of 3 Final Clues right"), and its slider now starts at a quarter of the score, not half. The No Hints Used badge stays. `test/hints.js` checks all of it.
- **Two modes renamed** (December 11, 2026, ahead of a second daily run made of puzzles). The daily is now **Daily Trivia** ("Daily Trivia № 7") and the endless run the **Endless Trivia Run**, on every screen, button, badge description, leaderboard tab and in the share text ("Daily Vibe Trivia № 7: 760 pts"). The pictures behind shared links still read "Daily № 7" and "points in the daily run": those are drawn by the card function and 1,501 stored images, left as they are until the puzzle run needs its own. Older notes in this file keep the names they were written with.
- **Found again by name** (December 11, 2026). Two players' phones came back as strangers every day: the leaderboard
  shows a new device id for each of their visits, sometimes twice in one day, so the browser that opens a shared link
  on those phones keeps nothing (a private tab or an in-app browser would do that; it could not be confirmed from
  here). They were asked for a name each time, their streak and badges were gone, and one replayed the day's run and
  posted a second, perfect score under the same name. A browser's storage can no longer be the only copy:
  - A named player's progress is saved with the leaderboard a few seconds after it changes, and at once when a daily
    run ends (`saves` table, `save_progress`).
  - The name screen asks whether the name is a player already (`find_player`). If it is: "Welcome back?", with
    "That is me" (`take_player`: the browser carries on as that player, with the place on the leaderboard, the streak,
    the badges and today's run) or "I am someone else" (pick another name).
  - There is no password. The name is the key, as on an arcade machine: anyone who types a name can carry on as
    that player. What is kept is game progress only. A name belongs to one player: the database refuses a score
    under a name another device has used in the last 60 days.
  - A browser that already holds a player asks when it opens whether another browser has saved since
    (`pull_progress`), and merges: a finished day beats an unfinished one, counters take the larger figure, lists are
    joined. So a second browser on the same phone opens on today's finished run, not on a new one.
  - **A daily run counts once.** A day already on the board for this player, which this browser did not see played,
    shows "Already played today" with the score and squares, and is not offered again. The database already kept the
    first score for a device; with the player found again by name, a replay no longer gets a second row.
- **Every daily is a blend** (December 10, 2026). The themed run of December 10 came out nearly all geography.
  Themed days are gone: every daily is five rounds from five different games. The rounds written for the other themes
  went back into the ordinary decks.
- **Single games deal in no fixed order.** A category used to open on the written rounds from past dailies, which are
  exactly the ones a daily player has already answered. Now a round met in any of the player's own daily runs counts
  as seen, and each next question is drawn at random: six times in ten a written round not yet met, otherwise a
  computed question.
- **From orbit** (December 11, 2026). Ten Geography Detective rounds show a satellite view and ask which sea,
  peninsula or island it is: the Black Sea, Sinai, Korea, Kamchatka, Baja California, Sulawesi, Sri Lanka, Iceland,
  Yucatán and New Guinea. The views are cut from NASA's Blue Marble by longitude and latitude, about 7 km to a
  pixel, which is enough for a region and far too coarse for a city. City-scale views (a bay, a harbor, a river
  through a town) need sharper imagery, such as NASA's Landsat mosaics served from `gibs.earthdata.nasa.gov`; the
  workspace these rounds were built in could not reach that host, so none are in the bank yet.
- **Add to Home Screen, up front.** The card sits at the top of the Games tab and of the Personal section, a one-line
  version tops the first screen, and the finished run still shows it. "Not now" puts it away for three days. The
  Home Screen app keeps its own storage, which is the surest way for a phone to stay recognized.
- **What the rings are.** A revealed map now says, above its notes, that the numbered rings mark the places described.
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

326 rounds (50 geography, 26 language, 24 estimation, 21 experiments, 18 history, 24 space, 23 Earth, 20 life,
13 nature, 29 arts, 16 built, 23 ideas, 18 matter, 21 world), 83 Final Clues and 3 themed sets (one themed day ran, on December 10, 2026; themed days were then dropped and their rounds are dealt like any others). Sixty-five of the Final Clues are rated 8 or more out of 10. Every round was checked against the source linked on its reveal,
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
and `group_board` run the friends boards. From December 11, 2026, `save_progress`, `find_player`, `take_player` and
`pull_progress` keep a named player's progress and hand it back to a browser that types the name and says
"that is me"; `submit_run` refuses a name that belongs to another player, and `new_share2` refuses a card whose
total is not the score on the board. Device ids are not readable from the board. `take_player` does hand a player's
device id, with their saved progress, to whoever types that player's name: that is what "the name is the key" means.

What is stored: the name a player chose, their scores, each daily run's round pattern, a random device id, a
one-day fingerprint of the network a score came from (a hash that changes daily, never the address), and, for a
named player, a copy of their game progress (runs played, streak, badges, which questions they have seen).
No accounts, no email, no password, no tracking.

Scores are sent by each player's own browser, so the board is for friends, not for prizes. To remove an entry,
delete its row in the Supabase table editor.

## Credits

Satellite views: NASA Blue Marble (Visible Earth), public domain. Relief: NOAA ETOPO1. Map data: Natural Earth,
public domain. Countries, capitals and borders: the mledoze/countries dataset. City cross-check: GeoNames.
Typefaces: Besley, Hanken Grotesk and Caveat, SIL Open Font License.
