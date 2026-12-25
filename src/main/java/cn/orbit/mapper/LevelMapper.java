package cn.orbit.mapper;

import cn.orbit.model.Game.Level;
import java.util.List;
import org.apache.ibatis.annotations.Select;

public interface LevelMapper {
    @Select("SELECT id, name, map_text FROM game_level WHERE enabled = TRUE ORDER BY id")
    List<Level> list();

    @Select("SELECT id, name, map_text FROM game_level WHERE id = #{id} AND enabled = TRUE")
    Level find(int id);
}
