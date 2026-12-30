package io.github.owncashflow.action;

import java.time.Instant;

/** What the log keeps of a restored backup: when it was made. Written by deploy/backup.sh, not by the backend. */
public record BackupValues(Instant takenAt) implements ActionValues {
}
