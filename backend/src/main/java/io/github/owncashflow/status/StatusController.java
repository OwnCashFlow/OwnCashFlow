package io.github.owncashflow.status;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.info.BuildProperties;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatusController {

    private static final Logger log = LoggerFactory.getLogger(StatusController.class);

    private final BuildProperties buildProperties;
    private final SchemaVersionRepository schemaVersionRepository;

    StatusController(BuildProperties buildProperties, SchemaVersionRepository schemaVersionRepository) {
        this.buildProperties = buildProperties;
        this.schemaVersionRepository = schemaVersionRepository;
    }

    @GetMapping("/api/v1/status")
    StatusResponse status() {
        return new StatusResponse(buildProperties.getVersion(), schemaVersionRepository.currentVersion());
    }

    /** The endpoint is public, so the cause goes to the log and not into the response. */
    @ExceptionHandler
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    ProblemDetail databaseUnavailable(DataAccessResourceFailureException exception) {
        log.warn("The database is unavailable: {}", exception.getMostSpecificCause().getMessage());
        return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, "The database is unavailable.");
    }

    record StatusResponse(String version, String schemaVersion) {
    }
}
