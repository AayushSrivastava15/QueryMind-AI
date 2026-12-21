package com.querymind.execution;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SqlExecutionRepository extends JpaRepository<SqlExecutionEntity, String> {
}
