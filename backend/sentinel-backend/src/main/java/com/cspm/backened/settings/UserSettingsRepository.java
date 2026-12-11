package com.cspm.backened.settings;

import com.cspm.backened.users.user;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserSettingsRepository extends JpaRepository<UserSettings, Long> {
    Optional<UserSettings> findByUser(user user);
    Optional<UserSettings> findByUser_Email(String email);
}
