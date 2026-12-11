package com.cspm.backened.org;

import com.cspm.backened.users.user;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface OrganizationMembershipRepository extends JpaRepository<OrganizationMembership, Long> {
    List<OrganizationMembership> findByUser(user user);
    List<OrganizationMembership> findByUser_Email(String email);
    List<OrganizationMembership> findByOrganization(Organization organization);
    List<OrganizationMembership> findByOrganization_Id(Long organizationId);
    Optional<OrganizationMembership> findByOrganizationAndUser(Organization organization, user user);
    Optional<OrganizationMembership> findByOrganization_IdAndUser_Email(Long organizationId, String email);
    boolean existsByOrganizationAndUser(Organization organization, user user);
}
