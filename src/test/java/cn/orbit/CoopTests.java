package cn.orbit;

import cn.orbit.model.Game.*;
import cn.orbit.service.RunService;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import java.io.ByteArrayInputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties="spring.datasource.url=jdbc:h2:mem:coop;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class CoopTests {
    @Autowired RunService service;
    @Autowired MockMvc mvc;

    @Test void independentSpeedAndHistory() throws Exception {
        service.save(new Settings(91, 33));
        Board board = service.start(new Start(1), true);
        assertEquals(70, board.speedPct());
        assertEquals(91, service.start(new Start(1)).speedPct());
        service.finish(board.runId(), new Finish(Event.EXIT,39,101L));
        mvc.perform(get("/records")).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("月环码头 · 双人")));
        mvc.perform(post("/api/runs/coop").contentType("application/json").content("{\"levelId\":2}"))
                .andExpect(jsonPath("$.data.speedPct").value(70));
    }

    @Test void navigatorCanReadOnlyItsOwnPages() throws Exception {
        for (String url : new String[]{"/nav","/js/navigator.js","/js/draw.js","/coop.css"}) {
            mvc.perform(get(url).with(req->{req.setRemoteAddr("192.168.1.20");return req;}))
                    .andExpect(status().isOk());
        }
        for (String url : new String[]{"/api/coop/addresses","/game/1","/records","/settings"}) {
            mvc.perform(get(url).with(req->{req.setRemoteAddr("192.168.1.20");return req;}))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/runs").with(req->{req.setRemoteAddr("192.168.1.20");return req;}))
                .andExpect(status().isForbidden());
    }

    @Test void qrContainsOnlyLocalJoinUrl() throws Exception {
        byte[] png = mvc.perform(get("/api/coop/qr").param("address","127.0.0.1").param("code","654321"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        var img = ImageIO.read(new ByteArrayInputStream(png));
        var source = new RGBLuminanceSource(300,300,img.getRGB(0,0,300,300,null,0,300));
        Result decoded = new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(source)));
        assertEquals("http://127.0.0.1:80/nav#654321", decoded.getText());
        mvc.perform(get("/api/coop/qr").param("address","example.com").param("code","654321"))
                .andExpect(status().isBadRequest());
    }
}
