package com.cspm.backened.cloud;

import com.cspm.backened.users.user;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CloudAccountRepository extends JpaRepository<CloudAccount, Long> {

    List<CloudAccount> findByOwner(user owner);

    List<CloudAccount> findByOwner_Email(String email);

    Optional<CloudAccount> findByIdAndOwner(Long id, user owner);

    Optional<CloudAccount> findByAccountIdentifierAndOwner(String accountIdentifier, user owner);

    Optional<CloudAccount> findFirstByAccountIdentifierAndOwnerOrderByLastValidatedAtDesc(String accountIdentifier, user owner);

    List<CloudAccount> findAllByAccountIdentifierAndOwner(String accountIdentifier, user owner);
}
