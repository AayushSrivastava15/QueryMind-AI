# QueryMind AI

## Software Requirements Specification (SRS)

**Project:** QueryMind AI  
**Full Title:** An Intelligent Cross-Platform Natural Language Interface for Oracle and PostgreSQL Databases  
**Document Version:** 1.1  
**Status:** Updated Draft, Pending Formal Approval  
**Initial Platform:** Web Application  
**Future Platforms:** Windows and macOS Desktop Applications

---

# 1. Introduction

## 1.1 Purpose

QueryMind AI is an intelligent database interaction platform that enables users to interact with Oracle and PostgreSQL databases through natural language.

The platform will interpret user questions, retrieve relevant database schema information, generate database-specific SQL, validate operations, obtain explicit user approval, execute authorized queries and present results through tables, charts and conversational explanations.

The product will initially launch as a web application supporting cloud AI providers and Bring Your Own API Key (BYOK).

Local AI inference and native local database connectivity will be introduced in the subsequent desktop application phase.

## 1.2 Problem Statement

Traditional database interaction requires knowledge of SQL, database structures and database-specific syntax.

Non-technical users struggle to retrieve information, while developers and analysts spend considerable time writing, debugging and optimizing SQL.

AI-generated SQL introduces additional risks, including incorrect schema references, invalid joins and unintended database modifications.

QueryMind AI addresses these challenges through schema-aware AI, SQL governance, explicit approval and controlled database execution.

## 1.3 Objectives

1. Enable natural-language database interaction.
2. Support Oracle and PostgreSQL.
3. Generate accurate, schema-aware SQL.
4. Support SELECT, INSERT, UPDATE and DELETE under controlled permissions.
5. Require explicit user approval before execution.
6. Support multiple cloud AI providers.
7. Allow users to connect their own API credentials.
8. Provide a platform-managed AI API with one-time trial credits.
9. Support remote database connections in the web MVP.
10. Introduce local AI and local database connectivity through desktop applications.
11. Provide conversational interaction and analytics.
12. Benchmark AI models using online and offline evaluation.

---

# 2. Product Scope and Release Phases

## 2.1 Phase 1: Web Application MVP

The initial web application shall include:

- Natural-language database interaction.
- Oracle connectivity for network-accessible databases.
- PostgreSQL connectivity for network-accessible databases.
- Database schema discovery.
- Cloud AI provider integration.
- BYOK support.
- QueryMind-managed AI API access.
- One-time trial credit management.
- Schema-aware SQL generation.
- SELECT, INSERT, UPDATE and DELETE support.
- SQL parsing and validation.
- Explicit SQL approval.
- Controlled query execution.
- Tabular query results.
- Basic conversational context.
- Query history.
- Usage and quota dashboard.
- Basic error reporting.

Local AI inference will not be supported in the initial web release.

Native connectivity to databases running only on the user's computer will not be part of the initial web MVP.

## 2.2 Phase 2: Advanced Web Platform

Planned capabilities:

- Schema-aware retrieval-augmented generation.
- Advanced conversational context.
- Execution-guided SQL correction.
- Interactive charts and analytics.
- Query optimization suggestions.
- Online model catalogue.
- Model performance comparison.
- Advanced query history.
- Usage analytics.
- Advanced auditing.

## 2.3 Phase 3: Desktop Applications

The shared web frontend and core application interfaces shall be extended into Windows and macOS desktop applications.

Additional capabilities:

- Local AI model integration.
- Local inference runtime discovery and configuration.
- Local database connectivity.
- Native credential management.
- Local connector or native database adapter.
- Remote and local database management.
- Optional offline workflows where technically supported.

## 2.4 Research Extensions

- LLM comparison for text-to-SQL.
- Schema linking accuracy evaluation.
- Cloud versus local model benchmarking.
- Retrieval strategy evaluation.
- Cross-database SQL translation.
- Execution-guided correction.
- Safe AI-assisted database modification.

## 2.5 Out of Scope for Initial MVP

- Local AI inference through the browser.
- Native local database connectivity.
- Unrestricted database administration.
- DDL execution.
- Automatic execution without approval.
- Database replication.
- Support for all database engines.
- Unrestricted multi-tenant SaaS administration.

---

# 3. User Roles

## 3.1 Application User

Can:

