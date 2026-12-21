    package com.querymind;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Main entry point for the QueryMind AI modular monolith backend.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class QueryMindApplication {

    public static void main(String[] args) {
        SpringApplication.run(QueryMindApplication.class, args);
    }
}
