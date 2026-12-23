package com.querymind.ai.stream;

import java.util.function.BooleanSupplier;

/**
 * Decoupled callback sink for emitting genuine backend activity events and token deltas
 * during AI query generation without coupling domain services to SSE transport classes.
 */
public interface QueryStreamListener {

    void onActivity(ActivityEvent event);

    void onToken(String field, String delta);

    BooleanSupplier cancelledSupplier();

    QueryStreamListener NOOP = new QueryStreamListener() {
        @Override
        public void onActivity(ActivityEvent event) {
        }

        @Override
        public void onToken(String field, String delta) {
        }

        @Override
        public BooleanSupplier cancelledSupplier() {
            return () -> false;
        }
    };
}
