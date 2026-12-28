package io.github.owncashflow.entry;

import static org.junit.jupiter.api.Assertions.assertEquals;

import io.github.owncashflow.entry.Entry.EntryCategory;
import io.github.owncashflow.entry.Entry.EntryMember;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EntryValuesTest {

    @Test
    void aRenameWhileAnEntryIsSavedIsNoChangeOfTheEntry() {
        UUID category = UUID.randomUUID();
        UUID member = UUID.randomUUID();
        EntryValues previous = values(new EntryCategory(category, "Eating out"), new EntryMember(member, "Alex"));
        EntryValues renamed = values(new EntryCategory(category, "Restaurants"), new EntryMember(member, "Sasha"));
        EntryValues others = values(
                new EntryCategory(UUID.randomUUID(), "Eating out"), new EntryMember(UUID.randomUUID(), "Alex"));

        assertEquals(previous, renamed.withUnchangedNamesOf(previous));
        assertEquals(others, others.withUnchangedNamesOf(previous));
    }

    private static EntryValues values(EntryCategory category, EntryMember member) {
        return new EntryValues(
                EntryType.SPENDING, LocalDate.of(2026, 12, 20), "5.00", "EUR", "1", RateDirection.TO_BASE, "5.00",
                category, member, null);
    }
}
