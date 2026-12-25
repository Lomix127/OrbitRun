INSERT INTO game_level (id, name, map_text)
SELECT 1, '月环码头', '###############|#P....#......E#|#.###.#.#####.#|#.............#|#..########...#|#....DSSISD...#|#..########.#.#|#............H#|###############'
WHERE NOT EXISTS (SELECT 1 FROM game_level WHERE id = 1);

INSERT INTO game_level (id, name, map_text)
SELECT 2, '双子航站', '###################|#P.....#....#....E#|#.####.#.##...###.#|#.................#|#..#####...#####..#|#..DSASD...DSFD...#|#..#####...#####..#|#........#........#|#.##.###.#.###.##.#|#.................#|###################'
WHERE NOT EXISTS (SELECT 1 FROM game_level WHERE id = 2);

INSERT INTO player_settings (profile_id, speed_pct, volume)
SELECT 1, 85, 35 WHERE NOT EXISTS (SELECT 1 FROM player_settings WHERE profile_id = 1);
