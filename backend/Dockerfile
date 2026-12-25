# Stage 1: Build Spring Boot fat JAR with Java 25 LTS and Maven
FROM maven:3.9-eclipse-temurin-25 AS builder
WORKDIR /build

COPY pom.xml ./
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B package -DskipTests

# Stage 2: Minimal Java 25 JRE runtime for AWS App Runner / ECS / EC2
FROM eclipse-temurin:25-jre AS runtime
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends unzip curl \
  && rm -rf /var/lib/apt/lists/* \
  && useradd --system --create-home --shell /usr/sbin/nologin appuser

COPY --from=builder /build/target/querymind-backend-*.jar /app/app.jar
COPY docker-entrypoint.sh /app/docker-entrypoint.sh

RUN sed -i 's/\r$//' /app/docker-entrypoint.sh \
  && chmod 755 /app/docker-entrypoint.sh \
  && chown -R appuser:appuser /app

USER appuser

ENV SERVER_PORT=8080
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${SERVER_PORT}/api/v1/health" || exit 1

ENTRYPOINT ["/app/docker-entrypoint.sh"]
