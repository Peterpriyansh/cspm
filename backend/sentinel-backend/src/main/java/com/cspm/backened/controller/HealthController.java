package com.cspm.backened.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.lang.management.ManagementFactory;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final DataSource dataSource;
    private final long startTime = System.currentTimeMillis();

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("service", "Sentinel CSPM Platform");
        response.put("version", "1.0.0");
        response.put("timestamp", Instant.now().toString());

        boolean dbHealthy = false;
        String dbDetails = "Connected";
        try (Connection conn = dataSource.getConnection()) {
            if (conn.isValid(2)) {
                dbHealthy = true;
            } else {
                dbDetails = "Connection validation timed out";
            }
        } catch (Exception e) {
            dbDetails = "Database unreachable: " + e.getClass().getSimpleName();
        }

        Map<String, Object> components = new LinkedHashMap<>();
        components.put("database", Map.of(
                "status", dbHealthy ? "UP" : "DOWN",
                "details", dbDetails
        ));

        long uptimeSec = (System.currentTimeMillis() - startTime) / 1000;
        components.put("system", Map.of(
                "uptimeSeconds", uptimeSec,
                "jvmVersion", System.getProperty("java.version"),
                "availableProcessors", Runtime.getRuntime().availableProcessors()
        ));

        response.put("status", dbHealthy ? "UP" : "DEGRADED");
        response.put("components", components);

        return dbHealthy
                ? ResponseEntity.ok(response)
                : ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(response);
    }
}
