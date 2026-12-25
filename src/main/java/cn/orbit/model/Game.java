package cn.orbit.model;

import java.time.LocalDateTime;
import java.util.List;

/** 页面、请求和持久层共享的不可变数据结构。 */
public final class Game {
    private Game() {}

    public enum Event { EXIT, CAUGHT }
    public enum Outcome { ESCAPED, PERFECT, CAUGHT }

    public record Level(int id, String name, String mapText) {}
    public record Point(int x, int y) {}
    public record Settings(Integer speedPct, Integer volume) {}
    public record Start(Integer levelId) {}
    public record Board(long runId, int levelId, List<String> map, int total, int speedPct, Point spawn) {}
    public record Finish(Event event, Integer collected, Long elapsedMs) {}
    public record Score(Outcome result, int collected, int total) {}
    public record Snapshot(int total, Event event, Integer collected, Long elapsedMs, Outcome result) {}
    public record History(long runId, String name, int speedPct, int total, int collected,
                          long elapsedMs, Outcome result, LocalDateTime endedAt) {
        public String duration() {
            return "%02d:%02d".formatted(elapsedMs / 60000, elapsedMs / 1000 % 60);
        }
        public String label() {
            return switch (result) {
                case ESCAPED -> "成功逃脱";
                case PERFECT -> "完美通关";
                case CAUGHT -> "被捕";
            };
        }
    }

    /** 仅在插入时由 MyBatis 回填主键。 */
    public static final class NewRun {
        public Long runId;
        public final int levelId;
        public final int total;
        public final int speedPct;

        public NewRun(int levelId, int total, int speedPct) {
            this.levelId = levelId;
            this.total = total;
            this.speedPct = speedPct;
        }
    }
}
