package io.github.owncashflow.category;

import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

@Service
class CategoryService {

    private final CategoryRepository categoryRepository;

    CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    /** Includes archived ones. */
    List<Category> list(UUID householdId) {
        return categoryRepository.findAll(householdId);
    }

    Category add(UUID householdId, String name) {
        String checkedName = Names.checkedCategoryName(name);
        try {
            return categoryRepository.create(householdId, checkedName);
        } catch (DuplicateKeyException exception) {
            throw categoryExists(householdId, checkedName);
        }
    }

    /** Renames, archives or restores a category. What is null stays as it is. */
    Category change(UUID householdId, UUID id, @Nullable String name, @Nullable Boolean archived) {
        if (name == null && archived == null) {
            throw new InvalidInputException("Send a new name, or whether the category is archived.");
        }
        String checkedName = name == null ? null : Names.checkedCategoryName(name);
        try {
            return categoryRepository.change(householdId, id, checkedName, archived)
                    .orElseThrow(CategoryNotFoundException::new);
        } catch (DuplicateKeyException exception) {
            throw categoryExists(householdId, checkedName);
        }
    }

    private CategoryExistsException categoryExists(UUID householdId, String name) {
        boolean archived = categoryRepository.findByName(householdId, name).map(Category::archived).orElse(false);
        return new CategoryExistsException(archived);
    }

    /** The household already has a category with this name, perhaps an archived one. */
    static class CategoryExistsException extends RuntimeException {

        private final boolean archived;

        CategoryExistsException(boolean archived) {
            this.archived = archived;
        }

        boolean isArchived() {
            return archived;
        }
    }

    /** Also for categories of other households, so that nobody learns that they exist. */
    static class CategoryNotFoundException extends RuntimeException {
    }
}
