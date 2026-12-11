package com.cspm.backened.Findings;

import com.cspm.backened.cloud.CloudResource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FindingRepository extends JpaRepository<Finding, Long> {

    List<Finding> findByCloudResource(CloudResource cloudResource);

    Optional<Finding> findByIdAndCloudResource(
            Long id,
            CloudResource cloudResource
    );

    Optional<Finding> findByCloudResourceAndRuleId(
            CloudResource cloudResource,
            String ruleId
    );

    boolean existsByCloudResourceAndRuleIdAndStatus(
            CloudResource cloudResource,
            String ruleId,
            String status
    );

    List<Finding> findByCloudResource_CloudAccount_Owner_EmailOrderByLastSeenDesc(String email);

    @org.springframework.data.jpa.repository.Query("SELECT f FROM Finding f JOIN FETCH f.cloudResource r JOIN FETCH r.cloudAccount a WHERE LOWER(a.owner.email) = LOWER(:email) ORDER BY f.lastSeen DESC")
    List<Finding> findAllWithResourceAndAccountByEmail(@org.springframework.data.repository.query.Param("email") String email);

    @org.springframework.data.jpa.repository.Query("SELECT f FROM Finding f JOIN FETCH f.cloudResource r JOIN FETCH r.cloudAccount a WHERE a.id = :accountId ORDER BY f.lastSeen DESC")
    List<Finding> findAllWithResourceAndAccountByAccountId(@org.springframework.data.repository.query.Param("accountId") Long accountId);

    List<Finding> findByCloudResource_CloudAccount_IdOrderByLastSeenDesc(Long cloudAccountId);

    @org.springframework.data.jpa.repository.Query("SELECT f FROM Finding f JOIN FETCH f.cloudResource r JOIN FETCH r.cloudAccount a WHERE f.id = :id")
    Optional<Finding> findByIdWithResourceAndAccount(@org.springframework.data.repository.query.Param("id") Long id);

    List<Finding> findByCloudResource_CloudAccount_Id(Long cloudAccountId);

    List<Finding> findByStatus(String status);

    long countByCloudResource_CloudAccount_Owner_Email(String email);

    long countByCloudResource_CloudAccount_Owner_EmailAndSeverity(String email, String severity);

    long countByCloudResource_CloudAccount_Owner_EmailAndStatus(String email, String status);
}