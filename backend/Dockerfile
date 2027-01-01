# Tests run in scripts/check, not here.
FROM maven:3.10.3-eclipse-temurin-25-noble AS build
WORKDIR /workspace
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2 \
    mvn --batch-mode --no-transfer-progress -Dmaven.test.skip=true package

FROM eclipse-temurin:25.0.5.1_2-jre-noble
# Ubuntu's updates since the base image was built, which is too rarely.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade --yes && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /workspace/target/backend.jar backend.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "backend.jar"]
