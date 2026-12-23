# Rules

Shoot number blocks up five lanes. Equal blocks that touch merge into a bigger one. The game goes on until the current block fits nowhere.

## How it plays

- **Board:** 5 lanes of 7 rows. Blocks hang from the top; the launcher sits below the board.
- **Blocks:** each new block is 2, 4, 8, 16 or 32, all equally likely for the whole game. You see the current block and the next one.
- **Shot:** pick a lane. The block flies up and stops under the lowest block, or at the top of an empty lane. It merges only after it lands.
- **Merge:** all equal blocks connected up, down, left or right merge at once. Diagonals do not count. A group of `n` blocks of value `V` becomes one block of `V × 2^(n − 1)`:

  | Blocks in the group | Result |
  | --- | --- |
  | 2 | × 2 |
  | 3 | × 4 |
  | 4 | × 8 |
  | 5 or more | doubles again for each extra block |

- **Where the result goes:** into the cell of the active block, which is the block just shot or just merged.
- **Gravity:** after every merge, blocks slide up to close the gaps. They never move sideways.
- **Chains:** the active block merges again if it can. If it cannot, the board is scanned from the top row down, left to right in each row, and the first block that can merge becomes the active one. This repeats until nothing merges. A shot that merges nothing starts no chain.
- **Full lane:** a lane with 7 blocks accepts only a block equal to its lowest one. Any other shot is refused and nothing changes.
- **Score:** each merge adds the value of the new block.
- **Game over:** all five lanes are full and the current block equals none of the lowest blocks. There is no winning block; 2048 is only a milestone.

The same seed and the same shots always give the same game.

## Where the rules come from

The closest reference is 2048 X2 Legend. Games of this family differ in the details, so some rules are choices of this game.

| Rule | Origin | Sources |
| --- | --- | --- |
| 5 lanes, 7 rows | Game family; some games use other row counts | [X2 Legend][x2], [X2 Legend code][x2-code] |
| Land under the lowest block, merge after landing | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| Side and vertical neighbours only | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| × 2, × 4, × 8 | Game family | [X2 Legend][x2], [X2 Merge 2048][x2-merge] |
| Result in the cell where the shot landed | Game family | [X2 Legend code][x2-code], [Shoot n Merge][shoot-n-merge] |
| Upward gravity and chains | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| Whole connected group merges | Differs between games; as in X2 Legend | [X2 Legend code][x2-code] |
| Score is the value of each new block | Differs between games; as in X2 Legend | [X2 Legend code][x2-code] |
| Full lane accepts a matching block | Differs between games; as in ARealMe, while X2 Legend refuses it | [ARealMe][arealme] |
| Small blocks are never removed | Differs between games; as in X2 Merge 2048 | [X2 Merge 2048][x2-merge] |
| 2 to 32 from the first shot, equally likely, never changing | This game's choice; other games shift the range | [InfinityBlocks][infinity], [X2 Legend code][x2-code] |
| One next block, no swapping | This game's choice; previews differ between games | [X2 Legend][x2], [Number Block Shooter][number-block] |
| Game over only when the current block has no legal lane | This game's choice; triggers differ between games | [X2 Legend code][x2-code] |
| Active block first, then the scan from the top left | This game's choice; the order differs between games | [X2 Legend code][x2-code] |
| No size limit for a chain group | This game's choice | |
| No win state, timer, boosters or rows pushed in from the top | This game's choice | |

[x2]: https://plays.org/2048-x2-legend/
[x2-code]: https://plays.org/game/2048-x2-legend/js/game.js
[arealme]: https://www.arealme.com/2048-merge-shooter/en/
[x2-merge]: https://play.google.com/store/apps/details?id=com.sharfik.dev.x2merge2048
[shoot-n-merge]: https://apps.apple.com/us/app/shoot-n-merge/id1347666572
[infinity]: https://github.com/koval-kn/InfinityBlocks/blob/HEAD/gameProgress.py
[number-block]: https://apps.apple.com/us/app/number-block-shooter/id1602492455

## Examples

Lanes are L1 to L5 from the left, each listed from the top. Lanes not mentioned are empty.

1. **× 4, then a chain.** L2 = 16, 4 and L3 = 4. Shoot 4 into L3. It lands with a 4 above and a 4 on its left, so the three become 16 and slide to the top of L3. That 16 touches the 16 in L2, and they become 32. Result: L3 = 32. Score: 16 + 32 = 48.
2. **Merge away from the shot.** L1 = 16, 64 and L2 = 4, 16. Shoot 4 into L3. It merges with the 4 in L2 into 8 in L3. The 16 in L2 slides up beside the 16 in L1, and they become 32 in L1. Result: L1 = 32, 64 and L3 = 8. Score: 8 + 32 = 40.
3. **Full lane.** L3 = 2, 4, 8, 16, 32, 64, 2. A 4 is refused. A 2 is accepted and merges with the lowest block. Result: L3 = 2, 4, 8, 16, 32, 64, 4. Score: 4.
