package com.labresource.platform.user;

import com.labresource.platform.common.security.ResourceAccessPolicy;
import com.labresource.platform.institution.repository.DepartmentRepository;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.user.controller.UserController;
import com.labresource.platform.user.entity.User;
import com.labresource.platform.user.repository.RoleRepository;
import com.labresource.platform.user.repository.UserRepository;
import com.labresource.platform.user.repository.UserRoleRepository;
import com.labresource.platform.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProfileUpdateTests {

    @Mock private UserRepository users;
    @Mock private InstitutionRepository institutions;
    @Mock private UserRoleRepository userRoles;
    @Mock private RoleRepository roles;
    @Mock private DepartmentRepository departments;
    @Mock private ResourceAccessPolicy resourceAccess;

    private UserService userService;
    private UserController userController;

    @BeforeEach
    void setUp() {
        userService = new UserService(users, institutions, userRoles, roles, departments);
        userController = new UserController(userService, resourceAccess);
    }

    private User sampleResearcher() {
        User u = new User();
        u.setId(9L);
        u.setEmail("researcher@mrec.test");
        u.setFullName("Aarav Mehta");
        u.setPhoneNumber("+91 9849099999");
        u.setInstitutionId(1L);
        u.setDepartmentId(1L);
        u.setRequestedRole("RESEARCHER_STUDENT");
        u.setMembershipStatus("APPROVED");
        u.setMembershipApproved(true);
        return u;
    }

    private Authentication mockAuth(String email) {
        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn(email);
        return auth;
    }

    @Test
    void personalProfileUpdateUpdatesFullNameAndPhoneWhilePreservingGovernedFields() {
        User existing = sampleResearcher();
        when(users.findByEmail("researcher@mrec.test")).thenReturn(Optional.of(existing));
        when(users.findById(9L)).thenReturn(Optional.of(existing));
        when(userRoles.findByUserId(9L)).thenReturn(List.of());
        when(users.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        ResponseEntity<?> res = userController.updatePersonalProfile(
                Map.of("fullName", "  Dr. Aarav Mehta  ", "phoneNumber", " +91 9988776655 "),
                mockAuth("researcher@mrec.test")
        );

        assertEquals(HttpStatus.OK, res.getStatusCode());
        Map<?, ?> body = (Map<?, ?>) res.getBody();
        assertEquals("Dr. Aarav Mehta", body.get("fullName"));
        assertEquals("+91 9988776655", body.get("phoneNumber"));
        assertEquals("researcher@mrec.test", body.get("email"));
        assertEquals(1L, body.get("institutionId"));
        assertEquals(1L, body.get("departmentId"));
    }

    @Test
    void blankOrOverlongFullNameAndInvalidPhoneAreRejected() {
        User existing = sampleResearcher();
        when(users.findByEmail("researcher@mrec.test")).thenReturn(Optional.of(existing));
        when(users.findById(9L)).thenReturn(Optional.of(existing));

        ResponseEntity<?> blankRes = userController.updatePersonalProfile(
                Map.of("fullName", "   ", "phoneNumber", "+91 9988776655"),
                mockAuth("researcher@mrec.test")
        );
        assertEquals(HttpStatus.BAD_REQUEST, blankRes.getStatusCode());

        ResponseEntity<?> longRes = userController.updatePersonalProfile(
                Map.of("fullName", "A".repeat(121)),
                mockAuth("researcher@mrec.test")
        );
        assertEquals(HttpStatus.BAD_REQUEST, longRes.getStatusCode());

        ResponseEntity<?> badPhone = userController.updatePersonalProfile(
                Map.of("fullName", "Aarav Mehta", "phoneNumber", "invalid-phone!!"),
                mockAuth("researcher@mrec.test")
        );
        assertEquals(HttpStatus.BAD_REQUEST, badPhone.getStatusCode());
    }

    @Test
    void restrictedFieldsCannotBeModifiedThroughSelfServiceProfileEndpoints() {
        Authentication auth = mock(Authentication.class);

        for (String key : List.of("email", "role", "roles", "requestedRole", "institutionId", "departmentId", "approvalStatus", "membershipStatus")) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                    userController.updatePersonalProfile(Map.of("fullName", "New Name", key, "escalated"), auth));
            assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode(), "Expected 403 for restricted key " + key);
        }

        for (String key : List.of("email", "role", "institutionId", "approvalStatus")) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                    userController.updateCurrentProfile(Map.of("fullName", "New Name", key, "escalated"), auth));
            assertEquals(HttpStatus.FORBIDDEN, ex.getStatusCode(), "Expected 403 on /me for restricted key " + key);
        }

        verifyNoInteractions(users);
    }
}
