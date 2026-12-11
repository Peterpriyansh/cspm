package com.cspm.backened.scan;

import com.cspm.backened.cloud.CloudResource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ScanHistoryRepository extends JpaRepository<ScanHistory, Long> {

    List<ScanHistory> findByCloudResourceOrderByScannedAtDesc(
            CloudResource cloudResource
    );

    List<ScanHistory> findByCloudAccount_Owner_EmailOrderByScannedAtDesc(String email);

    List<ScanHistory> findByCloudAccount_IdOrderByScannedAtDesc(Long cloudAccountId);

    List<ScanHistory> findAllByOrderByScannedAtDesc();
}