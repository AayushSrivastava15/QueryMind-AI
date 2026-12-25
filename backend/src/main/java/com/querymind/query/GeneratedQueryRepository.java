package com.querymind.query;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GeneratedQueryRepository extends JpaRepository<GeneratedQueryEntity, String> {

    List<GeneratedQueryEntity> findAllBySessionIdOrderByCreatedAtAsc(String sessionId);

    long countByOwnerUserId(String ownerUserId);
}
