package com.cspm.backened;

import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.controller.HealthController;
import com.cspm.backened.policies.PolicyController;
import com.cspm.backened.risk.RiskCenterController;
import com.cspm.backened.settings.SettingsController;
import com.cspm.backened.trends.TrendController;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
public class NewEndpointsTest {

    @Autowired
    private TrendController trendController;

    @Autowired
    private RiskCenterController riskCenterController;

    @Autowired
    private PolicyController policyController;

    @Autowired
    private SettingsController settingsController;

    @Autowired
    private HealthController healthController;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CloudAccountRepository cloudAccountRepository;

    @Autowired
    private CloudResourceRepository cloudResourceRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Authentication mockAuth(String email) {
        return new UsernamePasswordAuthenticationToken(email, null, List.of());
    }

    @Test
    @DisplayName("Health endpoint reports UP and database status")
    void testHealthEndpoint() {
        ResponseEntity<Map<String, Object>> response = healthController.health();
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Sentinel CSPM Platform", response.getBody().get("service"));
        assertEquals("UP", response.getBody().get("status"));
        assertTrue(response.getBody().containsKey("components"));
    }

    @Test
    @Transactional
    @DisplayName("Trends endpoint provides tenant-isolated trend points")
    void testTrendsEndpoint() {
        String email = "trend_tenant_" + System.currentTimeMillis() + "@test.local";
        user u = new user();
        u.setEmail(email);
        u.setName("Trend Tenant");
        u.setPassword(passwordEncoder.encode("SecretPass123!"));
        u.setRole("USER");
        userRepository.save(u);

        Authentication auth = mockAuth(email);
        ResponseEntity<List<TrendController.TrendPointDto>> response = trendController.getTrends(auth);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
    }

    @Test
    @Transactional
    @DisplayName("Risk Center calculates risk scores and factors for tenant")
    void testRiskCenterEndpoint() {
        String email = "risk_tenant_" + System.currentTimeMillis() + "@test.local";
        user u = new user();
        u.setEmail(email);
        u.setName("Risk Tenant");
        u.setPassword(passwordEncoder.encode("SecretPass123!"));
        u.setRole("USER");
        userRepository.save(u);

        Authentication auth = mockAuth(email);
        ResponseEntity<RiskCenterController.RiskCenterResponseDto> response = riskCenterController.getRiskOverview(auth);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().overallRiskScore() >= 0 && response.getBody().overallRiskScore() <= 100);
        assertNotNull(response.getBody().riskLevel());
    }

    @Test
    @Transactional
    @DisplayName("Policies endpoint maps rules to frameworks and reports compliance")
    void testPoliciesEndpoint() {
        String email = "policy_tenant_" + System.currentTimeMillis() + "@test.local";
        user u = new user();
        u.setEmail(email);
        u.setName("Policy Tenant");
        u.setPassword(passwordEncoder.encode("SecretPass123!"));
        u.setRole("USER");
        userRepository.save(u);

        Authentication auth = mockAuth(email);
        ResponseEntity<PolicyController.PoliciesOverviewResponseDto> response = policyController.getPolicies(auth);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(4, response.getBody().totalPolicies());
        assertTrue(response.getBody().overallCompliancePercentage() >= 0);
    }

    @Test
    @Transactional
    @DisplayName("Settings endpoint persists and retrieves tenant preferences")
    void testSettingsEndpoint() {
        String email = "settings_tenant_" + System.currentTimeMillis() + "@test.local";
        user u = new user();
        u.setEmail(email);
        u.setName("Settings Tenant");
        u.setPassword(passwordEncoder.encode("SecretPass123!"));
        u.setRole("USER");
        userRepository.save(u);

        Authentication auth = mockAuth(email);
        ResponseEntity<Map<String, List<SettingsController.SettingFieldDto>>> getResp = settingsController.getSettings(auth);
        assertEquals(HttpStatus.OK, getResp.getStatusCode());
        assertTrue(getResp.getBody().containsKey("Profile"));
        assertTrue(getResp.getBody().containsKey("Security"));

        // Update settings
        ResponseEntity<Map<String, Object>> updateResp = settingsController.updateSettings(
                Map.of("name", "Updated Operator", "freq", "Hourly"),
                auth
        );
        assertEquals(HttpStatus.OK, updateResp.getStatusCode());
        assertEquals(true, updateResp.getBody().get("success"));

        // Verify update persisted
        ResponseEntity<Map<String, List<SettingsController.SettingFieldDto>>> getResp2 = settingsController.getSettings(auth);
        List<SettingsController.SettingFieldDto> profile = getResp2.getBody().get("Profile");
        assertTrue(profile.stream().anyMatch(f -> "name".equals(f.key()) && "Updated Operator".equals(f.value())));
    }
}
