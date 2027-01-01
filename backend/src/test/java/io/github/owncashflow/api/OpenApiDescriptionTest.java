package io.github.owncashflow.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.media.UUIDSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.parameters.PathParameter;
import io.swagger.v3.oas.models.servers.Server;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.core.ResolvableType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JavaType;

/**
 * Writes the OpenAPI description to target/openapi.json. scripts/check compares it with the committed
 * openapi.json, and scripts/generate-api replaces that file with it.
 */
@SpringBootTest(properties = {
        // Works without a database.
        "spring.datasource.url=jdbc:postgresql://localhost:1/unreachable",
        // Spring keeps this context after the test. The cleanup, which runs every minute, would log a stack trace
        // during another test.
        "spring.session.jdbc.cleanup-cron=-",
        "spring.flyway.enabled=false",
        "springdoc.default-produces-media-type=application/json",
        "springdoc.writer-with-default-pretty-printer=true",
        "springdoc.writer-with-order-by-keys=true"
})
// Without the security filters, which deny access to the description.
@AutoConfigureMockMvc(addFilters = false)
class OpenApiDescriptionTest {

    @Autowired
    private MockMvc mockMvc;

    /** Both are replaced, because they need a database when the app starts. */
    @MockitoBean(name = "firstOwner")
    private ApplicationRunner firstOwner;

    @MockitoBean(name = "actionLogStart")
    private SmartInitializingSingleton actionLogStart;

    @Test
    void writesTheDescription() throws Exception {
        byte[] description = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
        Files.write(Path.of("target/openapi.json"), description);
    }

    @TestConfiguration
    static class DescriptionConfiguration {

        /** The version is that of the API, not of the app, so that a release doesn't change the description. */
        @Bean
        OpenAPI openApi() {
            return new OpenAPI()
                    .info(new Info().title("OwnCashFlow API").version("v1").description("""
                            Signing in, changing the password and turning on two-factor sign-in return a new \
                            session ID in the X-Auth-Token response header. Send it in a request header of the same \
                            name. Without a valid session, every endpoint except the \
                            public ones answers 401. 403 comes with a code: password-change-required, \
                            setup-required or not-allowed. A household \
                            that the caller doesn't belong to answers 404, as one that doesn't exist."""))
                    .servers(List.of(new Server().url("/")));
        }

        /** Describes problems as they are sent: extra properties such as the code are fields of their own. */
        @Bean
        OpenApiCustomizer problemCode() {
            return openApi -> {
                Map<String, Schema> fields = openApi.getComponents().getSchemas().get("ProblemDetail").getProperties();
                fields.remove("properties");
                fields.put("code", new StringSchema());
            };
        }

        /** Adds the household to the paths. The access rules read it, so no controller has a parameter for it. */
        @Bean
        OpenApiCustomizer householdInPath() {
            return openApi -> openApi.getPaths().forEach((path, endpoints) -> {
                if (path.contains("{householdId}")) {
                    endpoints.readOperations().forEach(operation -> {
                        List<Parameter> parameters = new ArrayList<>();
                        parameters.add(new PathParameter().name("householdId").schema(new UUIDSchema()));
                        if (operation.getParameters() != null) {
                            parameters.addAll(operation.getParameters());
                        }
                        operation.setParameters(parameters);
                    });
                }
            });
        }

        /** Marks the fields of records as required, or as nullable if they are {@link Nullable}. */
        @Bean
        ModelConverter requiredUnlessNullable() {
            return new ModelConverter() {
                @Override
                public Schema<?> resolve(AnnotatedType type, ModelConverterContext context, Iterator<ModelConverter> chain) {
                    Schema<?> schema = chain.hasNext() ? chain.next().resolve(type, context, chain) : null;
                    if (schema != null && schema.get$ref() != null
                            && rawClass(type.getType()) instanceof Class<?> javaType
                            && javaType.isRecord()) {
                        String name = schema.get$ref().substring(Components.COMPONENTS_SCHEMAS_REF.length());
                        Schema<?> model = context.getDefinedModels().get(name);
                        List<String> required = requiredFields(javaType);
                        model.setRequired(required);
                        allowNull(model, required);
                    }
                    return schema;
                }
            };
        }

        private static void allowNull(Schema<?> model, List<String> required) {
            model.getProperties().replaceAll((name, field) ->
                    required.contains(name) || field.getAnyOf() != null
                            ? field
                            : new Schema<>().anyOf(List.of(field, new Schema<>().types(Set.of("null")))));
        }

        /** Types inside a list or another record arrive as Jackson's own representation. */
        private static @Nullable Class<?> rawClass(Type type) {
            return type instanceof JavaType jacksonType
                    ? jacksonType.getRawClass()
                    : ResolvableType.forType(type).resolve();
        }

        private static List<String> requiredFields(Class<?> recordType) {
            return Arrays.stream(recordType.getRecordComponents())
                    .filter(component -> !component.getAnnotatedType().isAnnotationPresent(Nullable.class))
                    .map(DescriptionConfiguration::jsonName)
                    .toList();
        }

        private static String jsonName(RecordComponent component) {
            JsonProperty renamed = component.getAccessor().getAnnotation(JsonProperty.class);
            return renamed == null ? component.getName() : renamed.value();
        }
    }
}
