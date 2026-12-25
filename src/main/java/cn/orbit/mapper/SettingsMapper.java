package cn.orbit.mapper;

import cn.orbit.model.Game.Settings;
import org.apache.ibatis.annotations.*;

public interface SettingsMapper {
    @Select("SELECT speed_pct, volume FROM player_settings WHERE profile_id = 1")
    Settings get();

    @Update("UPDATE player_settings SET speed_pct = #{speedPct}, volume = #{volume} WHERE profile_id = 1")
    void save(Settings settings);
}
