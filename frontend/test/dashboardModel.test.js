import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeInstitutionDashboard,
  normalizeLifecycleItem,
  normalizeManagerDashboard,
  normalizeProcurementRecommendation,
  normalizeSystemMonitoring,
} from '../src/access/dashboardModel.js'

test('normalizeManagerDashboard maps backend DashboardDTOs ManagerDashboardResponse accurately', () => {
  const backendPayload = {
    reportingDays: 30,
    scope: 'DEPARTMENT',
    departmentId: 2,
    departmentName: 'ECE / VLSI & Embedded Lab',
    utilizationAgainstTarget: {
      averageUtilization: 14.3,
      targetUtilization: 70.0,
      gap: -55.7,
      bookedHours: 49.0,
      totalAvailableHours: 342.9,
    },
    utilizationHeatmap: [
      { dayOfWeek: 'MONDAY', hourOfDay: 9, bookingCount: 2 },
      { dayOfWeek: 'WEDNESDAY', hourOfDay: 14, bookingCount: 1 },
    ],
    bookingAdoptionPercentage: 66.7,
    noShowRate: 4.5,
    highDemandEquipment: [
      { equipmentId: 1, equipmentName: 'Confocal Microscope', category: 'Imaging', bookingCount: 5, utilizationRate: 21.0, waitlistCount: 3, hoursUsed: 38.0 },
    ],
    openWorkOrdersBySeverity: { CRITICAL: 1, HIGH: 2, MEDIUM: 1, LOW: 0 },
    equipmentUnderMaintenance: [{ equipmentId: 3, equipmentName: 'Bioprinter', assetTag: 'BIO-03' }],
    preventiveSchedulesDueSoon: [
      { scheduleId: 2, equipmentId: 1, equipmentName: 'Confocal Microscope', frequency: '14 days', nextDueDate: '2026-12-06', isOverdue: false, daysUntilDue: 3 },
    ],
    calibrationOverviewCounts: { VALID: 1, DUE_SOON: 1, EXPIRED: 1, NONE: 2 },
    pendingBookingApprovals: [{ id: 13, equipmentId: 4, status: 'PENDING' }],
    departmentSharingRequests: [],
  }

  const normalized = normalizeManagerDashboard(backendPayload)
  assert.equal(normalized.departmentName, 'ECE / VLSI & Embedded Lab')
  assert.equal(normalized.utilizationAgainstTarget.currentUtilizationPercentage, 14.3)
  assert.equal(normalized.utilizationAgainstTarget.bookedHours, 49.0)
  assert.equal(normalized.utilizationAgainstTarget.totalAvailableHours, 342.9)
  assert.equal(normalized.hourlyBookingHeatmap.length, 2)
  assert.equal(normalized.hourlyBookingHeatmap[0].dayOfWeek, 'MONDAY')
  assert.equal(normalized.noShowRatePercentage, 4.5)
  assert.equal(normalized.highDemandEquipment[0].bookingCount, 5)
  assert.equal(normalized.highDemandEquipment[0].hoursUsed, 38.0)
  assert.equal(normalized.openWorkOrdersBySeverity.CRITICAL, 1)
  assert.equal(normalized.calibrationOverview.EXPIRED, 1)
  assert.equal(normalized.preventiveScheduleAlerts[0].frequency, '14 days')
  assert.equal(normalized.pendingBookingApprovalsCount, 1)
})

test('normalizeInstitutionDashboard maps Executive KPIs, trends, sharing, and cross-dept pairs', () => {
  const payload = {
    institutionId: 1,
    departmentUtilization: [
      { departmentId: 1, departmentName: 'CSE / IoT Lab', averageUtilization: 9.3, targetUtilization: 70.0, gap: -60.7 },
      { departmentId: 2, departmentName: 'ECE / VLSI & Embedded Lab', averageUtilization: 14.3, targetUtilization: 70.0, gap: -55.7 },
    ],
    monthlyUtilizationTrends: [
      { month: 'NOVEMBER', year: 2026, averageUtilization: 54.2, sessionCount: 12, totalOperatingHours: 40.0, totalUsedHours: 21.7 },
    ],
    idleEquipmentAlerts: [
      { equipmentId: 5, equipmentName: 'Haas CNC', departmentName: 'Mechanical / Robotics Lab', daysIdle: 14 },
    ],
    interInstitutionSharingAnalytics: {
      totalSharingRequests: 1,
      approvedAgreements: 1,
      sharedBookingHours: 16.0,
      accruedSharingRevenue: 7200.0,
    },
    crossDepartmentSharing: {
      totalCrossDepartmentHours: 33.0,
      topDepartmentPairs: [
        { equipmentDepartmentName: 'Mechanical / Robotics Lab', userDepartmentName: 'ECE / VLSI & Embedded Lab', hoursUsed: 24.0, bookingCount: 3 },
      ],
    },
    costAndBudgetSummary: {
      totalUsageCost: 27950.0,
      totalBudgetAllocated: 65000.0,
      totalBudgetSpent: 20750.0,
      budgetUtilizationPercentage: 31.9,
    },
  }

  const normalized = normalizeInstitutionDashboard(payload)
  assert.equal(normalized.departmentUtilization[1].averageUtilization, 14.3)
  assert.equal(normalized.monthlyUtilizationTrends[0].label, "NOV '26")
  assert.equal(normalized.monthlyUtilizationTrends[0].averageUtilization, 54.2)
  assert.equal(normalized.sharingAnalytics.approvedAgreements, 1)
  assert.equal(normalized.sharingAnalytics.sharedBookingHours, 16.0)
  assert.equal(normalized.sharingAnalytics.accruedSharingRevenue, 7200.0)
  assert.equal(normalized.crossDepartmentSharing.topDepartmentPairs[0].hoursUsed, 24.0)
})

test('normalizeProcurementRecommendation, normalizeLifecycleItem, and normalizeSystemMonitoring handle exact backend fields', () => {
  const proc = normalizeProcurementRecommendation({
    reasonCode: 'HIGH_DEMAND',
    targetType: 'CATEGORY',
    categoryName: 'Microscopy & Imaging',
    equipmentId: null,
    equipmentName: 'Microscopy & Imaging Category Fleet',
    metrics: { bookingRate: 85.4, waitlistEntries: 3, unitsInService: 1 },
    recommendationMessage: 'Procure additional units.',
  }, 0)
  assert.equal(proc.key, 'HIGH_DEMAND-Microscopy & Imaging')
  assert.equal(proc.categoryName, 'Microscopy & Imaging')
  assert.equal(proc.bookingRate, 85.4)
  assert.equal(proc.waitlistEntries, 3)
  assert.equal(proc.recommendationMessage, 'Procure additional units.')

  const lifecycle = normalizeLifecycleItem({
    equipmentId: 1,
    equipmentName: 'Confocal Microscope',
    currentStatus: 'AVAILABLE',
    totalDowntimeHours: 14.5,
  })
  assert.equal(lifecycle.currentStatus, 'AVAILABLE')
  assert.equal(lifecycle.totalDowntimeHours, 14.5)

  const system = normalizeSystemMonitoring({
    totalUsers: 7,
    totalEquipment: 5,
    activeEquipmentCount: 4,
    equipmentUnderMaintenanceCount: 1,
    failedNotificationsLast7Days: 0,
    pendingDepartmentHeadCount: 0,
    pendingDepartmentHeads: [],
    lastUtilizationSnapshotDate: '2026-12-01',
    users: [],
  })
  assert.equal(system.activeEquipmentCount, 4)
  assert.equal(system.equipmentUnderMaintenanceCount, 1)
})
