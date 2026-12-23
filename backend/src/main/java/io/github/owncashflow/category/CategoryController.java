package io.github.owncashflow.category;

import io.github.owncashflow.category.CategoryService.CategoryExistsException;
import io.github.owncashflow.category.CategoryService.CategoryNotFoundException;
import io.github.owncashflow.input.InvalidInputException;
import io.github.owncashflow.user.CurrentUser;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The categories of the caller's household. Every member can change them. */
@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    private final CategoryService categoryService;

    CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    List<Category> categories(@AuthenticationPrincipal CurrentUser user) {
        return categoryService.list(user.membership().householdId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Category addCategory(@RequestBody AddCategoryRequest category, @AuthenticationPrincipal CurrentUser user) {
        return categoryService.add(user.membership().householdId(), category.name());
    }

    @PatchMapping("/{id}")
    Category changeCategory(
            @PathVariable UUID id,
            @RequestBody ChangeCategoryRequest change,
            @AuthenticationPrincipal CurrentUser user) {
        return categoryService.change(user.membership().householdId(), id, change.name(), change.archived());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    ProblemDetail invalidInput(InvalidInputException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.NOT_FOUND)
    ProblemDetail categoryNotFound(CategoryNotFoundException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Your household has no such category.");
    }

    @ExceptionHandler
    @ResponseStatus(HttpStatus.CONFLICT)
    ProblemDetail categoryExists(CategoryExistsException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.isArchived()
                ? "This category already exists. Restore it from the archive."
                : "This category already exists.");
        problem.setProperty("code", "category-exists");
        return problem;
    }

    record AddCategoryRequest(String name) {

        AddCategoryRequest {
            Objects.requireNonNull(name, "name");
        }
    }

    /** What is missing stays as it is. */
    record ChangeCategoryRequest(@Nullable String name, @Nullable Boolean archived) {
    }
}