- Register and authenticate.
- Configure database connections.
- Select AI usage mode.
- Connect personal API credentials.
- Consume available trial credits.
- Submit natural-language questions.
- Review generated SQL.
- Approve or reject operations.
- View results and query history.

## 3.2 Database Connection Owner

Manages authorized database connections and associated permissions.

## 3.3 Platform Administrator

Manages:

- Application configuration.
- AI provider credentials.
- Trial credit policies.
- Usage limits.
- Rate limits.
- Platform monitoring.
- Administrative controls.

## 3.4 Developer

Maintains application functionality, testing, integrations and deployment.

---

# 4. Functional Requirements

## FR-01: Authentication and User Management

The system shall:

- Support authenticated user access.
- Maintain user sessions securely.
- Associate connections and usage records with authorized users.
- Enforce access control.
- Prevent unauthorized access to other users' credentials and data.

## FR-02: Database Connection Management

The web MVP shall:

- Support Oracle and PostgreSQL.
- Support authorized network-accessible databases.
- Allow connection configuration.
- Validate connection details.
- Test database connectivity.
- Support multiple saved connections.
- Securely manage database credentials.
- Display connection status.
- Allow users to disconnect databases.

The desktop phase shall additionally support appropriate local database connections.

## FR-03: Schema Intelligence

The system shall retrieve:

- Schemas.
- Tables.
- Columns and data types.
- Primary keys.
- Foreign keys.
- Relationships.
- Indexes.
- Views.
- Constraints.

Retrieved metadata shall be used to improve SQL generation.

## FR-04: Natural Language Processing

The system shall:

- Accept natural-language questions.
- Interpret user intent.
- Identify relevant schema entities.
- Detect ambiguous questions.
- Request clarification where necessary.
- Support conversational follow-up questions.

## FR-05: AI Provider Management

The system shall provide three AI usage modes across the product lifecycle.

### Mode A: QueryMind API

- Uses platform-managed provider credentials.
- Provides one-time trial credits to eligible users.
- Enforces server-side usage limits.
- Records consumption.
- Prevents unauthorized quota bypass.
- Does not expose platform API keys to clients.

### Mode B: Bring Your Own API Key (BYOK)

- Allows users to configure their own supported AI provider credentials.
- Supports provider and model selection.
- Validates provider connectivity.
- Protects user credentials.
- Tracks provider usage where supported.
- Separates user-owned credentials from platform credentials.

### Mode C: Local AI

Introduced during the desktop application phase.

- Supports locally running AI models.
- Provides model discovery and configuration.
- Allows local inference without requiring a hosted model request.
- Reports model availability and hardware compatibility.
- Uses the common AI integration interface.

Local AI shall not be available in the initial browser-based MVP.

## FR-06: AI Model Catalogue and Benchmarking

The system should support an AI model catalogue containing:

- Provider information.
- Available models.
- Model identifiers.
- Context capabilities.
- Supported features.
- Availability information.
- Pricing information where available.
- Benchmark results.

The platform should distinguish between:

1. Provider-published model information.
2. QueryMind's own measured benchmark results.
3. User-specific live request metrics.

Model information shall be refreshed through appropriate provider documentation or supported APIs rather than relying exclusively on hardcoded model lists.

## FR-07: SQL Generation

The system shall:

- Generate database-specific SQL.
- Use relevant schema metadata.
- Support Oracle SQL.
- Support PostgreSQL SQL.
- Generate SELECT, INSERT, UPDATE and DELETE statements.
- Explain generated SQL.
- Avoid unsupported schema references.
- Request clarification when required.

## FR-08: SQL Validation and Security

The system shall:

- Parse generated SQL.
- Validate syntax where supported.
- Identify prohibited operations.
- Detect multiple statements.
- Enforce operation-level permissions.
- Check referenced database objects.
- Enforce configurable execution limits.
- Revalidate edited SQL.
- Reject operations that violate policies.

Security validation shall use structured SQL parsing and policy enforcement rather than relying exclusively on regular expressions.

## FR-09: SQL Preview and Approval

The system shall:

- Display SQL before execution.
- Identify operation type.
- Display referenced tables where possible.
- Highlight potentially destructive operations.
- Allow users to inspect and edit SQL.
- Require explicit approval.
- Bind approval to the exact SQL, connection and relevant execution context.
- Invalidate approval when the SQL changes.

## FR-10: Controlled SQL Execution

The system shall support:

- SELECT.
- INSERT.
- UPDATE.
- DELETE.

