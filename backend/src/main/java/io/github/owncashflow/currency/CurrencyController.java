package io.github.owncashflow.currency;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CurrencyController {

    @GetMapping("/api/v1/currencies")
    List<String> currencies() {
        return Currencies.codes();
    }
}
