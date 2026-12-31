package io.github.owncashflow.account;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.github.owncashflow.user.MinPasswordLength;
import io.github.owncashflow.user.TestUsers;
import io.github.owncashflow.user.TestUsers.TestUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** The default of 12 is covered by {@link AccountEndpointTest}. */
@SpringBootTest(properties = "MIN_PASSWORD_LENGTH=30")
@AutoConfigureMockMvc
@Import(TestUsers.class)
@ExtendWith(OutputCaptureExtension.class)
class MinPasswordLengthTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestUsers testUsers;

    @Test
    void aRaisedLengthAppliesToNewPasswordsOnly() throws Exception {
        assertTrue(TestUsers.PASSWORD.length() < 30);
        TestUser user = testUsers.addMember(false);
        String token = mockMvc.perform(post("/api/v1/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\": \"%s\", \"password\": \"%s\"}"
                                .formatted(user.username(), TestUsers.PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minPasswordLength").value(30))
                .andReturn().getResponse().getHeader("X-Auth-Token");

        changePassword(token, "a".repeat(29))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail")
                        .value("The new password is too short. Use at least 30 characters."));
        changePassword(token, "a".repeat(30)).andExpect(status().isNoContent());
    }

    private ResultActions changePassword(String token, String newPassword) throws Exception {
        return mockMvc.perform(put("/api/v1/account/password")
                .header("X-Auth-Token", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\": \"%s\", \"newPassword\": \"%s\"}"
                        .formatted(TestUsers.PASSWORD, newPassword)));
    }

    @ParameterizedTest
    @CsvSource({"1, true", "11, true", "12, false", "64, false"})
    void onlyLessThan12CausesAWarning(String value, boolean warning, CapturedOutput output) {
        startWith(value).run(context -> {
            assertEquals(Integer.parseInt(value), context.getBean(MinPasswordLength.class).characters());
            assertEquals(warning, output.getAll().contains("MIN_PASSWORD_LENGTH is " + value), output.getAll());
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "65", "-1", "twelve", ""})
    void anyOtherValueStopsTheBackendAndNamesTheSetting(String value) {
        startWith(value).run(context -> {
            Throwable failure = context.getStartupFailure();
            assertNotNull(failure);
            while (failure.getCause() != null) {
                failure = failure.getCause();
            }
            assertTrue(failure.getMessage().contains("MIN_PASSWORD_LENGTH"), failure.getMessage());
            assertTrue(failure.getMessage().contains("from 1 to 64"), failure.getMessage());
        });
    }

    private static ApplicationContextRunner startWith(String value) {
        return new ApplicationContextRunner()
                .withUserConfiguration(MinPasswordLength.class)
                .withPropertyValues("MIN_PASSWORD_LENGTH=" + value);
    }
}
