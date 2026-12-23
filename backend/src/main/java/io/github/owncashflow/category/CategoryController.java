package io.github.owncashflow.category;

import io.github.owncashflow.user.CurrentUser;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The categories of the caller's household. */
@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    private final CategoryRepository categoryRepository;

    CategoryController(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @GetMapping
    List<Category> categories(@AuthenticationPrincipal CurrentUser user) {
        return categoryRepository.findAll(user.membership().householdId());
    }
}
