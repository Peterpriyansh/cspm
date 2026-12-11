package com.cspm.backened.org;

import com.cspm.backened.users.user;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "organization_memberships",
       uniqueConstraints = @UniqueConstraint(columnNames = {"organization_id", "user_id"}))
public class OrganizationMembership {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private user user;

    @Column(nullable = false, length = 50)
    private String role = "VIEWER"; // PLATFORM_ADMIN, ORG_ADMIN, SECURITY_ANALYST, REMEDIATOR, VIEWER

    @Column(name = "joined_at", nullable = false)
    private LocalDateTime joinedAt = LocalDateTime.now();

    public OrganizationMembership() {
    }

    public OrganizationMembership(Organization organization, user user, String role) {
        this.organization = organization;
        this.user = user;
        this.role = role != null ? role : "VIEWER";
        this.joinedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Organization getOrganization() {
        return organization;
    }

    public void setOrganization(Organization organization) {
        this.organization = organization;
    }

    public user getUser() {
        return user;
    }

    public void setUser(user user) {
        this.user = user;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public LocalDateTime getJoinedAt() {
        return joinedAt;
    }

    public void setJoinedAt(LocalDateTime joinedAt) {
        this.joinedAt = joinedAt;
    }
}
