package io.github.owncashflow.category;

import java.util.UUID;

/** Archived categories are no longer offered for new entries. */
record Category(UUID id, String name, boolean archived) {
}
