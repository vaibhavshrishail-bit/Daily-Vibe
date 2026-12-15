# Word lists for Seven Tiles

Made on December 11, 2026 from three sources, each read as data (no code from them is run).

- `valid.txt` (51,948 words of two to seven letters): the words a player may play. From the ENABLE word list (`enable1.txt`, 172,823
  words), copied from github.com/dolph/dictionary. ENABLE is the Enhanced North American Benchmark Lexicon, long circulated as a
  public-domain list for word games. That repository's own README does not state a license, so the public-domain status is as
  generally documented for ENABLE, not something read in the file that was downloaded.
- `common.txt` (17,773 words): the words the tile values are worked out from (letter frequency). Until December 11, 2026 they also laid out
  the Word Board and set its par; Seven Tiles, which replaced it, uses `everyday.txt` for par. A word is here if it is in `valid.txt`,
  in the SCOWL lists of size 10, 20 or 35 (English and American), and not in `skip.txt`. SCOWL data from the npm package
  `wordlist-english` 1.2.1 (package license MIT); SCOWL's own notice is in `SCOWL-Copyright.txt` and must travel with these lists.
- `long.txt` (120,875 words): the rest of the same ENABLE list, its words of eight letters or more. Not shipped to players. With
  `valid.txt` it makes the whole list (172,823 words), which `build/decoys.js` uses to find real words that sit inside the typo
  allowance of a typed Final Clue answer.
- `everyday.txt` (6,003 words): the words that set par in Seven Tiles and that every day's tiles are checked against. A word is here
  if it is in `common.txt` and in the SCOWL lists of size 10 or 20 (English and American). Same source and notice as `common.txt`.
- `skip.txt` (101 words): words in `valid.txt` that also appear in the English list of the npm package `naughty-words` 1.2.0
  (the LDNOOBW list, CC-BY-4.0). They stay playable, but never appear as a word the game shows.
