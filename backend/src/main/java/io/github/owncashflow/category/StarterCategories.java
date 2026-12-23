package io.github.owncashflow.category;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** The categories every new household starts with. After that they are ordinary data, which nothing translates. */
@Service
public class StarterCategories {

    private final CategoryRepository categoryRepository;

    StarterCategories(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    /** Call it in the transaction that creates the household. */
    public void createFor(UUID householdId, Language language) {
        language.names.forEach(name -> categoryRepository.create(householdId, name));
    }

    public enum Language {

        /** Households from before version 0.3.0 got the same names from the migration V1_4. */
        @JsonProperty("en")
        ENGLISH("Clothing", "Eating out", "Education", "Entertainment", "Gifts", "Groceries",
                "Health", "Household", "Housing", "Pets", "Transport", "Travel"),

        @JsonProperty("uk")
        UKRAINIAN("Одяг", "Кафе й ресторани", "Освіта", "Розваги", "Подарунки", "Продукти",
                "Здоров’я", "Побут", "Житло", "Домашні улюбленці", "Транспорт", "Подорожі");

        private final List<String> names;

        Language(String... names) {
            this.names = List.of(names);
        }
    }
}
