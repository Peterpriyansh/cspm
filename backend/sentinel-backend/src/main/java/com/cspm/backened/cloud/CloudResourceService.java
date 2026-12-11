package com.cspm.backened.cloud;

import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class CloudResourceService {

    private final CloudResourceRepository cloudResourceRepository;
    private final CloudAccountRepository cloudAccountRepository;
    private final CloudAccountService cloudAccountService;

    public CloudResourceService(
            CloudResourceRepository cloudResourceRepository,
            CloudAccountRepository cloudAccountRepository,
            CloudAccountService cloudAccountService) {

        this.cloudResourceRepository = cloudResourceRepository;
        this.cloudAccountRepository = cloudAccountRepository;
        this.cloudAccountService = cloudAccountService;
    }

    public CloudResource createResource(
            Long accountId,
            String email,
            String resourceId,
            String resourceType,
            String resourceName,
            String region,
            String status,
            String configuration) {

        CloudAccount cloudAccount =
                cloudAccountRepository.findById(accountId)
                        .orElseThrow(() ->
                                new RuntimeException("Cloud account not found"));

        /*
         * BOLA / IDOR protection:
         * A user can only create resources inside a cloud account that belongs to them.
         */
        verifyOwnership(cloudAccount, email);

        CloudResource resource = new CloudResource();

        resource.setResourceId(resourceId.trim());
        resource.setResourceType(resourceType.trim().toUpperCase());
        resource.setResourceName(resourceName.trim());
        resource.setRegion(region.trim());
        resource.setStatus(status.trim().toUpperCase());
        resource.setConfiguration(configuration.trim());
        resource.setCloudAccount(cloudAccount);

        return cloudResourceRepository.save(resource);
    }

    public List<CloudResource> getMyResources(
            Long accountId,
            String email) {

        CloudAccount cloudAccount =
                cloudAccountRepository.findById(accountId)
                        .orElseThrow(() ->
                                new RuntimeException("Cloud account not found"));

        verifyOwnership(cloudAccount, email);

        return cloudResourceRepository.findByCloudAccount(cloudAccount);
    }

    public CloudResource getMyResource(
            Long accountId,
            Long resourceId,
            String email) {

        CloudAccount cloudAccount =
                cloudAccountRepository.findById(accountId)
                        .orElseThrow(() ->
                                new RuntimeException("Cloud account not found"));

        verifyOwnership(cloudAccount, email);

        return cloudResourceRepository
                .findByIdAndCloudAccount(resourceId, cloudAccount)
                .orElseThrow(() ->
                        new RuntimeException("Resource not found"));
    }

    public List<CloudResource> getAllResources(String email) {
        return getResourcesForTargetAccount(email, null);
    }

    public List<CloudResource> getResourcesForTargetAccount(String email, Long accountId) {
        if (email == null || email.isBlank()) {
            return Collections.emptyList();
        }
        return cloudAccountService.resolveTargetAccount(email, accountId)
                .map(cloudResourceRepository::findByCloudAccount)
                .orElseGet(Collections::emptyList);
    }

    private void verifyOwnership(
            CloudAccount cloudAccount,
            String email) {

        if (cloudAccount.getOwner() == null
                || !cloudAccount.getOwner()
                        .getEmail()
                        .equalsIgnoreCase(email)) {

            throw new RuntimeException("Access denied: You do not own this cloud account");
        }
    }
}
