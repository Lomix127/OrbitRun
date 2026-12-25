package cn.orbit.service;

import cn.orbit.model.Game.Point;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

/** 从起点按四邻格广度优先遍历，验证无需入房就能解锁并收齐。 */
public record MapRules(List<String> rows, int total, List<Point> candidates) {
    private static final int[][] DIRECTIONS = {{1,0}, {-1,0}, {0,1}, {0,-1}};

    public static MapRules parse(String source) {
        var rows = List.of(source.split("[|]", -1));
        int width = rows.get(0).length();
        int count = 0, exits = 0;
        Point start = null;
        for (int y = 0; y < rows.size(); y++) {
            String row = rows.get(y);
            if (row.length() != width || !row.matches("[#.PHEDSIAF]+")) throw invalid();
            for (int x = 0; x < width; x++) {
                switch (row.charAt(x)) {
                    case 'P' -> {
                        if (start != null) throw invalid();
                        start = new Point(x, y);
                    }
                    case '.' -> count++;
                    case 'E' -> exits++;
                }
            }
        }
        if (start == null || exits != 1 || count == 0) throw invalid();
        var queue = new ArrayDeque<Point>();
        var distance = new HashMap<Point, Integer>();
        var candidates = new ArrayList<Point>();
        queue.add(start);
        distance.put(start, 0);
        boolean nearExit = false;
        int reachable = 0;
        while (!queue.isEmpty()) {
            var p = queue.remove();
            int steps = distance.get(p);
            if (rows.get(p.y()).charAt(p.x()) == '.') reachable++;
            if (steps >= 8) candidates.add(p);
            for (int[] d : DIRECTIONS) {
                int x = p.x() + d[0], y = p.y() + d[1];
                if (x < 0 || y < 0 || x >= width || y >= rows.size()) continue;
                char c = rows.get(y).charAt(x);
                if (c == 'E') nearExit = true;
                var next = new Point(x, y);
                if (".HP".indexOf(c) >= 0 && distance.putIfAbsent(next, steps + 1) == null) queue.add(next);
            }
        }
        if (reachable != count || !nearExit || candidates.isEmpty()) throw invalid();
        return new MapRules(rows, count, List.copyOf(candidates));
    }

    public Point spawn() {
        return candidates.get(ThreadLocalRandom.current().nextInt(candidates.size()));
    }

    private static RuleViolation invalid() {
        return new RuleViolation(409, "地图不可用，请检查出口、连通性和出生距离");
    }
}
