# Pictures of the app

Every picture in `app/src/main/res/drawable-nodpi/` is made by the scripts in this folder: Blender renders it, Pillow
trims and compresses it. There are no source files besides the scripts.

```sh
# from android/, with Blender 5.3 or newer and uv on the PATH
uvx --with pillow --with fonttools python art/render.py            # everything
uvx --with pillow --with fonttools python art/render.py tile_sq    # names or prefixes
uvx --with pillow --with fonttools python art/render.py --no-render logo   # only trim and compress again
uvx --with pillow --with fonttools python art/check.py             # names, sizes, transparency, contact sheets
```

Raw renders, contact sheets and board mock-ups go to `.tmp/android/art/` in the repo root. Cycles uses the graphics
card when it finds one and says so in the log.

| File | What |
| --- | --- |
| `palette.py` | All colours |
| `kit.py` | Render setup, light, materials, block shapes, 3D digits |
| `scenes.py` | Entry point inside Blender; tiles and sockets |
| `pictures.py` | Cards, logo, icon, result pictures, background |
| `finish.py`, `render.py` | Trimming, compression, and the command that runs it all |
| `check.py` | Validation, contact sheets, mock-ups, colour-blind views |

## Art direction

Chunky enamel blocks, polished like candy, lying on a calm night table.

- **Material:** saturated enamel under a clear coat, with a round shoulder and a barely sunken, even face. 2048 is polished
  gold with a pale rim. The steps above it are jewels: deep enamel with a gold inlay, so they never look like the lower
  step of a similar hue.
- **Light:** a warm key from the upper left, a long white softbox behind for the bright line on the upper edge, a small
  one on the left for the glint, a dim fill in front so that the front edge stays darker than the face.
- **Camera:** tiles are seen from above, leaning 26 degrees, without perspective; the front edge takes the lower eighth.
  Cards share one lens, looking down 50 degrees (33 for the cube, so that the gaps between its layers show). Their
  subject sits in the middle of the picture, because the home screen trims the floor above and below it.
- **Night:** `#17132E` to `#2E2560`, blue-violet and low in contrast. Board tray `#2B2452`; the sockets are darker than it.

Lightness steps down from 2 to 64 and changes again and again above it, so that neighbours in value also differ for
people who do not see the hue. The nearest pair above 2048, 8192 and 32768, is about 8 apart (CIEDE2000) without green.

## Writing numbers on the tiles

Numbers use Baloo 2 ExtraBold in dark `#3A1D2E` or white. On the rendered face the contrast is at least 4.5 to 1.
The app draws them raised, with a lit upper edge, a darker lower side and a soft shadow.

| Step | Value | Block colour | Finish | Number |
| --- | --- | --- | --- | --- |
| 1 | 2 | `#FFEFCB` ivory | candy | dark |
| 2 | 4 | `#FFC46E` apricot | candy | dark |
| 3 | 8 | `#FF8C1C` orange | candy | dark |
| 4 | 16 | `#BA2706` vermilion | candy | white |
| 5 | 32 | `#B81A38` cherry | candy | white |
| 6 | 64 | `#7E1246` plum | candy | white |
| 7 | 128 | `#F770AE` pink | candy | dark |
| 8 | 256 | `#8D36CE` violet | candy | white |
| 9 | 512 | `#4A35B8` indigo | candy | white |
| 10 | 1024 | `#39A9F5` sky | candy | dark |
| 11 | 2048 | `#FFC928` gold | gold | dark |
| 12 | 4096 | `#056B42` emerald | jewel | white |
| 13 | 8192 | `#4FE0CC` aquamarine | jewel | dark |
| 14 | 16384 | `#0E2F76` sapphire | jewel | white |
| 15 | 32768 | `#D3C4F7` opal | jewel | dark |
| 16 | 65536 | `#8E0F2C` ruby | jewel | white |
| 17 | 131072 | `#1B1A26` onyx | jewel | white |

The centre of the top face lies **0.067 of the picture's height above the centre of the picture**, for squares and hexagons
alike. The even part of the face is about 0.77 wide and 0.70 high on a square, in parts of the picture, and 0.77 wide at
the middle of a hexagon. Text sizes that fit, in parts of the tile's width: 0.56 for one digit, 0.50 for two, 0.40 for
three, 0.32 for four, 0.26 for five, 0.215 for six. The app keeps numbers within 0.66 of the width, and lets them
grow to 0.76 on tiles so small that four digits would be narrower than 32 dp.

Tiles reach to 2 px from the edge of the picture; the gap between neighbours is up to the board. The hexagons fit a
grid of 1 by 2/sqrt(3): their rounded corners stay a little inside, while the sides run parallel to the neighbours.

The app icon and the splash icon show 2 to the power of 11 on a bright yellow block, over violet in the icon; its reach from the middle stays inside the circle that launchers
keep (132 px of 432) and inside the central two thirds of the splash picture.
