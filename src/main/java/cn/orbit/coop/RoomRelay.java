package cn.orbit.coop;

import com.fasterxml.jackson.databind.*;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/** 房间只中继消息，不保存游戏世界。没有对局编号和技能白名单的命令不会转发。 */
@Component
public class RoomRelay extends TextWebSocketHandler {
    private static final Set<String> COMMANDS = Set.of("UP","DOWN","LEFT","RIGHT","REVEAL","FREEZE");
    private static final long TIMEOUT_MS = 8000, RESUME_MS = 90000;
    private final SecureRandom random = new SecureRandom();
    private final ObjectMapper json;
    private final Map<String, Room> rooms = new HashMap<>();
    private final Map<WebSocketSession, Long> seen = new HashMap<>();
    private final Map<WebSocketSession, Room> joined = new HashMap<>();

    private static class Room {
        final String code;
        final String secret = UUID.randomUUID().toString();
        WebSocketSession host, phone;
        long expires;
        Room(String code) { this.code = code; }
    }

    public RoomRelay(ObjectMapper json) { this.json = json; }

    @Override
    public synchronized void afterConnectionEstablished(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(16384);
        seen.put(socket, System.currentTimeMillis());
    }

    @Override
    protected synchronized void handleTextMessage(WebSocketSession socket, TextMessage message) throws IOException {
        if (!seen.containsKey(socket)) return;
        seen.put(socket, System.currentTimeMillis());
        JsonNode data;
        try { data = json.readTree(message.getPayload()); }
        catch (IOException malformed) { reject(socket, "消息格式错误"); return; }
        String type = data.path("type").asText("");
        if ("ping".equals(type)) { send(socket, Map.of("type","pong")); return; }
        Room room = joined.get(socket);
        if (room == null) {
            if ("host".equals(type) && socket.getRemoteAddress() != null
                    && socket.getRemoteAddress().getAddress().isLoopbackAddress()) {
                host(socket, data);
            } else if ("join".equals(type)) {
                join(socket, data.path("code").asText());
            } else reject(socket, "请在电脑本机创建房间");
            return;
        }
        if ("leave".equals(type)) {
            disconnect(socket, true);
            return;
        }
        if (socket == room.host && "state".equals(type)) {
            forward(room.phone, message);
        } else if (socket == room.phone && "assist".equals(type)
                && COMMANDS.contains(data.path("command").asText()) && data.path("runId").isIntegralNumber()) {
            send(room.host, Map.of("type","assist","runId",data.get("runId").asLong(),
                    "command",data.get("command").asText()));
        }
    }

    private void host(WebSocketSession socket, JsonNode data) throws IOException {
        Room room = rooms.get(data.path("code").asText());
        if (room == null || !room.secret.equals(data.path("resume").asText())) {
            if (rooms.size() >= 64) { reject(socket, "房间已满，请稍后重试"); return; }
            String code;
            do { code = Integer.toString(100000 + random.nextInt(900000)); } while (rooms.containsKey(code));
            room = new Room(code);
            rooms.put(code, room);
        } else if (room.host != null) {
            disconnect(room.host, false);
        }
        room.host = socket;
        joined.put(socket, room);
        send(socket, Map.of("type","welcome","code",room.code,"resume",room.secret));
        publish(room);
    }

    private void join(WebSocketSession socket, String code) throws IOException {
        Room room = rooms.get(code);
        if (room == null) { reject(socket, "房间不存在或已关闭"); return; }
        if (room.phone != null) { reject(socket, "已有导航员，请稍后再试"); return; }
        room.phone = socket;
        joined.put(socket, room);
        send(socket, Map.of("type","welcome","code",code));
        publish(room);
    }

    private void publish(Room room) {
        send(room.host, Map.of("type","peer","online",room.phone != null));
        send(room.phone, Map.of("type","peer","online",room.host != null));
    }

    private void reject(WebSocketSession socket, String message) throws IOException {
        send(socket, Map.of("type","error","message",message));
        disconnect(socket, false);
    }

    private void send(WebSocketSession peer, Object data) {
        if (peer == null) return;
        try { forward(peer, new TextMessage(json.writeValueAsString(data))); }
        catch (IOException unexpected) { throw new IllegalStateException(unexpected); }
    }

    private void forward(WebSocketSession peer, TextMessage message) {
        if (peer == null || !peer.isOpen()) return;
        try { peer.sendMessage(message); }
        catch (IOException | IllegalStateException failure) { detach(peer, false); }
    }

    @Override
    public synchronized void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
        detach(socket, false);
    }

    private void detach(WebSocketSession socket, boolean leave) {
        seen.remove(socket);
        Room room = joined.remove(socket);
        if (room == null) return;
        if (room.host == socket) {
            room.host = null;
            room.expires = System.currentTimeMillis() + RESUME_MS;
            if (leave) { end(room); return; }
        } else if (room.phone == socket) room.phone = null;
        publish(room);
    }

    private void end(Room room) {
        rooms.remove(room.code);
        if (room.phone != null) {
            send(room.phone, Map.of("type","error","message","电脑已关闭房间"));
            if (room.phone != null) disconnect(room.phone, false);
        }
    }

    private void disconnect(WebSocketSession socket, boolean leave) {
        detach(socket, leave);
        try { socket.close(); } catch (IOException ignored) { /* transport already gone */ }
    }

    @Scheduled(fixedDelay=2000)
    public synchronized void sweep() {
        long now = System.currentTimeMillis();
        for (var socket : List.copyOf(seen.keySet())) {
            if (now - seen.getOrDefault(socket, now) > TIMEOUT_MS) disconnect(socket, false);
        }
        for (Room room : List.copyOf(rooms.values())) {
            if (room.host == null && now >= room.expires) end(room);
        }
    }
}
