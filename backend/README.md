# QueryMind AI Backend Foundation

Spring Boot 3.4.3 (Java 21, Maven) modular monolith foundation for QueryMind AI.

---

## Package Layout

```text
src/main/java/com/querymind/
├── QueryMindApplication.java                 # Spring Boot entry point
├── common/
│   ├── api/                                  # Standard ApiResponse & ApiError envelopes
│   ├── config/                               # AppProperties, CORS, correlation ID & security headers
│   └── exception/                            # Centralized @RestControllerAdvice exception handling
└── health/                                   # Foundation health-check endpoint (/api/v1/health)
```

Domain modules (`auth`, `workspace`, `connection`, `schema`, `ai`, `governance`, `execution`, `audit`) will be added in subsequent phases per [IMPLEMENTATION_ROADMAP.md](../docs/project/IMPLEMENTATION_ROADMAP.md).

---

## Configuration

Copy `.env.example` or set environment variables directly—never commit `.env` or real secrets:

- `SERVER_PORT` (default: `8080`)
- `QUERYMIND_ENV` (default: `development`)
- `QUERYMIND_APP_VERSION` (default: `0.1.0-SNAPSHOT`)
- `CORS_ALLOWED_ORIGINS` (default: `http://localhost:5173`)

---

## Windows Commands (PowerShell)

Ensure `JAVA_HOME` points to JDK 21:

```powershell
# Compile and run unit + integration tests
.\mvnw.cmd test

# Package executable JAR
.\mvnw.cmd package

# Run development server
.\mvnw.cmd spring-boot:run
```

Health endpoints:
- `GET http://localhost:8080/api/v1/health`
- `GET http://localhost:8080/actuator/health`
