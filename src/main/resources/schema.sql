CREATE TABLE IF NOT EXISTS game_level (
    id INT PRIMARY KEY,
    name VARCHAR(48) NOT NULL,
    map_text VARCHAR(4096) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS game_run (
    run_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    level_id INT NOT NULL,
    total INT NOT NULL,
    speed_pct INT NOT NULL,
    collected INT,
    elapsed_ms BIGINT,
    event_type VARCHAR(12),
    result VARCHAR(12),
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP NULL,
    FOREIGN KEY (level_id) REFERENCES game_level(id)
);

CREATE TABLE IF NOT EXISTS coop_run (
    run_id BIGINT PRIMARY KEY,
    FOREIGN KEY (run_id) REFERENCES game_run(run_id)
);

CREATE TABLE IF NOT EXISTS player_settings (
    profile_id INT PRIMARY KEY,
    speed_pct INT NOT NULL,
    volume INT NOT NULL
);
