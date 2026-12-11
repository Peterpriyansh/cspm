package com.cspm.backened.exception;

import com.cspm.backened.Findings.Finding;
import com.cspm.backened.users.user;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ExceptionRequestRepository
        extends JpaRepository<ExceptionRequest, Long> {

    List<ExceptionRequest> findByRequestedBy(user requestedBy);

    List<ExceptionRequest> findByFinding(Finding finding);

    Optional<ExceptionRequest> findByIdAndRequestedBy(
            Long id,
            user requestedBy
    );

    List<ExceptionRequest> findAllByOrderByRequestedAtDesc();

    @Query("SELECT e FROM ExceptionRequest e " +
           "JOIN FETCH e.finding f " +
           "JOIN FETCH f.cloudResource cr " +
           "JOIN FETCH cr.cloudAccount ca " +
           "JOIN FETCH e.requestedBy u " +
           "WHERE ca.id = :accountId " +
           "ORDER BY e.requestedAt DESC")
    List<ExceptionRequest> findAllWithDetailsByAccountId(@Param("accountId") Long accountId);

    @Query("SELECT e FROM ExceptionRequest e " +
           "JOIN FETCH e.finding f " +
           "JOIN FETCH f.cloudResource cr " +
           "JOIN FETCH cr.cloudAccount ca " +
           "JOIN FETCH e.requestedBy u " +
           "ORDER BY e.requestedAt DESC")
    List<ExceptionRequest> findAllWithDetailsOrderByRequestedAtDesc();

    @Query("SELECT e FROM ExceptionRequest e " +
           "JOIN FETCH e.finding f " +
           "JOIN FETCH f.cloudResource cr " +
           "JOIN FETCH cr.cloudAccount ca " +
           "JOIN FETCH e.requestedBy u " +
           "WHERE f.id = :findingId AND LOWER(ca.owner.email) = LOWER(:email) " +
           "ORDER BY e.requestedAt DESC")
    List<ExceptionRequest> findAllWithDetailsByFindingIdAndOwnerEmail(
            @Param("findingId") Long findingId,
            @Param("email") String email);

    @Query("SELECT e FROM ExceptionRequest e " +
           "JOIN FETCH e.finding f " +
           "JOIN FETCH f.cloudResource cr " +
           "JOIN FETCH cr.cloudAccount ca " +
           "JOIN FETCH e.requestedBy u " +
           "WHERE e.id = :id")
    Optional<ExceptionRequest> findByIdWithDetails(@Param("id") Long id);
}
