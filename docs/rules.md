# Rules

Shoot number blocks up five lanes. Equal blocks that touch merge into a bigger one. The game goes on until the current block fits nowhere.

This page covers the main game. The other modes state their rules on their own screen.

## How it plays

- **Board:** 5 lanes of 7 rows. Blocks hang from the top; the launcher sits below the board.
- **Blocks:** each new block is 2, 4, 8, 16 or 32, all equally likely, until 2048 is made. You see the current block and the next one.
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
- **Small blocks leave:** making 2048 takes the 2s out of the game, 4096 the 4s, 8192 the 8s, and so on. In general the smallest block in play is the largest block of this game divided by 512, but at least 2 and at most 1024, a limit reached with 524288. When it rises, and once the chain has settled:
  1. every smaller block leaves the board and scores nothing;
  2. a waiting block that is too small grows to the smallest one in play;
  3. the lanes slide up, and the board is scanned and merges as in any chain, with the usual score;
  4. if that makes the next milestone, this repeats.

  New blocks are then 1, 2, 4, 8 or 16 times the smallest block in play, all equally likely.
- **Full lane:** a lane with 7 blocks accepts only a block equal to its lowest one. Any other shot is refused and nothing changes.
- **Score:** each merge adds the value of the new block.
- **Game over:** all five lanes are full and the current block equals none of the lowest blocks. There is no winning block; 2048 is only a milestone.

The same seed and the same shots always give the same game.

A game saved before small blocks left the board is brought up to date when it is loaded: blocks that are now too small leave as described above, and the merges that follow score as usual. If that frees a lane in a finished game, it goes on.

## Where the rules come from

The closest reference is 2048 X2 Legend. Games of this family differ in the details, so some rules are choices of this game.

| Rule | Origin | Sources |
| --- | --- | --- |
| 5 lanes, 7 rows | Game family; some games use other row counts | [X2 Legend][x2], [X2 Legend code][x2-code] |
| Land under the lowest block, merge after landing | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| Side and vertical neighbours only | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| × 2, × 4, × 8 | Game family | [X2 Legend][x2], [X2 Merge 2048][x2-merge] |
| Result in the cell where the shot landed | Game family | [X2 Legend code][x2-code], [ARealMe code][arealme-code] |
| Upward gravity and chains | Game family | [ARealMe][arealme], [X2 Legend code][x2-code] |
| Whole connected group merges, whatever its size | Differs between games; as in X2 Legend, while ARealMe merges direct neighbours only | [X2 Legend code][x2-code], [ARealMe code][arealme-code] |
| Score is the value of each new block | Differs between games; as in X2 Legend, while ARealMe multiplies it along a chain | [X2 Legend code][x2-code], [ARealMe code][arealme-code] |
| Full lane accepts a matching block | Differs between games; as in ARealMe, while X2 Legend refuses it | [ARealMe][arealme], [X2 Legend code][x2-code] |
| Small blocks leave as the largest grows, the 2s at 2048 | Differs between games; the milestones are those of ARealMe. InfinityBlocks starts earlier; X2 Legend and X2 Merge 2048 never remove any | [ARealMe][arealme], [ARealMe code][arealme-code], [InfinityBlocks milestones][infinity] and [removal][infinity-removal], [X2 Legend code][x2-code], [X2 Merge 2048][x2-merge] |
| Nothing above 512 leaves | This game's choice: ARealMe has no such limit, but its falling ceiling ends games, and without either a careful game could go on for ever | [ARealMe code][arealme-code] |
| Five sizes of new blocks, equally likely, 2 to 32 at first | Differs between games; the start is that of InfinityBlocks | [InfinityBlocks][infinity], [X2 Legend code][x2-code] |
| One next block, no swapping | This game's choice; previews differ between games | [X2 Legend][x2], [Number Block Shooter][number-block] |
| Game over only when the current block has no legal lane | This game's choice; triggers differ between games | [X2 Legend code][x2-code] |
| Active block first, then the scan from the top left | This game's choice; the order differs between games | [X2 Legend code][x2-code] |
| No win state, timer, boosters or rows pushed in from the top | This game's choice | |

[x2]: https://plays.org/2048-x2-legend/
[x2-code]: https://plays.org/game/2048-x2-legend/js/game.js
[arealme]: https://www.arealme.com/2048-merge-shooter/en/
[arealme-code]: https://areal.me/static/libs/2048-merge-shooter/2048-merge-shooter.20261105a.js
[x2-merge]: https://play.google.com/store/apps/details?id=com.sharfik.dev.x2merge2048
[infinity]: https://github.com/koval-kn/InfinityBlocks/blob/HEAD/gameProgress.py
[infinity-removal]: https://github.com/koval-kn/InfinityBlocks/blob/HEAD/infinityBlocks.py
[number-block]: https://apps.apple.com/us/app/number-block-shooter/id1602492455

## Examples

Lanes are L1 to L5 from the left, each listed from the top. Lanes not mentioned are empty.

1. **× 4, then a chain.** L2 = 16, 4 and L3 = 4. Shoot 4 into L3. It lands with a 4 above and a 4 on its left, so the three become 16 and slide to the top of L3. That 16 touches the 16 in L2, and they become 32. Result: L3 = 32. Score: 16 + 32 = 48.
2. **Merge away from the shot.** L1 = 16, 64 and L2 = 4, 16. Shoot 4 into L3. It merges with the 4 in L2 into 8 in L3. The 16 in L2 slides up beside the 16 in L1, and they become 32 in L1. Result: L1 = 32, 64 and L3 = 8. Score: 8 + 32 = 40.
3. **Full lane.** L3 = 2, 4, 8, 16, 32, 64, 2. A 4 is refused. A 2 is accepted and merges with the lowest block. Result: L3 = 2, 4, 8, 16, 32, 64, 4. Score: 4.
4. **Small blocks leave.** L1 = 16, L2 = 2, 16 and L3 = 1024, 512, 256, 128, 64, 32. Shoot 32 into L3. The chain runs up the lane and makes 2048, so the 2 leaves. The 16 in L2 slides up beside the 16 in L1, and they become 32 in L1. Result: L1 = 32 and L3 = 2048. Score: 64 + 128 + 256 + 512 + 1024 + 2048 + 32 = 4064. From now on new blocks are 4, 8, 16, 32 or 64.
