# Modes

The app has 163 modes: the five-lane shooter, whose rules are in [rules.md](rules.md), and the 162 below. Each one opens at `#/<id>`, and its help button shows its full rules in Vietnamese.

Rules come from the linked sources. The code is our own, and so are the levels of `one-tile-left`. Where a source gives no number, such as a goal or the odds of a new tile, the number is a choice of this project. The known differences from a source are listed at the end.

## Classic boards (10)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `classic-4x4` | Cổ điển 4×4 | Bàn 4×4 quen thuộc, gộp dần tới 2048. | 2048 | [gabrielecirulli/2048](https://github.com/gabrielecirulli/2048/blob/master/js/game_manager.js) |
| `size-2x2` | Tí hon 2×2 | Chỉ có 4 ô, gộp được khối 16 là thắng. | 16 | [CyberZHG/2048](https://github.com/CyberZHG/2048), [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/) |
| `size-3x3` | Nhỏ 3×3 | Bàn 9 ô chật chội, mục tiêu 256. | 256 | [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/), [CyberZHG/2048](https://github.com/CyberZHG/2048) |
| `size-4x3` | Bàn ngang 4×3 | Bàn cổ điển bớt đi một hàng, mục tiêu 1024. | 1024 | [arxiv.org](https://arxiv.org/abs/2510.04580) |
| `size-5x4` | Bàn ngang 5×4 | Bàn cổ điển thêm một cột, mục tiêu 4096. | 4096 | This project |
| `size-5x5` | Rộng 5×5 | Thêm chỗ xoay xở, mục tiêu lên 4096. | 4096 | [apps.apple.com](https://apps.apple.com/us/app/2048-ultimate-merge-puzzle/id6756440501), [CyberZHG/2048](https://github.com/CyberZHG/2048) |
| `size-6x6` | Lớn 6×6 | Bàn 36 ô cho ván dài hơi, mục tiêu 8192. | 8192 | [apps.apple.com](https://apps.apple.com/us/app/2048-ultimate-merge-puzzle/id6756440501), [CyberZHG/2048](https://github.com/CyberZHG/2048) |
| `size-7x7` | Rất lớn 7×7 | Bàn 49 ô thoải mái, mục tiêu 8192. | 8192 | [CyberZHG/2048](https://github.com/CyberZHG/2048) |
| `size-8x8` | Khổng lồ 8×8 | Bàn 64 ô, ván rất dài tới 16384. | 16384 | [CyberZHG/2048](https://github.com/CyberZHG/2048), [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/) |
| `size-10x10` | Mênh mông 10×10 | Bàn 100 ô khó mà bí, cần kiên trì tới 16384. | 16384 | This project |

## Hexagons (15)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `hex-19` | Lục giác 19 ô | Ô lục giác, vuốt được theo 6 hướng. | 2048 | [Baiqiang/2048-hexagon2](https://github.com/Baiqiang/2048-hexagon2), [games242526/2048-hexagon](https://github.com/games242526/2048-hexagon) |
| `hex-19-double` | Lục giác, thêm 2 khối | Mỗi lượt bàn nhận hai khối mới thay vì một. | 2048 | [xujustinj/hexagonal-2048](https://github.com/xujustinj/hexagonal-2048), [jeffhou/hex-2048](https://github.com/jeffhou/hex-2048) |
| `hex-ring-18` | Lục giác bịt tâm | Ô chính giữa là bức tường chắn ngang các hàng. | 2048 | [Baiqiang/2048-hexagon](https://github.com/Baiqiang/2048-hexagon) |
| `hex-7` | Lục giác tí hon | Chỉ có 7 ô, mục tiêu 128. | 128 | [feralonsomaccari/2048-hexagon](https://github.com/feralonsomaccari/2048-hexagon), [Jacob120/hexagon_game_v2](https://github.com/Jacob120/hexagon_game_v2) |
| `hex-37` | Lục giác 37 ô | Bàn lớn, mỗi lượt thêm 3 khối, mục tiêu 8192. | 8192 | [torcoste/hex2048-svelte](https://github.com/torcoste/hex2048-svelte), [marianapatcosta/my-hex-2048-game](https://github.com/marianapatcosta/my-hex-2048-game) |
| `hex-61` | Lục giác 61 ô | Bàn khổng lồ, mỗi lượt thêm 5 khối. | 16384 | [torcoste/hex2048-svelte](https://github.com/torcoste/hex2048-svelte) |
| `hex-ring-30` | Vành lục giác 30 ô | Lõi 7 ô là tường, khối mới ra theo cụm cùng số. | 2048 | [feralonsomaccari/2048-hexagon](https://github.com/feralonsomaccari/2048-hexagon/blob/HEAD/src/config/gameConfig.ts), [feralonsomaccari/2048-hexagon](https://github.com/feralonsomaccari/2048-hexagon/blob/HEAD/src/utils/generateTiles.ts) |
| `hex-ring-42` | Vành lục giác 42 ô | Lõi 19 ô là tường, mỗi lượt thêm tới 3 khối. | 2048 | [feralonsomaccari/2048-hexagon](https://github.com/feralonsomaccari/2048-hexagon/blob/HEAD/src/config/gameConfig.ts), [feralonsomaccari/2048-hexagon](https://github.com/feralonsomaccari/2048-hexagon/blob/HEAD/src/utils/generateTiles.ts) |
| `hex-lopsided-12` | Lục giác lệch 12 ô | Bàn méo với các hàng 3, 4, 3 và 2 ô. | 512 | [Hoekri/Hexagonal-2048](https://github.com/Hoekri/Hexagonal-2048) |
| `hex-triangle-15` | Tam giác ô lục giác | 15 ô lục giác xếp thành hình tam giác chúc xuống. | 2048 | [Hoekri/Hexagonal-2048](https://github.com/Hoekri/Hexagonal-2048), [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `hex-19-ones` | Lục giác từ 1 đến 16384 | Bắt đầu từ khối 1, đường tới 16384 dài hơn hẳn. | 16384 | [rudradevbasak/16384_hex](https://github.com/rudradevbasak/16384_hex/blob/gh-pages/js/game_manager.js) |
| `hex-19-fibonacci` | Lục giác Fibonacci | Gộp hai số Fibonacci liền nhau: 2 với 3 ra 5. | 2584 | [Hoekri/Hexagonal-2048](https://github.com/Hoekri/Hexagonal-2048/blob/main/main.py) |
| `hex-19-triples` | Lục giác gộp ba | Phải có ba khối cùng số thẳng hàng mới gộp được. | 243 | [Hoekri/Hexagonal-2048](https://github.com/Hoekri/Hexagonal-2048/blob/main/main.py) |
| `hex-triples-pairs` | Lục giác, ba rồi hai | Ba khối 1 ra khối 3, từ 3 trở lên gộp theo cặp. | Không giới hạn | [Glukascewic1/yet-another-2048-variant](https://github.com/Glukascewic1/yet-another-2048-variant/blob/HEAD/js/game_manager.js), [Glukascewic1/yet-another-2048-variant](https://github.com/Glukascewic1/yet-another-2048-variant/blob/HEAD/js/grid.js) |
| `hex-twelve-ways` | Lục giác 12 hướng | Thêm 6 hướng đi qua góc ô, mục tiêu 4096. | 4096 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |

## Other board shapes (17)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `single-row` | Một hàng 21 ô | Cả bàn là một hàng dài, chỉ vuốt trái hoặc phải. | 2048 | [tiansh/2048](https://github.com/tiansh/2048) |
| `triangle-16` | Tam giác 16 ô | Ô tam giác thật, khối trượt ngoằn ngoèo theo 6 hướng. | 2048 | [Caijiqwq/triangle-2048](https://github.com/Caijiqwq/triangle-2048), [halaei/2048](https://github.com/halaei/2048) |
| `triangle-9` | Tam giác 9 ô | Tam giác nhỏ, khối mới hiện ra cũng được điểm. | 128 | [halaei/2048](https://github.com/halaei/2048/blob/master/js/have_fun.js) |
| `triangle-25` | Tam giác 25 ô | Tam giác lớn, mỗi lượt thêm hai khối 4 hoặc 8. | 2048 | [halaei/2048](https://github.com/halaei/2048/blob/master/js/have_fun.js) |
| `round-24` | Bàn tròn 24 ô | Bàn 6×6 gọt bốn góc cho tròn. | 2048 | [i8sumPi/2048-circle](https://github.com/i8sumPi/2048-circle/blob/master/move.js) |
| `diamond-13` | Bàn kim cương | 13 ô hình thoi, mục tiêu 512. | 512 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `checkerboard-13` | Bàn cờ đi chéo | Chỉ có các ô cùng màu, khối chỉ trượt chéo. | 512 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `center-block-24` | Chốt giữa 5×5 | Một khối đá cố định chắn ngay giữa bàn 5×5. | 1024 | [ar5iv.labs.arxiv.org](https://ar5iv.labs.arxiv.org/html/1505.04274) |
| `stones-6x6` | Đá ngẫu nhiên 6×6 | Mỗi ván có hai tảng đá nằm ở chỗ khác nhau. | 2048 | [marekciupak/game2048](https://github.com/marekciupak/game2048/blob/HEAD/lib/game2048/grid/row.ex), [MajoDurco/2048](https://github.com/MajoDurco/2048/blob/HEAD/server/src/game/board.ts) |
| `torus-4x4` | Bàn nối mép | Ra khỏi mép này thì vào lại từ mép đối diện. | 2048 | [byost/torus2048](https://github.com/byost/torus2048/blob/master/js/game_manager.js) |
| `tunnels` | Bàn tự đào rộng | Bắt đầu 2×2, khối đào thêm ô ở mép bàn. | 2048 | [cesoid.com](https://www.cesoid.com/2048/tunneling) |
| `crossed-boards-1` | Hai bàn chung một ô | Hai bàn 4×4 chạm góc, có chung đúng một ô. | 2048 | [Baiqiang/2048-cross](https://github.com/Baiqiang/2048-cross/blob/gh-pages/js/game_manager.js) |
| `crossed-boards-4` | Hai bàn chung bốn ô | Hai bàn 4×4 chồng lên nhau một góc 2×2. | 1024 | [Baiqiang/2048-cross2](https://github.com/Baiqiang/2048-cross2/blob/gh-pages/js/game_manager.js) |
| `twin-boards` | Hai bàn song song | Một lần vuốt điều khiển cả hai bàn 4×4. | 2048 | [Baiqiang/2048-double](https://github.com/Baiqiang/2048-double/blob/gh-pages/js/game_manager.js), [felix-lius/Dual-2048](https://github.com/felix-lius/Dual-2048) |
| `twin-boards-casual` | Hai bàn, luật thoải mái | Chỉ thua khi cả hai bàn cùng bí. | 2048 | [felix-lius/Dual-2048](https://github.com/felix-lius/Dual-2048) |
| `sphere-fusion` | Lò sao trên quả cầu | Đẩy từng khối trên mặt cầu, hợp nhất H thành Fe trong 50 lượt. | Fe | [Rayoque/stellar-fusion](https://github.com/Rayoque/stellar-fusion) |
| `sphere-isotopes` | Đồng vị trên quả cầu | Chuỗi 19 đồng vị trên mặt cầu; vài loại phân rã sau ít lượt. | Fe56 | [Rayoque/stellar-fusion](https://github.com/Rayoque/stellar-fusion/blob/HEAD/src/game/rules.ts), [dimit.me](https://dimit.me/Fe26/) |

## Three to five dimensions (7)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `cube-27` | Khối lập phương 3×3×3 | Ba lớp chồng lên nhau, đẩy được xuyên lớp. | 2048 | [joppi/2048-3D](https://github.com/joppi/2048-3D) |
| `cube-27-zeros` | Lập phương có khối 0 | Khối 0 không cho điểm, chỉ gộp được với khối 0. | 2048 | [cs.brown.edu](https://cs.brown.edu/people/awstlaur/2048-cubed/hard.html) |
| `cube-64` | Khối lập phương 4×4×4 | Bốn lớp 4×4, mỗi lượt thêm 3 khối. | 8192 | [Hanazar-Games/3D-2048-webgame](https://github.com/Hanazar-Games/3D-2048-webgame), [FarhadG/2048-cube](https://github.com/FarhadG/2048-cube) |
| `cube-27-sparks` | Lập phương tia lửa | Ghi điểm trong 200 lượt, cặp tia lửa nổ mất cả hai. | Điểm cao sau 200 lượt | [1822774284/homu-2048](https://github.com/1822774284/homu-2048) |
| `cube-27-tumble` | Lập phương lật | Lật cả khối lập phương rồi để mọi khối rơi xuống. | 2048 | [Kshitij-Banerjee/Cubiks-2048](https://github.com/Kshitij-Banerjee/Cubiks-2048) |
| `four-d-16` | Bốn chiều 2×2×2×2 | 16 ô bốn chiều, 8 hướng đẩy. | 2048 | [huonw/2048-4D](https://github.com/huonw/2048-4D) |
| `five-d-32` | Năm chiều 2×2×2×2×2 | 32 ô năm chiều, 10 hướng đẩy. | 2048 | [cesarkawakami/2048-5D](https://github.com/cesarkawakami/2048-5D) |

## Other merge rules (29)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `one-step-threes` | 1 + 2 = 3, đi từng ô | Mỗi lần vuốt, khối chỉ nhích một ô. Biết trước khối kế tiếp. | 12288 | [play.threesgame.com](http://play.threesgame.com/Threes.min.js), [en.wikipedia.org](https://en.wikipedia.org/wiki/Threes) |
| `threes-full-slide` | 1 + 2 = 3, trượt tới mép | 1 và 2 thành 3, rồi 3 với 3 thành 6, trên nền luật cổ điển. | 3072 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `run-merge-144` | Gộp cả dãy | Bao nhiêu khối bằng nhau đứng liền cũng gộp hết một lần. | 144 | [cesoid.com](https://www.cesoid.com/2048/supermerging) |
| `two-three-five` | Đúng 2, 3 hoặc 5 khối | Dãy 4, 6 hay 7 khối bằng nhau thì đứng yên. Bàn 7×7. | 180 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `pairs-then-triples` | Lượt đôi, lượt ba | Lượt này gộp hai khối, lượt sau phải đủ ba khối. | 2592 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `divisors-evolving` | Ước số biến hóa | Số chia hết cho nhau thì gộp, và khối mới đổi theo bàn chơi. | Không giới hạn | [alexfink.github.io](https://alexfink.github.io/dive/js/game_manager.js) |
| `divisors-fixed` | Ước số 2, 3, 5, 7 | Số chia hết cho nhau thì gộp, khối mới là 2, 3, 5 hoặc 7. | Không giới hạn | [alexfink.github.io](https://alexfink.github.io/dive/js/game_manager.js) |
| `common-factor` | Ước chung lớn nhất | Gộp xong số nhỏ đi, vì chỉ còn lại ước chung. | Không giới hạn | [dweymouth/divideit](https://github.com/dweymouth/divideit/blob/gh-pages/js/game_manager.js) |
| `near-miss` | Gần bằng là được | Hai số xấp xỉ nhau cũng gộp, nhưng số đích phải trúng tuyệt đối. | Số bốc thăm mỗi ván | [catbert/2047](https://github.com/catbert/2047/blob/gh-pages/js/game_manager.js) |
| `triples-81` | Bộ ba 3×3 | Phải kín cả hàng ba khối bằng nhau mới gộp được. | 27 | [Glukascewic1/3x3x3](https://github.com/Glukascewic1/3x3x3) |
| `triples-243` | Bộ ba 5×5 | Ba khối bằng nhau mới gộp, và gộp thành gấp ba. | 243 | [mishop/243](https://github.com/mishop/243), [gold5472/243](https://github.com/gold5472/243) |
| `triples-6561` | Bộ ba nối chuỗi 6×6 | Gộp liền nhiều lượt để điểm thưởng tăng dần. | 6561 | [ZeroMarker/6561](https://github.com/ZeroMarker/6561) |
| `pair-times-three` | Cặp đôi nhân ba | Hai khối bằng nhau gộp thành gấp ba chứ không gấp đôi. | 59049 | [LinInFal/2187-game](https://github.com/LinInFal/2187-game) |
| `merge-anything` | Gộp mọi cặp | Hai khối nào chạm nhau cũng gộp, nhưng phải ra đúng 2048. | 2048 | [charliew123-code.github.io](https://charliew123-code.github.io/2048/variants/mergeAny/main.js) |
| `multiply-anything` | Nhân mọi cặp | Hai khối chạm nhau thì nhân với nhau; coi chừng số 0. | 2048 | [Arthur-Milchior/2048-variants](https://github.com/Arthur-Milchior/2048-variants) |
| `no-carry` | Cộng không nhớ | Chỉ gộp hai số không trùng chữ số nhị phân nào. | 2048 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `one-apart` | Bằng hoặc hơn kém 1 | Gộp hai số bằng nhau hoặc liền kề, mục tiêu là đúng 1762. | 1762 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `neighbour-ratios` | Tỉ lệ liền kề | Gộp hai số có tỉ lệ 1:1, 1:2, 2:3, 3:4..., mục tiêu là 1845. | 1845 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `square-ratio` | Bình phương chia hết | Bình phương số nhỏ chia hết cho số lớn thì gộp. | Không giới hạn | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `double-or-triple` | Gấp đôi hoặc gấp ba | Chỉ gộp với khối gấp đôi hoặc gấp ba mình. | 3888 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `catalyst-2047` | Hai khối và số 1 | Hai khối cùng số cần thêm một khối 1 mới gộp được. | 2047 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `two-colour-2187` | Lũy thừa ba, đỏ và xanh | Hai khối cùng số chỉ gộp khi khác màu. | 2187 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `leftovers-377` | Gộp ba, còn dư một | Ba khối cùng số lên một bậc và để lại một khối nhỏ. | 377 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `leftovers-243` | Gộp đôi, còn dư một | Hai khối cùng số tách thành một khối lớn và một khối nhỏ. | 243 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `direction-rules` | Mỗi hướng một luật | Phải, xuống gộp số bằng nhau; trái, lên gộp số gấp đôi. | 1944 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `direction-rules-medium` | Mỗi hướng một luật, vừa | Bốn hướng vuốt gộp bốn tỉ lệ khác nhau. | 2160 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `direction-rules-hard` | Mỗi hướng một luật, khó | Bốn hướng, bốn tỉ lệ, có cả 1:4 và 3:4. | 2100 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `changing-ratio` | Tỉ lệ đổi dần | Cứ 4 lượt, các cặp được phép gộp lại thay đổi. | Không giới hạn | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `chain-merge` | Gộp dây chuyền | Khối vừa gộp có thể gộp tiếp ngay trong lượt. | 2048 | [voidc/3D2048](https://github.com/voidc/3D2048/blob/master/src/Logic/GameLogic.cs), [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |

## Other number chains (21)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `prime-sums` | Tổng nguyên tố | Hai hoặc ba khối gộp khi tổng của chúng là số nguyên tố. | Không giới hạn | [Guillhermm/primes](https://github.com/Guillhermm/primes) |
| `fibonacci-2584` | Dãy Fibonacci | Hai số đứng cạnh nhau trong dãy Fibonacci thì gộp. | 2584 | [oxguy3/2584](https://github.com/oxguy3/2584), [thereal23/2584](https://github.com/thereal23/2584) |
| `narayana-2745` | Đàn bò Narayana | Mỗi số gộp với số đứng trước nó hai bậc trong dãy. | 2745 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `tribonacci-1705` | Dãy Tribonacci | Ba số liên tiếp trong dãy mới gộp được, trên bàn 5×5. | 1705 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `pell-2378` | Dãy Pell | Hai khối bằng nhau cần thêm số liền trước mới gộp, bàn 5×5. | 2378 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `lucas-2207` | Dãy Lucas | Hai khối gộp khi tổng của chúng là một số Lucas. | 2207 | [Glukascewic1/2048-Pro](https://github.com/Glukascewic1/2048-Pro) |
| `factorials-5040` | Giai thừa | Leo từ 1 lên 2, 6, 24, 120, 720 rồi 5040, mỗi bậc một luật. | 5040 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `primorials-2310` | Tích các số nguyên tố | Đi qua 2, 6, 30, 210 để tới 2310 = 2·3·5·7·11. | 2310 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `powers-of-three` | Lũy thừa của 3 | Muốn lên bậc phải đi hai bước: gấp đôi rồi gấp ba. | 2187 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `powers-of-four` | Lũy thừa của 4 | Gom ba khối, thêm một khối nữa là lên bậc. Bàn 5×5. | 1024 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `powers-of-five` | Lũy thừa của 5 | Cộng dồn trong cùng một bậc, đủ 5 phần thì lên bậc. | 3125 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `powers-of-six` | Lũy thừa của 6 | Hai đường lên bậc: ba khối gấp đôi hoặc hai khối gấp ba. | 1296 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `powers-of-ten` | Lũy thừa của 10 | Như tiền lẻ: 1, 2, 5, 10, 20, 50, gom dần tới 1000. | 1000 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `any-base` | Tự chọn cơ số | Gộp bao nhiêu khối 1 thì khối mới mang cơ số bấy nhiêu. | 4 loại khối từ 1000 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `plus-minus-64` | Âm và dương | Khối trái dấu triệt tiêu thành số 0 chắn đường. | 64 và −64 | [cuviper/pm64](https://github.com/cuviper/pm64/blob/gh-pages/js/game_manager.js) |
| `two-worlds` | Hai phe trái dấu | Hai phe chung bàn 6×6, thắng bằng khối −512. | −512 | [hgentry/-512](https://github.com/hgentry/-512/blob/gh-pages/js/game_manager.js) |
| `signed-count-10` | Đếm hai phe tới 10 | Hai khối bằng nhau cần thêm một khối trái dấu mới lên số. | 10 hoặc −10 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `coins` | Đổi tiền lẻ | Gộp xu thành tờ tiền lớn hơn, mục tiêu là 20€. | 20€ | [jatekos101/20euros](https://github.com/jatekos101/20euros/blob/gh-pages/js/game_manager.js) |
| `two-starts-255` | Hai lối vào một dãy | Số 0 và số 1 đi hai đường rồi gặp nhau ở 105. | 255 | [albogdano/2048](https://github.com/albogdano/2048/blob/gh-pages/js/game_manager.js) |
| `modular-27` | Gộp lấy số dư | Cộng cả dãy khối cùng số rồi lấy số dư; dư 1 là ăn điểm. | M = 27 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `two-chains-7x7` | Hai dãy số 7×7 | Dãy 2, 4, 8... và dãy 3, 6, 12... lớn lên trên cùng một bàn. | 2048 hoặc 3072 | [BCHS-HTML-Games/2048-Multitask](https://github.com/BCHS-HTML-Games/2048-Multitask/blob/HEAD/js/game_manager.js) |

## Special tiles (14)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `operators` | Cộng trừ nhân chia | Khối số và khối dấu ghép thành phép tính. | Từ 2048 trở lên | [frankh.github.io](https://frankh.github.io/2048/js/game_manager.js) |
| `times-tiles` | Khối nhân | Khối ×2 và ×4 nhân số của khối chạm vào nó. | Từ 32K trở lên | [Baiqiang/2048-advanced](https://github.com/Baiqiang/2048-advanced/blob/gh-pages/js/game_manager.js) |
| `halving-tiles` | Khối chia đôi | Khối ÷2 làm số giảm một nửa, có khi xuống tới 1/2, 1/4. | 2048 | [hgentry/204div](https://github.com/hgentry/204div/blob/gh-pages/js/game_manager.js) |
| `multiply-between` | Nhân qua dấu × | Đặt dấu × giữa hai số để nhân chúng với nhau. | 3188646 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `plus-one-tiles` | Khối cộng thêm | Khối +1 giúp chỉnh số cho khớp, mục tiêu là đúng 1321. | 1321 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `wildcards` | Khối nhiều số | Một khối mang nhiều số, có số chung là gộp được. | 2048 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `quantum-sets` | Khối lượng tử | Khối chưa quyết mình là số nào cho tới khi gộp. | 2048 | [uhyohyo.net](https://uhyohyo.net/quantum2048/) |
| `fusion` | Lò phản ứng sao | Hợp hạch từ hydro tới sắt, vài hạt nhân sẽ phân rã. | Fe56 | [newbrict/Fe26](https://github.com/newbrict/Fe26/blob/gh-pages/js/game_manager.js) |
| `fading-tiles` | Khối chóng tàn | Khối 8, 32 và 128 biến mất nếu không kịp gộp. | 256 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium), [phenomist.wordpress.com](https://phenomist.wordpress.com/2048-variants/) |
| `half-life` | Chu kỳ bán rã | Khối từ 32 trở lên giảm một nửa nếu để lâu. | 128 | [NeilDogii/2048-halflife](https://github.com/NeilDogii/2048-halflife) |
| `half-life-easy` | Chu kỳ bán rã, dễ | Khối lớn vẫn giảm một nửa, nhưng chờ được lâu hơn. | 128 | [NeilDogii/2048-halflife](https://github.com/NeilDogii/2048-halflife) |
| `shrinking-tiles` | Khối hao dần | Mỗi lượt mọi khối giảm 1, về 0 thì biến mất. | Từ 100 trở lên | [cesoid.com](https://www.cesoid.com/2048/adjustable) |
| `splitting-tiles` | Khối tách đôi | Khối không gộp sẽ tự tách đôi ra ô trống phía sau. | 512 hoặc 1/512 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `dead-tile` | Một khối chết | Một khối ✕ trượt theo nhưng không bao giờ gộp. | 2048 | [apps.apple.com](https://apps.apple.com/us/app/2048-super-plus/id885319274), [desktopmode.pages.dev](https://desktopmode.pages.dev/post/2048-for-ios-and-android-review-ru5cx) |

## Other ways to slide (7)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `diagonal-4x4` | Chỉ trượt chéo | Bốn hướng chéo thay cho lên, xuống, trái, phải. | 128 | [Icaro-Lima/2048-diagonal](https://github.com/Icaro-Lima/2048-diagonal), [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/) |
| `eight-way-4x4` | Tám hướng | Vuốt thẳng hay vuốt chéo đều được. | 4096 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `falling-down` | Khối luôn rơi xuống | Sau mỗi lần vuốt, cả bàn tự rơi xuống đáy. | 1024 | [CyberZHG/2048](https://github.com/CyberZHG/2048/blob/master/js/application.js), [apps.apple.com](https://apps.apple.com/us/app/2048-super-plus/id885319274) |
| `ripple-slide` | Đầu xa trượt trước | Khối ở xa mép đi trước, nên hay để lại khoảng trống. | 2048 | [ar5iv.labs.arxiv.org](https://ar5iv.labs.arxiv.org/html/1505.04274) |
| `double-tap` | Vuốt hai lần mới gộp | Lần đầu chỉ trượt, lặp lại cùng hướng mới gộp. | 2048 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `no-repeat` | Không lặp hướng | Hướng vừa vuốt bị khóa trong lượt kế tiếp. | 1024 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `pass-allowed` | Được đứng yên | Có thể bỏ lượt để chờ khối mới. | 2048 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |

## Other ways to add tiles (12)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `always-two` | Chỉ có số 2 | Khối mới không bao giờ là 4, mục tiêu 4096. | 4096 | [CyberZHG/2048](https://github.com/CyberZHG/2048/blob/master/js/application.js) |
| `growing-cycle` | Khối mới cứ gấp đôi | Khối mới lần lượt là 1, 2, 4... tới 65536 rồi quay lại 1. | 256K (262144) | [charliew123-code.github.io](https://charliew123-code.github.io/2048/variants/power2/main.js), [CyberZHG/2048](https://github.com/CyberZHG/2048/blob/master/js/application.js) |
| `zero-tiles` | Khối số 0 | Thỉnh thoảng có khối 0, chỉ gộp được với khối 0 khác. | 2048 | [charliew123-code.github.io](https://charliew123-code.github.io/2048/variants/tile0/main.js), [dfmchfhf/2048](https://github.com/dfmchfhf/2048) |
| `edge-spawn` | Khối đến từ sau lưng | Khối mới luôn hiện ở mép đối diện hướng vuốt. | 2048 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `rising-pairs` | Mỗi lượt hai khối lớn dần | Bàn 6×6, khối mới có thể lớn bằng khối lớn nhất từng gộp. | 16384 | [MegaMissingno/2-2-4](https://github.com/MegaMissingno/2-2-4/blob/gh-pages/js/game_manager.js) |
| `no-luck` | Không có may rủi | Khối mới luôn là 2 và luôn hiện ở chỗ biết trước. | 2048 | [ar5iv.labs.arxiv.org](https://ar5iv.labs.arxiv.org/html/1505.04274), [jmfork/2048](https://github.com/jmfork/2048/blob/HEAD/script.js) |
| `kind-spawn` | Khối mới thân thiện | Khối mới thường giống một khối ngay bên cạnh. | 1M (1048576) | [sbeyer/2048](https://github.com/sbeyer/2048) |
| `giant-drops` | Khối 4096 từ trên trời | Hiếm khi, khối mới là một khối 4096 khổng lồ. | 2048 | [orangefreeze/random-4096-drops](https://github.com/orangefreeze/random-4096-drops) |
| `follow-largest` | Khối mới bám khối lớn nhất | Khối lớn nhất càng lớn, khối mới càng lớn theo. | 1G (1073741824) | [tk97v/2048presistent](https://github.com/tk97v/2048presistent) |
| `slow-spawns` | Khối mới đến chậm | Cứ hai lượt mới có một khối mới, mục tiêu 4096. | 4096 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `spiteful-spawn` | Khối mới chơi xấu | Khối mới luôn chen vào cạnh khối lớn nhất có thể. | 512 | [aj-r/Evil-2048](https://github.com/aj-r/Evil-2048/blob/gh-pages/js/game_manager.js) |
| `hostile-spawn` | Máy luôn phá đám | Máy tính trước nước đi của bạn để đặt khối mới tệ nhất. | 256 | [sztupy/2048-Hard](https://github.com/sztupy/2048-Hard), [ar5iv.labs.arxiv.org](https://ar5iv.labs.arxiv.org/html/2303.07266) |

## Other goals (8)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `total-2048` | Gom đủ 2048 | Thư giãn: gom mọi khối trên bàn thành một khối 2048. | 2048 | [adamharte/2048-zen](https://github.com/adamharte/2048-zen/blob/gh-pages/js/game_manager.js) |
| `cancel-to-zero` | Dọn sạch bàn | Cho khối trái dấu triệt tiêu tới khi bàn không còn gì. | Bàn trống | [glyphobet/zero](https://github.com/glyphobet/zero/blob/gh-pages/js/game_manager.js) |
| `perfect-powers` | Sưu tầm lũy thừa | Gộp 2 đến 4 khối khi tổng là một lũy thừa. | 12 lũy thừa bậc cao | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `triangular-goals` | Đích tam giác | Làm đúng số đích rồi sang đích mới; vượt đích là thua. | 378 | [mathcookie17/The-2048-Power-Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) |
| `avoid-128` | Đừng tạo khối 128 | Gộp ra 128 là thua, làm kín bàn mới thắng. | Kín bàn mà không có 128 | [true65536/65536](https://github.com/true65536/65536/blob/gh-pages/js/game_manager_dontmake128.js) |
| `lock-in` | Tự khóa mình lại | Mỗi lần gộp bị trừ điểm, hãy làm bàn kín thật nhanh. | Hết nước đi khi còn điểm | [darkstar112358/anti-2048](https://github.com/darkstar112358/anti-2048/blob/gh-pages/js/game_manager.js) |
| `full-chain-3x3` | Đủ bộ chín số | Bàn 3×3 phải có đủ 1, 2, 4... tới 256 cùng lúc. | Đủ 1, 2, 4... tới 256 | [phenomist.wordpress.com](https://phenomist.wordpress.com/2048-variants/) |
| `one-tile-left` | Giải đố: còn một khối | 20 màn cố định, gộp tất cả thành một khối duy nhất. | Giải hết 20 màn | [MCSDWVL/to11](https://github.com/MCSDWVL/to11/blob/gh-pages/js/game_manager.js) |

## Against the clock (4)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `time-rush` | Một phút | Ghi thật nhiều điểm trước khi hết 60 giây. | Càng nhiều điểm càng tốt | [CyberZHG/2048](https://github.com/CyberZHG/2048/blob/master/js/application.js), [rawg.io](https://rawg.io/games/2048-bombs) |
| `speedrun` | Chạy đua tới 512 | Gộp ra khối 512 nhanh nhất có thể. | 512 | [store.steampowered.com](https://store.steampowered.com/app/942050), [ryo24/2048-TimeAttack](https://github.com/ryo24/2048-TimeAttack/blob/HEAD/js/game_manager.js) |
| `merge-for-time` | Gộp để thêm giờ | Chỉ có 15 giây, gộp khối từ 8 trở lên để thêm giờ. | Càng nhiều điểm càng tốt | [desktopmode.pages.dev](https://desktopmode.pages.dev/post/2048-for-ios-and-android-review-ru5cx) |
| `ticking-spawns` | Khối đến không ngừng | Cứ khoảng một giây lại có thêm khối, dù bạn chưa vuốt. | 2048 | [balderdash/2048](https://github.com/balderdash/2048/blob/gh-pages/js/game_manager.js) |

## Other ways to play (18)

| Id | Name | What is different | Goal | Rules from |
| --- | --- | --- | --- | --- |
| `you-place-tiles` | Đổi vai với máy | Máy vuốt, còn bạn đặt khối mới để chặn máy. | Chặn máy trước khối 128 | [phenomist.wordpress.com](https://phenomist.wordpress.com/2048-variants/), [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/) |
| `hidden-numbers` | Nhớ số | Chỉ khối vừa hiện hoặc vừa gộp mới lộ số. | 512 | [ehzhang/2048-hardcore](https://github.com/ehzhang/2048-hardcore), [thereal58.github.io](https://thereal58.github.io/2048variants-and-more/) |
| `toolbox` | Có đồ nghề | Bảy loại đồ nghề giúp gỡ bí, gộp khối lớn để có thêm. | 2048 | [play2048.co](https://play2048.co/) |
| `two-bombs` | Một nhân đôi, một tẩy | Hai món đồ, mỗi món chỉ dùng được một lần. | 2048 | [rawg.io](https://rawg.io/games/2048-bombs) |
| `drop-pairs` | Thả khối, gộp từng cặp | Thả khối trước khi hết giờ; gộp từng cặp, liên hoàn nhân điểm. | Không giới hạn | [avalonlover1/2048-drop](https://github.com/avalonlover1/2048-drop/blob/HEAD/game.js) |
| `drop-neighbours` | Thả khối, hút bốn phía | Khối thả xuống hút mọi khối cùng số sát cạnh: ×2, ×4, ×8. | Không giới hạn | [zukahai/Drop-The-Number](https://github.com/zukahai/Drop-The-Number/blob/HEAD/src/Utils/blockMove.js), [zukahai/Drop-The-Number](https://github.com/zukahai/Drop-The-Number/blob/HEAD/src/Utils/utils.js) |
| `card-columns` | Xếp bài bốn cột | Lá trùng số gộp dồn lên; tạo 2048 thì dọn sạch cả cột. | Không giới hạn | [taingmat/2048Solitaire](https://github.com/taingmat/2048Solitaire/blob/HEAD/ConsoleSolitaire/GameStatus.java), [solitaireparadise.com](https://www.solitaireparadise.com/games_list/2048-solitaire.html) |
| `short-columns` | Xếp bài, cột ngắn | Mỗi cột chỉ chứa 5 lá và không có lượt bỏ bài nào. | Không giới hạn | [geckon/2-n_solitaire](https://github.com/geckon/2-n_solitaire/blob/HEAD/twn_solitaire/game.py) |
| `path-doubling` | Nối số bằng hoặc gấp đôi | Kéo đường qua các số bằng hoặc gấp đôi nhau để cộng dồn lại. | Không giới hạn | [Shmily-Always/2248-ByCocosCreator](https://github.com/Shmily-Always/2248-ByCocosCreator/blob/HEAD/assets/Scripts/Controler/touchControler.ts), [apps.apple.com](https://apps.apple.com/us/app/2248/id1289907271) |
| `path-equal` | Nối số bằng nhau | Kéo đường qua các khối cùng số; đường dài gấp đôi thì số gấp đôi. | 2048 | [anuragarwalkar/2248-game-assignment](https://github.com/anuragarwalkar/2248-game-assignment/blob/HEAD/src/hooks/useUpdateGridTiles.js), [apps.apple.com](https://apps.apple.com/us/app/-/id1213354902) |
| `tap-to-ten` | Chạm nhóm lên 10 | Chạm một nhóm cùng số để gộp thành một khối lớn hơn 1 đơn vị. | 10 | [ccx01/get10](https://github.com/ccx01/get10/blob/HEAD/index-done.html), [apps.apple.com](https://apps.apple.com/app/id933122979) |
| `tap-with-bombs` | Chạm nhóm có bom | Gộp nhóm cùng số lên 10; thỉnh thoảng có bom dọn chỗ giúp bạn. | 10 | [rhulha/Get10Pro](https://github.com/rhulha/Get10Pro/blob/HEAD/js/main.js) |
| `place-three` | Đặt khối, ghép ba | Đặt khối đơn và khối đôi lên bàn; 3 khối cùng số thành số tiếp theo. | Không giới hạn | [levelwinner.com](https://www.levelwinner.com/merged-tips-tricks-cheats-to-get-a-super-high-score/), [sirusgaming.com](https://sirusgaming.com/merged-review) |
| `place-three-hex` | Đặt khối lục giác, ghép ba | Ghép ba trên bàn 19 ô lục giác, khối đôi xoay được 6 hướng. | Không giới hạn | [apps.apple.com](https://apps.apple.com/us/app/-/id1151098638), [apps.apple.com](https://apps.apple.com/us/app/make7-hexa-puzzle/id1095539172) |
| `swap-three` | Đổi chỗ, ghép ba | Đổi chỗ hai khối cạnh nhau để xếp 3 khối cùng số thẳng hàng. | Không giới hạn | [MikeBellika/tile-game](https://github.com/MikeBellika/tile-game) |
| `swap-three-cylinder` | Đổi chỗ trên mặt trụ | Như đổi chỗ ghép ba, nhưng mép trái và mép phải nối liền nhau. | Không giới hạn | [HarryR/ExponenTorus](https://github.com/HarryR/ExponenTorus/blob/HEAD/src/sim.js) |
| `number-snake` | Rắn số | Rắn ăn khối số để dài ra; các đốt đuôi cùng số thì gộp lại. | 2048 | [legralltitouan/Snake2048](https://github.com/legralltitouan/Snake2048/blob/HEAD/jeu.c), [legralltitouan/Snake2048](https://github.com/legralltitouan/Snake2048/blob/HEAD/serpent.c) |
| `shooter-ceiling` | Bắn khối, trần hạ dần | Trần hạ dần theo số lượt bắn; được đổi khối tự do và có búa. | Không giới hạn | [arealme.com](https://www.arealme.com/2048-merge-shooter/en/), [areal.me](https://areal.me/static/libs/2048-merge-shooter/2048-merge-shooter.20261105a.js) |

## Credits

- [2048](https://github.com/gabrielecirulli/2048) by Gabriele Cirulli is the original game.
- [The 2048 Power Compendium](https://github.com/mathcookie17/The-2048-Power-Compendium) by mathcookie17 is the source of many merge rules here: 47 modes cite it, 44 of them alone. Its author welcomes remakes of single variants but asks people not to release the whole collection again, so its other modes are left out. Play them there.
- Every other author is linked in the tables above.

## Differences from the sources

- `half-life`, `half-life-easy`: the goal is 128. The tiles decay too fast for 2048 to be possible.
- `drop-pairs`: a piece drops by itself after 7.2 seconds. The source speeds up by level and pauses during merges.
- `ticking-spawns`: the timer starts with the first move.
- `twin-boards-casual`: follows the source's README. Its code retires a board in another way.
- `hostile-spawn`: always fully hostile; the source has a dial.
- `shooter-ceiling`: has no hammers earned by watching ads.
- `shrinking-tiles`: only the idea of tiles that lose value has a source; the board, the new tiles and the goal are ours.
- `multiply-anything`, `operators`, `path-doubling`, `prime-sums`: merges past a very large limit are held back so that numbers stay exact.

## Left out

| What | Why |
| --- | --- |
| Reskins and relabelled chains: Cupcakes, Doge, Pokemon, Periodic Table, Alphabet, 11, 12 and the like | Same rules with other pictures or labels |
| More sizes and goals on a plain board | An endless family; the common sizes from 2×2 to 10×10 are in |
| Flappy 2048, falling four-cell pieces, 2048 Balls, Chain Cube | Real-time physics or reflexes are the game |
| Snake arenas, duels, battle royale, vote-controlled boards | Need live opponents or a server |
| Orbit Merge, Circlix, Drag n Merge, Merge Plus, tube sorting, Troll 2048 | Their rules are not published well enough to rebuild |
| Fives, the broken 2×3 board, commercial level packs | No reliable rule set or level data |
| Only zeros, only dividers and other jokes | Nothing can be won, or winning is automatic |
| Undo, practice and autoplay editions | Aids, not rules; `toolbox` has an undo |
| Drop7, word games, role-playing and tower-defence hybrids | Other games |
