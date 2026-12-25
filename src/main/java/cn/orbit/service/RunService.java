package cn.orbit.service;

import cn.orbit.mapper.*;
import cn.orbit.model.Game.*;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RunService {
    private final LevelMapper levels;
    private final SettingsMapper settings;
    private final RunMapper runs;

    public RunService(LevelMapper levels, SettingsMapper settings, RunMapper runs) {
        this.levels = levels;
        this.settings = settings;
        this.runs = runs;
    }

    public List<Level> levels() { return levels.list(); }
    public Settings settings() { return settings.get(); }
    public List<History> history() { return runs.history(); }

    public Level level(int id) {
        Level level = levels.find(id);
        if (level == null) throw new RuleViolation(404, "关卡不存在或未开放");
        return level;
    }

    public Settings save(Settings input) {
        if (input.speedPct() == null || input.speedPct() < 50 || input.speedPct() > 120
                || input.volume() == null || input.volume() < 0 || input.volume() > 100) {
            throw new RuleViolation(400, "速度应为 50–120%，音量应为 0–100%");
        }
        settings.save(input);
        return input;
    }

    @Transactional
    public Board start(Start input) {
        return start(input, false);
    }

    @Transactional
    public Board start(Start input, boolean coop) {
        if (input.levelId() == null) throw new RuleViolation(400, "请选择关卡");
        Level level = level(input.levelId());
        var map = MapRules.parse(level.mapText());
        var run = new NewRun(level.id(), map.total(), coop ? 70 : settings.get().speedPct());
        runs.create(run);
        if (coop) runs.markCoop(run.runId);
        return new Board(run.runId, level.id(), map.rows(), run.total, run.speedPct, map.spawn());
    }

    /** 锁定这一局，确保网络重试和两个并发提交只能产生一份成绩。 */
    @Transactional
    public Score finish(long id, Finish input) {
        Snapshot row = runs.lock(id);
        if (row == null) throw new RuleViolation(404, "找不到本局记录");
        if (row.result() != null) {
            if (input.equals(new Finish(row.event(), row.collected(), row.elapsedMs()))) {
                return new Score(row.result(), row.collected(), row.total());
            }
            throw new RuleViolation(409, "本局已经以其他成绩结算");
        }
        Outcome result = evaluate(row.total(), input);
        if (runs.finish(id, input, result) != 1) throw new RuleViolation(409, "成绩已更新");
        return new Score(result, input.collected(), row.total());
    }

    public static Outcome evaluate(int total, Finish input) {
        if (input.event() == null || input.elapsedMs() == null || input.elapsedMs() < 0
                || input.collected() == null || input.collected() < 0 || input.collected() > total) {
            throw new RuleViolation(400, "请检查事件、收集数与耗时");
        }
        if (input.event() == Event.CAUGHT) return Outcome.CAUGHT;
        if (10L * input.collected() < 7L * total) throw new RuleViolation(400, "尚未达到 70% 门槛");
        return input.collected() == total ? Outcome.PERFECT : Outcome.ESCAPED;
    }
}
