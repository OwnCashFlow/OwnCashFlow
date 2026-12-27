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
        language.spendings.forEach(name -> categoryRepository.create(householdId, CategoryKind.SPENDING, name));
        language.income.forEach(name -> categoryRepository.create(householdId, CategoryKind.INCOME, name));
    }

    public enum Language {

        /** Older households got the same names from the migrations V1_4 and V1_7. */
        @JsonProperty("en")
        ENGLISH(
                List.of("Clothing", "Eating out", "Education", "Entertainment", "Gifts", "Groceries",
                        "Health", "Household", "Housing", "Pets", "Transport", "Travel"),
                List.of("Benefits", "Gifts", "Interest", "Salary", "Sales", "Side job")),

        /** Older households with a Ukrainian category got the names for income from the migration V1_7. */
        @JsonProperty("uk")
        UKRAINIAN(
                List.of("Одяг", "Кафе й ресторани", "Освіта", "Розваги", "Подарунки", "Продукти",
                        "Здоров’я", "Побут", "Житло", "Домашні улюбленці", "Транспорт", "Подорожі"),
                List.of("Соціальні виплати", "Подарунки", "Відсотки", "Зарплата", "Продаж речей", "Підробіток"));

        private final List<String> spendings;
        private final List<String> income;

        Language(List<String> spendings, List<String> income) {
            this.spendings = spendings;
            this.income = income;
        }
    }
}
