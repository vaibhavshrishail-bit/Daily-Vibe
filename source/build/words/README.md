# Word lists for Word Board

Made on December 11, 2026 from three sources, each read as data (no code from them is run).

- `valid.txt` (51,948 words of two to seven letters): the words a player may play. From the ENABLE word list (`enable1.txt`, 172,823
  words), copied from github.com/dolph/dictionary. ENABLE is the Enhanced North American Benchmark Lexicon, long circulated as a
  public-domain list for word games. That repository's own README does not state a license, so the public-domain status is as
  generally documented for ENABLE, not something read in the file that was downloaded.
- `common.txt` (17,773 words): the words used to lay out each day's board and to set par. A word is here if it is in `valid.txt`,
  in the SCOWL lists of size 10, 20 or 35 (English and American), and not in `skip.txt`. SCOWL data from the npm package
  `wordlist-english` 1.2.1 (package license MIT); SCOWL's own notice is in `SCOWL-Copyright.txt` and must travel with these lists.
- `skip.txt` (101 words): words in `valid.txt` that also appear in the English list of the npm package `naughty-words` 1.2.0
  (the LDNOOBW list, CC-BY-4.0). They stay playable, but never appear on a board the game lays out or as a word the game shows.
