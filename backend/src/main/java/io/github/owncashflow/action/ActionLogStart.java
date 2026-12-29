package io.github.owncashflow.action;

import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Records in the log of every household that the log was turned on or off since the last start, so that gaps can be
 * seen. Runs after the migrations and, unlike an ApplicationRunner, before the first request can record something.
 */
@Component
class ActionLogStart implements SmartInitializingSingleton {

    private final JdbcClient jdbcClient;
    private final ActionLogService actionLogService;

    ActionLogStart(JdbcClient jdbcClient, ActionLogService actionLogService) {
        this.jdbcClient = jdbcClient;
        this.actionLogService = actionLogService;
    }

    /** A household without any of the three actions is older than the log or was set up while it was off. */
    @Override
    public void afterSingletonsInstantiated() {
        boolean on = actionLogService.isOn();
        jdbcClient.sql("""
                        INSERT INTO action (household_id, type)
                        SELECT h.id, :newType
                        FROM household h
                        LEFT JOIN LATERAL (
                            SELECT a.type
                            FROM action a
                            WHERE a.household_id = h.id
                              AND a.type IN ('HOUSEHOLD_SET_UP', 'LOG_TURNED_ON', 'LOG_TURNED_OFF')
                            ORDER BY a.happened_at DESC, a.id DESC
                            LIMIT 1
                        ) last ON TRUE
                        WHERE (coalesce(last.type, 'LOG_TURNED_OFF') <> 'LOG_TURNED_OFF') <> :on
                        """)
                .param("newType", (on ? ActionType.LOG_TURNED_ON : ActionType.LOG_TURNED_OFF).name())
                .param("on", on)
                .update();
    }
}
