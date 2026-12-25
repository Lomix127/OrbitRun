package cn.orbit.coop;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.socket.config.annotation.*;

@Configuration
@EnableScheduling
@EnableWebSocket
public class RelayConfiguration implements WebSocketConfigurer {
    private final RoomRelay relay;
    public RelayConfiguration(RoomRelay relay) { this.relay = relay; }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(relay, "/relay");
    }
}
