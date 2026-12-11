package com.cspm.backened.cloud;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CloudResourceRepository extends JpaRepository<CloudResource, Long> {

    List<CloudResource> findByCloudAccount(CloudAccount cloudAccount);

    Optional<CloudResource> findByIdAndCloudAccount(
            Long id,
            CloudAccount cloudAccount
    );

    Optional<CloudResource> findByResourceIdAndCloudAccount(
            String resourceId,
            CloudAccount cloudAccount
    );

    List<CloudResource> findByCloudAccount_Owner_Email(String email);

    long countByCloudAccount_Owner_Email(String email);
}