package com.cspm.backened.org;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InvitationRepository extends JpaRepository<Invitation, Long> {
    Optional<Invitation> findByToken(String token);
    List<Invitation> findByOrganization_Id(Long organizationId);
    List<Invitation> findByEmailIgnoreCase(String email);
    Optional<Invitation> findByOrganization_IdAndEmailIgnoreCase(Long organizationId, String email);
}
