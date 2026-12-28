package io.github.owncashflow.category;

import io.github.owncashflow.action.ActionLogService;
import io.github.owncashflow.action.ActionType;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.input.Names;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Service
class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ActionLogService actionLogService;
    /**
     * Instead of an annotation, because PostgreSQL refuses every further query of a transaction after a duplicate
     * name. The existing category can only be looked up once the transaction has ended.
     */
    private final TransactionTemplate transaction;

    CategoryService(
            CategoryRepository categoryRepository,
            ActionLogService actionLogService,
            PlatformTransactionManager transactionManager) {
        this.categoryRepository = categoryRepository;
        this.actionLogService = actionLogService;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    /** Those of both kinds, including archived ones. */
    List<Category> list(UUID householdId) {
        return categoryRepository.findAll(householdId);
    }

    Category add(UUID householdId, UUID actorId, CategoryKind kind, String name) {
        String checkedName = Names.checkedCategoryName(name);
        try {
            return transaction.execute(status -> {
                Category added = categoryRepository.create(householdId, kind, checkedName);
                actionLogService.record(householdId, actorId, ActionType.CATEGORY_ADDED, added.id(),
                        null, CategoryValues.of(added));
                return added;
            });
        } catch (DuplicateKeyException exception) {
            throw categoryExists(householdId, kind, checkedName);
        }
    }

    /** Renames, archives or restores a category. What is null stays as it is. Only what really changes is recorded. */
    Category change(
            UUID householdId, UUID actorId, UUID id, @Nullable String name, @Nullable Boolean archived) {
        if (name == null && archived == null) {
            throw new InvalidInputException("Send a new name, or whether the category is archived.");
        }
        String checkedName = name == null ? null : Names.checkedCategoryName(name);
        try {
            return transaction.execute(status -> {
                Category previous = categoryRepository.findLocked(householdId, id)
                        .orElseThrow(CategoryNotFoundException::new);
                Category changed = categoryRepository.change(householdId, id, checkedName, archived)
                        .orElseThrow(CategoryNotFoundException::new);
                recordChange(householdId, actorId, previous, changed);
                return changed;
            });
        } catch (DuplicateKeyException exception) {
            CategoryKind kind = categoryRepository.find(householdId, id)
                    .orElseThrow(CategoryNotFoundException::new)
                    .kind();
            throw categoryExists(householdId, kind, checkedName);
        }
    }

    /** Renaming and archiving at once are two actions. */
    private void recordChange(UUID householdId, UUID actorId, Category previous, Category changed) {
        CategoryValues newValues = CategoryValues.of(changed);
        if (!changed.name().equals(previous.name())) {
            actionLogService.record(householdId, actorId, ActionType.CATEGORY_RENAMED, changed.id(),
                    CategoryValues.of(previous), newValues);
        }
        if (changed.archived() != previous.archived()) {
            actionLogService.record(householdId, actorId,
                    changed.archived() ? ActionType.CATEGORY_ARCHIVED : ActionType.CATEGORY_RESTORED, changed.id(),
                    null, newValues);
        }
    }

    private CategoryExistsException categoryExists(UUID householdId, CategoryKind kind, String name) {
        boolean archived = categoryRepository.findByName(householdId, kind, name)
                .map(Category::archived)
                .orElse(false);
        return new CategoryExistsException(archived);
    }

    /** The household already has a category of the same kind with this name, perhaps an archived one. */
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
