package cn.orbit.mapper;

import cn.orbit.model.Game.*;
import java.util.List;
import org.apache.ibatis.annotations.*;

public interface RunMapper {
    @Insert("""
        INSERT INTO game_run (level_id, total, speed_pct)
        VALUES (#{levelId}, #{total}, #{speedPct})
        """)
    @Options(useGeneratedKeys = true, keyProperty = "runId", keyColumn = "run_id")
    void create(NewRun run);

    @Insert("INSERT INTO coop_run(run_id) VALUES (#{id})")
    void markCoop(long id);

    @Select("""
        SELECT total, event_type, collected, elapsed_ms, result
        FROM game_run WHERE run_id = #{id} FOR UPDATE
        """)
    Snapshot lock(long id);

    @Update("""
        UPDATE game_run SET event_type = #{input.event}, collected = #{input.collected},
        elapsed_ms = #{input.elapsedMs}, result = #{result}, ended_at = CURRENT_TIMESTAMP
        WHERE run_id = #{id} AND ended_at IS NULL
        """)
    int finish(@Param("id") long id, @Param("input") Finish input, @Param("result") Outcome result);

    @Select("""
        SELECT r.run_id, CASE WHEN c.run_id IS NULL THEN l.name ELSE CONCAT(l.name, ' · 双人') END,
               r.speed_pct, r.total, r.collected, r.elapsed_ms, r.result, r.ended_at
        FROM game_run r JOIN game_level l ON r.level_id = l.id
        LEFT JOIN coop_run c ON r.run_id = c.run_id
        WHERE r.ended_at IS NOT NULL ORDER BY r.ended_at DESC, r.run_id DESC
        """)
    List<History> history();
}