The system shall:

- Execute only approved and authorized statements.
- Apply query timeouts.
- Apply execution and result limits.
- Support transaction handling where applicable.
- Support rollback on eligible failures.
- Report affected-row information where available.
- Handle failures safely.
- Prevent unintended duplicate execution.

DDL and unrestricted administrative operations shall remain outside the MVP.

## FR-11: Data Modification Safety

For write operations, the system shall:

- Identify the intended modification.
- Validate target tables and columns.
- Highlight missing restrictive conditions.
- Provide an impact estimate where feasible.
- Present warnings.
- Require explicit approval.
- Apply transaction controls where supported.
- Record execution outcomes.

Impact estimates are not guaranteed final affected-row counts because concurrent database changes may occur.

## FR-12: Results and Visualization

The system shall:

- Display results in tables.
- Support pagination.
- Support sorting and filtering.
- Display execution information.
- Provide permitted exports.
- Support charts and visualization.
- Allow switching between table and chart views.

## FR-13: Conversational Context

The system shall:

- Maintain relevant conversation history.
- Interpret follow-up questions.
- Preserve database context.
- Prevent unauthorized context sharing.
- Handle changes in selected connection safely.

## FR-14: Query History and Auditing

The system shall:

- Record query history.
- Record approval events.
- Record execution status.
- Record database connection references.
- Record model and provider information.
- Record relevant token usage and cost where available.
- Provide authorized access to historical queries.

Credentials and unnecessary sensitive database contents shall not be stored in logs.

## FR-15: Error Handling and Correction

The system shall:

- Identify generation errors.
- Identify execution errors.
- Explain failures.
- Suggest corrections.
- Support regeneration.
- Revalidate corrected queries.
- Require fresh approval before execution.

## FR-16: Trial Credit and Usage Management

The QueryMind API shall provide an initial one-time trial credit allowance.

The system shall:

- Maintain a per-user credit ledger.
- Record credit grants and consumption.
- Enforce server-side quotas.
- Track usage by model and provider.
- Apply rate limits.
- Provide usage information to users.
- Prevent duplicate credit consumption caused by request retries.
- Support configurable trial policies.
- Support administrative quota management.

When trial credits are exhausted, the system shall inform the user and allow another configured AI usage mode.

The system shall never silently charge platform credentials after a quota is exhausted.

---

# 5. Non-Functional Requirements

## NFR-01: Security

- Least-privilege database access.
- Secure credential management.
- Encrypted communication.
- SQL parsing and policy enforcement.
- Explicit query approval.
- User and workspace isolation.
- API rate limiting.
- Secure provider key management.
- Protection against prompt injection.
- Protection against unauthorized execution.

## NFR-02: Privacy

- Cloud AI requests must follow the configured provider and privacy settings.
- Sensitive database records should not be transmitted unnecessarily.
- BYOK credentials must remain isolated per user.
- Platform credentials must remain on the server.
- Local AI in desktop mode should support local inference without external AI transmission when selected.

## NFR-03: Performance

- Efficient schema retrieval.
- Measurable model response times.
- Configurable execution timeouts.
- Efficient result pagination.
- Usage and resource monitoring.

## NFR-04: Reliability

- Handle database failures.
- Handle AI provider failures.
- Handle quota exhaustion.
- Handle local model failures in desktop mode.
- Avoid duplicate execution.
- Provide understandable errors.

## NFR-05: Maintainability

- Modular architecture.
- Shared frontend components.
- Independent database adapters.
- Provider-independent AI interfaces.
- Independent SQL validation and execution.
- Automated testing.
- Documented architectural decisions.

## NFR-06: Portability

- Web-first delivery.
- Shared frontend for future desktop applications.
- Reusable application contracts.
- Native desktop capabilities introduced through platform-specific adapters.

## NFR-07: Extensibility

The system should support future AI providers, local inference runtimes, database engines, retrieval systems and deployment configurations.

---

# 6. Core System Workflow

## Web MVP

1. User authenticates.
2. User configures a remote Oracle or PostgreSQL connection.
3. User selects QueryMind API or BYOK.
4. Application verifies the AI provider configuration.
5. System retrieves relevant database schema metadata.
6. User submits a natural-language question.
7. AI generates SQL.
8. SQL is parsed and validated.
9. User reviews the SQL.
10. User approves or rejects the operation.
11. System revalidates the approved SQL.
12. Authorized execution takes place.
13. Results and execution metadata are returned.
14. Usage and audit records are updated.

