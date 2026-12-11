package com.cspm.backened.graph;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.Findings.FindingRepository;
import com.cspm.backened.cloud.CloudAccount;
import com.cspm.backened.cloud.CloudAccountRepository;
import com.cspm.backened.cloud.CloudAccountService;
import com.cspm.backened.cloud.CloudResource;
import com.cspm.backened.cloud.CloudResourceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.*;

@RestController
@RequestMapping("/api/graph")
public class GraphController {

    private final CloudAccountRepository cloudAccountRepository;
    private final CloudResourceRepository cloudResourceRepository;
    private final FindingRepository findingRepository;
    private final CloudAccountService cloudAccountService;

    public GraphController(
            CloudAccountRepository cloudAccountRepository,
            CloudResourceRepository cloudResourceRepository,
            FindingRepository findingRepository,
            CloudAccountService cloudAccountService) {
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudResourceRepository = cloudResourceRepository;
        this.findingRepository = findingRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public record GraphNodeDto(
            String id,
            String label,
            String kind,
            String risk,
            int x,
            int y,
            String note
    ) {}

    public ResponseEntity<?> getGraph(Authentication authentication) {
        return getGraph(null, authentication);
    }

    @GetMapping
    public ResponseEntity<?> getGraph(
            @RequestParam(required = false) Long accountId,
            Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String email = authentication.getName();
        Optional<CloudAccount> targetAccount = cloudAccountService.resolveTargetAccount(email, accountId);
        List<CloudAccount> accounts = targetAccount.map(List::of).orElseGet(Collections::emptyList);
        List<CloudResource> resources = targetAccount
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
        List<Finding> findings = targetAccount
                .map(acc -> findingRepository.findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(acc.getId()))
                .orElseGet(Collections::emptyList);

        if (resources.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "nodes", Collections.emptyList(),
                    "edges", Collections.emptyList()
            ));
        }

        List<GraphNodeDto> nodes = new ArrayList<>();
        List<List<String>> edges = new ArrayList<>();

        // Group findings by resource ID
        Map<Long, List<Finding>> findingsByResource = new HashMap<>();
        for (Finding f : findings) {
            if (f.getCloudResource() != null && !"RESOLVED".equalsIgnoreCase(f.getStatus())) {
                findingsByResource.computeIfAbsent(f.getCloudResource().getId(), k -> new ArrayList<>()).add(f);
            }
        }

        // 1. Root AWS Account Node
        String rootAccountId = "acc-root";
        String accountLabel = !accounts.isEmpty() ? accounts.get(0).getAccountName() : "AWS Account";
        nodes.add(new GraphNodeDto(
                rootAccountId,
                accountLabel,
                "AWS Account",
                "INFO",
                380,
                40,
                "Primary connected cloud account"
        ));

        // 2. Discovered Resource Nodes
        int col = 0;
        int row = 0;
        int startX = 60;
        int startY = 180;
        int spacingX = 220;
        int spacingY = 130;
        int maxCols = 4;

        for (CloudResource r : resources) {
            List<Finding> resFindings = findingsByResource.getOrDefault(r.getId(), Collections.emptyList());
            String risk = "INFO";
            if (resFindings.stream().anyMatch(f -> "CRITICAL".equalsIgnoreCase(f.getSeverity()))) {
                risk = "CRITICAL";
            } else if (resFindings.stream().anyMatch(f -> "HIGH".equalsIgnoreCase(f.getSeverity()))) {
                risk = "HIGH";
            } else if (resFindings.stream().anyMatch(f -> "MEDIUM".equalsIgnoreCase(f.getSeverity()))) {
                risk = "MEDIUM";
            } else if (resFindings.stream().anyMatch(f -> "LOW".equalsIgnoreCase(f.getSeverity()))) {
                risk = "LOW";
            }

            int posX = startX + (col * spacingX);
            int posY = startY + (row * spacingY);

            String nodeId = "res-" + r.getId();
            String resName = r.getResourceName() != null ? r.getResourceName() : r.getResourceId();
            if (resName.length() > 22) {
                resName = resName.substring(0, 19) + "...";
            }

            String note = resFindings.isEmpty()
                    ? "Compliant · 0 open findings"
                    : resFindings.size() + " active security issue(s)";

            nodes.add(new GraphNodeDto(
                    nodeId,
                    resName,
                    r.getResourceType(),
                    risk,
                    posX,
                    posY,
                    note
            ));

            edges.add(List.of(rootAccountId, nodeId));

            col++;
            if (col >= maxCols) {
                col = 0;
                row++;
            }
        }

        return ResponseEntity.ok(Map.of(
                "nodes", nodes,
                "edges", edges
        ));
    }
}
