package cn.orbit;

import cn.orbit.model.Game.*;
import cn.orbit.service.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=test"
})
@AutoConfigureMockMvc
class OrbitTests {
    @Autowired RunService service;
    @Autowired MockMvc mvc;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Test void listTracksEnabledLevels() throws Exception {
        jdbc.update("UPDATE game_level SET enabled = FALSE WHERE id = 2");
        try {
            mvc.perform(get("/")).andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("月环码头")))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("双子航站"))));
            mvc.perform(post("/api/runs").contentType("application/json").content("{\"levelId\":2}"))
                .andExpect(status().isNotFound());
        } finally {
            jdbc.update("UPDATE game_level SET enabled = TRUE WHERE id = 2");
        }
        mvc.perform(get("/")).andExpect(content().string(org.hamcrest.Matchers.containsString("双子航站")));
    }

    @Test void mapsAndBoundary() {
        Board b = service.start(new Start(1));
        assertEquals(55, b.total());
        assertTrue(service.start(new Start(2)).total() > 55);
        assertThrows(RuleViolation.class, () -> MapRules.parse("P.#..E"));
        assertThrows(RuleViolation.class, () -> MapRules.parse("P.E"));
        assertThrows(RuleViolation.class, () -> RunService.evaluate(101, new Finish(Event.EXIT,70,1L)));
        assertEquals(Outcome.ESCAPED, RunService.evaluate(101, new Finish(Event.EXIT,71,1L)));
        assertEquals(Outcome.CAUGHT, service.finish(b.runId(),new Finish(Event.CAUGHT,55,20L)).result());
    }

    @Test void concurrentRequests() throws Exception {
        long id = service.start(new Start(1)).runId();
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            Callable<Score> request = () -> service.finish(id, new Finish(Event.EXIT,55,1234L));
            for (var result : pool.invokeAll(java.util.Collections.nCopies(4, request))) {
                assertEquals(Outcome.PERFECT, result.get().result());
            }
        } finally {
            pool.shutdownNow();
        }
        assertEquals(1, service.history().stream().filter(h -> h.runId() == id).count());
    }

    @Test void settlementHttp() throws Exception {
        String url = "/api/runs/" + service.start(new Start(1)).runId() + "/finish";
        String body = "{\"event\":\"EXIT\",\"collected\":39,\"elapsedMs\":8200}";
        for (String value : new String[]{"38", "56", "39.5", "null","-1"}) {
            mvc.perform(post(url).contentType("application/json").content(body.replace("39",value)))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post(url).contentType("application/json").content(body.replace("8200","-1")))
                .andExpect(status().isBadRequest());
        for (int i = 0; i < 2; i++) {
            mvc.perform(post(url).contentType("application/json").content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.result").value("ESCAPED"));
        }
        mvc.perform(post(url).contentType("application/json").content(body.replace("39","55")))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/runs/99999/finish").contentType("application/json").content(body))
                .andExpect(status().isNotFound());
    }

    @Test void settingsAndStart() throws Exception {
        for (String speed : new String[]{"49","121"}) {
            mvc.perform(put("/api/settings").contentType("application/json")
                .content("{\"speedPct\":" + speed + ",\"volume\":0}")).andExpect(status().isBadRequest());
        }
        mvc.perform(put("/api/settings").contentType("application/json")
            .content("{\"speedPct\":90,\"volume\":30}")).andExpect(status().isOk());
        assertEquals(new Settings(90,30),service.settings());
        mvc.perform(post("/api/runs").contentType("application/json").content("{\"levelId\":1}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.speedPct").value(90))
            .andExpect(jsonPath("$.data.total").value(55));
    }
}
