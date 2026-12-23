package io.github.owncashflow.status;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

/** Nothing listens on the configured port. Flyway is off because it would stop the app from starting. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:1/unreachable",
        "spring.datasource.hikari.connection-timeout=250",
        "spring.flyway.enabled=false"
})
@AutoConfigureMockMvc
class StatusWithoutDatabaseTest {

    @Autowired
    private MockMvc mockMvc;

    /** Replaced, because it needs a database when the app starts. */
    @MockitoBean(name = "firstOwner")
    private ApplicationRunner firstOwner;

    @Test
    void returns503WithoutInternalDetails() throws Exception {
        mockMvc.perform(get("/api/v1/status"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(content().json("""
                        {
                          "title": "Service Unavailable",
                          "status": 503,
                          "detail": "The database is unavailable."
                        }
                        """, JsonCompareMode.STRICT));
    }
}
