package com.labresource.platform.demo;

import com.labresource.platform.billing.entity.DepartmentBudget;
import com.labresource.platform.billing.repository.DepartmentBudgetRepository;
import com.labresource.platform.equipment.entity.Equipment;
import com.labresource.platform.equipment.repository.EquipmentRepository;
import com.labresource.platform.institution.entity.Department;
import com.labresource.platform.institution.entity.Institution;
import com.labresource.platform.institution.repository.DepartmentRepository;
import com.labresource.platform.institution.repository.InstitutionRepository;
import com.labresource.platform.user.entity.User;
import com.labresource.platform.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Safely restores MREC's default departments and repairs orphaned seeded
 * references on startup if the MREC institution exists and any of its default
 * departments were removed during prior testing.
 */
@Component
@Order(20)
public class MrecSeedRecoveryRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(MrecSeedRecoveryRunner.class);
    private static final String MREC_NAME = "Malla Reddy Engineering College";

    private static final List<String> DEFAULT_MREC_DEPARTMENTS = List.of(
            "CSE / IoT Lab",
            "ECE / VLSI & Embedded Lab",
            "Mechanical / Robotics Lab"
    );

    private static final Map<String, String> SEEDED_USER_DEPARTMENTS = Map.of(
            "depthead.cse@mrec.test", "CSE / IoT Lab",
            "researcher@mrec.test", "CSE / IoT Lab",
            "manager@mrec.test", "ECE / VLSI & Embedded Lab",
            "technician@mrec.test", "ECE / VLSI & Embedded Lab"
    );

    private static final Map<String, String> SEEDED_EQUIPMENT_DEPARTMENTS = Map.of(
            "EQ-MREC-MIC-01", "ECE / VLSI & Embedded Lab",
            "EQ-MREC-OSC-02", "ECE / VLSI & Embedded Lab",
            "EQ-MREC-BIO-03", "Mechanical / Robotics Lab",
            "EQ-MREC-FPG-04", "CSE / IoT Lab",
            "EQ-MREC-CNC-05", "Mechanical / Robotics Lab"
    );

    private static final Map<String, BigDecimal> DEFAULT_DEPARTMENT_BUDGETS = Map.of(
            "CSE / IoT Lab", new BigDecimal("50000.00"),
            "ECE / VLSI & Embedded Lab", new BigDecimal("10000.00"),
            "Mechanical / Robotics Lab", new BigDecimal("5000.00")
    );

    private final InstitutionRepository institutionRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final EquipmentRepository equipmentRepository;
    private final DepartmentBudgetRepository budgetRepository;

    public MrecSeedRecoveryRunner(
            InstitutionRepository institutionRepository,
            DepartmentRepository departmentRepository,
            UserRepository userRepository,
            EquipmentRepository equipmentRepository,
            DepartmentBudgetRepository budgetRepository) {
        this.institutionRepository = institutionRepository;
        this.departmentRepository = departmentRepository;
        this.userRepository = userRepository;
        this.equipmentRepository = equipmentRepository;
        this.budgetRepository = budgetRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        Optional<Institution> mrecOpt = institutionRepository.findByNameIgnoreCase(MREC_NAME);
        if (mrecOpt.isEmpty()) {
            return;
        }
        Long instId = mrecOpt.get().getId();

        Map<String, Department> deptByName = new HashMap<>();
        for (String deptName : DEFAULT_MREC_DEPARTMENTS) {
            Department dept = departmentRepository.findByInstitutionIdAndNameIgnoreCase(instId, deptName)
                    .orElseGet(() -> {
                        log.info("Restoring missing default MREC department '{}'", deptName);
                        return departmentRepository.save(new Department(instId, deptName));
                    });
            deptByName.put(deptName, dept);
        }

        // Re-link seeded MREC users if their department assignment was cleared or invalid
        for (Map.Entry<String, String> entry : SEEDED_USER_DEPARTMENTS.entrySet()) {
            userRepository.findByEmail(entry.getKey()).ifPresent(user -> {
                Department targetDept = deptByName.get(entry.getValue());
                if (targetDept != null && isOrphanedDepartment(user.getDepartmentId(), instId)) {
                    user.setDepartmentId(targetDept.getId());
                    userRepository.save(user);
                }
            });
        }

        // Re-link seeded MREC equipment if their department assignment was cleared or invalid
        List<Equipment> mrecEquipment = equipmentRepository.findByInstitutionId(instId);
        for (Equipment eq : mrecEquipment) {
            String targetDeptName = eq.getAssetTag() != null ? SEEDED_EQUIPMENT_DEPARTMENTS.get(eq.getAssetTag()) : null;
            if (targetDeptName != null && isOrphanedDepartment(eq.getDepartmentId(), instId)) {
                Department targetDept = deptByName.get(targetDeptName);
                if (targetDept != null) {
                    eq.setDepartmentId(targetDept.getId());
                    equipmentRepository.save(eq);
                }
            }
        }

        // Ensure current fiscal year budgets exist for default MREC departments
        int fiscalYear = LocalDate.now().getYear();
        for (Map.Entry<String, BigDecimal> entry : DEFAULT_DEPARTMENT_BUDGETS.entrySet()) {
            Department dept = deptByName.get(entry.getKey());
            if (dept != null && !budgetRepository.existsByDepartmentIdAndFiscalYear(dept.getId(), fiscalYear)) {
                DepartmentBudget budget = DepartmentBudget.builder()
                        .institutionId(instId)
                        .departmentId(dept.getId())
                        .fiscalYear(fiscalYear)
                        .allocatedAmount(entry.getValue())
                        .createdAt(LocalDateTime.now())
                        .updatedAt(LocalDateTime.now())
                        .build();
                budgetRepository.save(budget);
            }
        }
    }

    private boolean isOrphanedDepartment(Long departmentId, Long institutionId) {
        if (departmentId == null) {
            return true;
        }
        return departmentRepository.findById(departmentId)
                .map(d -> !institutionId.equals(d.getInstitutionId()))
                .orElse(true);
    }
}
