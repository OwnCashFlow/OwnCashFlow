package io.github.owncashflow.session;

import io.github.owncashflow.user.CurrentUser;
import io.github.owncashflow.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Starts the session after a password has been checked. */
@Service
class SessionStarter {

    private final UserRepository userRepository;

    SessionStarter(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Checking a password takes a while. If it was replaced or the user deactivated since, this starts no
     * session and returns nothing. The lock makes later changes wait, so that they find the session and end it.
     */
    @Transactional
    Optional<CurrentUser> start(UUID userId, String checkedPasswordHash, HttpServletRequest request) {
        if (!userRepository.lockPassword(userId).hash().equals(checkedPasswordHash)) {
            return Optional.empty();
        }
        Optional<CurrentUser> user = userRepository.findActive(userId);
        user.ifPresent(active -> SessionUser.startSession(active.id(), request));
        return user;
    }
}