## Desktop Application

The desktop application shall reuse the common workflow while introducing:

- Local AI inference.
- Local database connectivity.
- Native credential management.
- Optional local processing workflows.

---

# 7. Logical Architecture

The architecture shall contain the following logical components:

1. Presentation Layer.
2. Application API.
3. Authentication and Session Management.
4. AI Provider Gateway.
5. AI Model Management.
6. Schema Intelligence.
7. Retrieval Engine.
8. SQL Generation Engine.
9. SQL Parser and Policy Engine.
10. Approval Manager.
11. Transaction Manager.
12. Database Adapter Layer.
13. Audit and Usage Management.
14. Benchmark and Evaluation Framework.
15. Desktop Native Integration Layer.

The initial backend should follow a modular architecture. Independent deployment of every component is not required.

---

# 8. Technology Evaluation Requirements

Technology choices shall be evaluated through controlled experiments.

Evaluation areas:

- Frontend framework.
- Backend framework.
- Cloud AI providers.
- Local AI models.
- Embedding models.
- Retrieval technologies.
- SQL parsers.
- Database drivers.
- Desktop packaging.
- Local database integration.

The evaluation shall consider accuracy, latency, cost, security, compatibility and maintainability.

No proposed technology shall be considered finalized until evaluated and explicitly approved.

---

# 9. Testing Requirements

Testing shall include:

- Unit testing.
- Integration testing.
- Oracle testing.
- PostgreSQL testing.
- AI provider testing.
- BYOK credential isolation testing.
- Trial credit enforcement testing.
- SQL generation evaluation.
- Schema linking evaluation.
- Write-operation testing.
- Transaction and rollback testing.
- Security testing.
- Approval workflow testing.
- Performance testing.
- Desktop integration testing in the later phase.

---

# 10. Initial Evaluation Metrics

Proposed targets, not achieved results:

| Metric                             |                     Target |
| ---------------------------------- | -------------------------: |
| SQL execution accuracy             |                     >= 85% |
| Schema linking accuracy            |                     >= 90% |
| Correction success                 |                     >= 80% |
| Prohibited-operation tests blocked |                       100% |
| Initial supported databases        |                          2 |
| AI deployment modes                | 3 across product lifecycle |

Additional metrics include response latency, token consumption, inference cost, trial credit consumption and local resource usage.

---

# 11. Deployment Strategy

## Phase 1: Web MVP

Cloud-hosted application with:

- QueryMind-managed AI API.
- BYOK.
- Remote Oracle and PostgreSQL connectivity.
- SQL governance and execution.

## Phase 2: Advanced Web

- Model benchmarking.
- Online model catalogue.
- Advanced retrieval.
- Conversational analytics.
- Usage dashboards.

## Phase 3: Windows and macOS Desktop

- Shared frontend.
- Native integration.
- Local AI.
- Local database connectivity.
- Remote connectivity.
- Native credential handling.

---

# 12. Open Architectural Decisions

The following remain under technical evaluation:

- Frontend technology.
- Backend framework.
- AI model selection.
- AI provider adapter implementation.
- Local inference runtime.
- Embedding models.
- Retrieval system.
- SQL parser.
- Desktop framework.
- Local connector implementation.
- Credential storage.
- Deployment architecture.
- Trial credit accounting policy details.

---

# 13. MVP Acceptance Criteria

The web MVP shall be ready for evaluation when:

1. Users can authenticate.
2. Users can connect to remote Oracle.
3. Users can connect to remote PostgreSQL.
4. Schema metadata can be retrieved.
5. Users can select QueryMind API or BYOK.
6. QueryMind API trial credits are enforced.
7. API credentials are protected.
8. Natural-language questions can be submitted.
9. Database-specific SQL can be generated.
10. SELECT, INSERT, UPDATE and DELETE are supported under configured policies.
11. SQL validation works.
12. Explicit approval is enforced.
13. Approved operations execute safely.
14. Results are displayed correctly.
15. Query history and audit records are maintained.
16. Core security tests pass.

Local AI and native local database connectivity are acceptance criteria for the later desktop release, not the web MVP.

---

**Document Version:** 1.1  
**Product Direction:** Confirmed  
**Formal SRS Approval:** Pending  
**Next Milestone:** Architecture and Technology Benchmarking
