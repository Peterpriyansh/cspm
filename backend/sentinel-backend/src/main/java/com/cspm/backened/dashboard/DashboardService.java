package com.cspm.backened.dashboard;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import com.cspm.backened.users.UserRepository;
import com.cspm.backened.users.user;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

@Service
public class DashboardService {

    private final UserRepository userRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final CloudAccountService cloudAccountService;

    public DashboardService(
            UserRepository userRepository,
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            CloudAccountService cloudAccountService) {

        this.userRepository = userRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public DashboardResponse getDashboard(String email) {
        return getDashboard(email, null);
    }

    public DashboardResponse getDashboard(String email, Long accountId) {
        if (email == null || email.isBlank()) {
            return emptyDashboard();
        }

        Optional<CloudAccount> targetAccountOpt = cloudAccountService.resolveTargetAccount(email, accountId);
        if (targetAccountOpt.isEmpty()) {
            return emptyDashboard();
        }

        CloudAccount targetAccount = targetAccountOpt.get();

        // Strict account isolation: fetch ONLY resources and findings belonging to the selected CloudAccount
        List<CloudResource> resources = cloudResourceRepository.findByCloudAccount(targetAccount);
        List<Finding> findings = findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(targetAccount.getId());

        DashboardResponse response = new DashboardResponse();
        response.setTotalResources(resources.size());
        response.setTotalFindings(findings.size());

        long critical = findings.stream()
                .filter(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity()) && isUnresolved(f.getStatus()))
                .count();

        long high = findings.stream()
                .filter(f -> "HIGH".equalsIgnoreCase(f.getSeverity()) && isUnresolved(f.getStatus()))
                .count();

        long medium = findings.stream()
                .filter(f -> "MEDIUM".equalsIgnoreCase(f.getSeverity()) && isUnresolved(f.getStatus()))
                .count();

        long low = findings.stream()
                .filter(f -> "LOW".equalsIgnoreCase(f.getSeverity()) && isUnresolved(f.getStatus()))
                .count();

        long open = findings.stream()
                .filter(f -> "OPEN".equalsIgnoreCase(f.getStatus()))
                .count();

        long inProgress = findings.stream()
                .filter(f -> "IN_PROGRESS".equalsIgnoreCase(f.getStatus()))
                .count();

        long resolved = findings.stream()
                .filter(f -> "RESOLVED".equalsIgnoreCase(f.getStatus()))
                .count();

        long suppressed = findings.stream()
                .filter(f -> "SUPPRESSED".equalsIgnoreCase(f.getStatus()) || "ACCEPTED".equalsIgnoreCase(f.getStatus()) || "ACCEPTED_RISK".equalsIgnoreCase(f.getStatus()))
                .count();

        response.setCriticalFindings(critical);
        response.setHighFindings(high);
        response.setMediumFindings(medium);
        response.setLowFindings(low);

        response.setOpenFindings(open);
        response.setInProgressFindings(inProgress);
        response.setResolvedFindings(resolved);
        response.setSuppressedFindings(suppressed);

        // Security Posture Score: starts at 100, deducted by unresolved findings
        if (resources.isEmpty()) {
            response.setPostureScore(100);
            response.setCompliancePercentage(100);
        } else {
            long deductions = (critical * 25) + (high * 15) + (medium * 5) + (low * 2);
            int score = (int) Math.max(0, 100 - deductions);
            response.setPostureScore(score);

            int totalChecks = Math.max(1, resources.size() * 3);
            int passingChecks = Math.max(0, totalChecks - (int)(critical + high + medium));
            int compliance = Math.min(100, Math.max(0, (passingChecks * 100) / totalChecks));
            response.setCompliancePercentage(compliance);
        }

        return response;
    }

    private boolean isUnresolved(String status) {
        if (status == null) return true;
        String s = status.trim().toUpperCase();
        return !"RESOLVED".equals(s) && !"SUPPRESSED".equals(s) && !"ACCEPTED".equals(s) && !"ACCEPTED_RISK".equals(s);
    }

    private DashboardResponse emptyDashboard() {
        DashboardResponse r = new DashboardResponse();
        r.setTotalResources(0);
        r.setTotalFindings(0);
        r.setCriticalFindings(0);
        r.setHighFindings(0);
        r.setMediumFindings(0);
        r.setLowFindings(0);
        r.setOpenFindings(0);
        r.setInProgressFindings(0);
        r.setResolvedFindings(0);
        r.setSuppressedFindings(0);
        r.setPostureScore(100);
        r.setCompliancePercentage(100);
        return r;
    }
}
