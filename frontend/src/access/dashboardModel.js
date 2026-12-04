export function normalizeManagerDashboard(data) {
  const raw = data || {}
  const target = raw.utilizationAgainstTarget || {}

  const currentUtilizationPercentage = Number(
    target.averageUtilization ?? target.currentUtilizationPercentage ?? 0,
  )
  const targetUtilizationPercentage = Number(
    target.targetUtilization ?? target.targetUtilizationPercentage ?? 70,
  )
  const bookedHours = Number(target.bookedHours ?? 0)
  const totalAvailableHours = Number(target.totalAvailableHours ?? 0)
  const gap = Number(target.gap ?? (currentUtilizationPercentage - targetUtilizationPercentage))

  const rawHeatmap = raw.utilizationHeatmap ?? raw.hourlyBookingHeatmap ?? []
  const hourlyBookingHeatmap = Array.isArray(rawHeatmap)
    ? rawHeatmap.map((c) => ({
        dayOfWeek: c.dayOfWeek ? String(c.dayOfWeek).toUpperCase() : '',
        hourOfDay: Number(c.hourOfDay ?? c.hour ?? 0),
        bookingCount: Number(c.bookingCount ?? 0),
      }))
    : []

  const noShowRatePercentage = Number(raw.noShowRate ?? raw.noShowRatePercentage ?? 0)

  const highDemandEquipment = Array.isArray(raw.highDemandEquipment)
    ? raw.highDemandEquipment.map((eq) => ({
        equipmentId: eq.equipmentId,
        equipmentName: eq.equipmentName,
        category: eq.category,
        bookingCount: Number(eq.bookingCount ?? eq.totalBookings ?? 0),
        hoursUsed: Number(eq.hoursUsed ?? eq.totalHoursUsed ?? 0),
        utilizationRate: Number(eq.utilizationRate ?? 0),
        waitlistCount: Number(eq.waitlistCount ?? 0),
      }))
    : []

  const openWorkOrdersBySeverity = raw.openWorkOrdersBySeverity || {}

  const rawAlerts = raw.preventiveSchedulesDueSoon ?? raw.preventiveScheduleAlerts ?? []
  const preventiveScheduleAlerts = Array.isArray(rawAlerts)
    ? rawAlerts.map((a) => ({
        scheduleId: a.scheduleId,
        equipmentId: a.equipmentId,
        equipmentName: a.equipmentName,
        frequency: a.frequency ?? a.repeatPeriod ?? 'Periodic',
        nextDueDate: a.nextDueDate,
        overdue: Boolean(a.overdue ?? a.isOverdue),
        daysUntilDue: Number(a.daysUntilDue ?? 0),
      }))
    : []

  const calibrationOverview = raw.calibrationOverviewCounts ?? raw.calibrationOverview ?? {
    VALID: 0,
    DUE_SOON: 0,
    EXPIRED: 0,
    NONE: 0,
  }

  const pendingBookingApprovalsCount = Array.isArray(raw.pendingBookingApprovals)
    ? raw.pendingBookingApprovals.length
    : Number(raw.roleSpecificApprovals?.pendingBookingApprovals ?? 0)

  const pendingSharingRequestsCount = Array.isArray(raw.departmentSharingRequests)
    ? raw.departmentSharingRequests.length
    : Number(raw.roleSpecificApprovals?.pendingSharingRequests ?? 0)

  return {
    scope: raw.scope || 'INSTITUTION',
    departmentId: raw.departmentId ?? null,
    departmentName: raw.departmentName || null,
    utilizationAgainstTarget: {
      currentUtilizationPercentage,
      targetUtilizationPercentage,
      bookedHours,
      totalAvailableHours,
      gap,
    },
    hourlyBookingHeatmap,
    bookingAdoptionPercentage: Number(raw.bookingAdoptionPercentage ?? 0),
    noShowRatePercentage,
    highDemandEquipment,
    openWorkOrdersBySeverity,
    equipmentUnderMaintenance: Array.isArray(raw.equipmentUnderMaintenance) ? raw.equipmentUnderMaintenance : [],
    preventiveScheduleAlerts,
    calibrationOverview,
    pendingBookingApprovalsCount,
    pendingSharingRequestsCount,
  }
}

export function normalizeInstitutionDashboard(data) {
  const raw = data || {}

  const departmentUtilization = Array.isArray(raw.departmentUtilization)
    ? raw.departmentUtilization.map((d) => ({
        departmentId: d.departmentId,
        departmentName: d.departmentName || `Department #${d.departmentId}`,
        averageUtilization: Number(d.averageUtilization ?? d.utilizationPercentage ?? 0),
        targetUtilization: Number(d.targetUtilization ?? 70),
        gap: Number(d.gap ?? 0),
      }))
    : []

  const monthlyUtilizationTrends = Array.isArray(raw.monthlyUtilizationTrends)
    ? raw.monthlyUtilizationTrends.map((t) => {
        const monthText = t.month ? String(t.month).slice(0, 3) : ''
        const yearShort = t.year ? `'${String(t.year).slice(-2)}` : ''
        return {
          month: t.month || '',
          year: t.year || '',
          label: t.snapshotDate || `${monthText} ${yearShort}`.trim(),
          averageUtilization: Number(t.averageUtilization ?? t.averageUtilizationPercentage ?? 0),
          sessionCount: Number(t.sessionCount ?? 0),
          totalOperatingHours: Number(t.totalOperatingHours ?? 0),
          totalUsedHours: Number(t.totalUsedHours ?? 0),
        }
      })
    : []

  const idleEquipmentAlerts = Array.isArray(raw.idleEquipmentAlerts) ? raw.idleEquipmentAlerts : []

  const rawSharing = raw.interInstitutionSharingAnalytics ?? raw.sharingAnalytics ?? {}
  const sharingAnalytics = {
    approvedAgreements: Number(rawSharing.approvedAgreements ?? rawSharing.activeAgreementsCount ?? 0),
    totalSharingRequests: Number(rawSharing.totalSharingRequests ?? rawSharing.totalAgreementsCount ?? 0),
    sharedBookingHours: Number(rawSharing.sharedBookingHours ?? rawSharing.totalSharedBookingHours ?? 0),
    accruedSharingRevenue: Number(rawSharing.accruedSharingRevenue ?? 0),
  }

  const rawCross = raw.crossDepartmentSharing || {}
  const topDepartmentPairs = Array.isArray(rawCross.topDepartmentPairs)
    ? rawCross.topDepartmentPairs.map((pair) => ({
        equipmentDepartmentName: pair.equipmentDepartmentName,
        userDepartmentName: pair.userDepartmentName,
        hoursUsed: Number(pair.hoursUsed ?? pair.sharedHours ?? 0),
        bookingCount: Number(pair.bookingCount ?? 0),
      }))
    : []

  const crossDepartmentSharing = {
    totalCrossDepartmentHours: Number(rawCross.totalCrossDepartmentHours ?? 0),
    topDepartmentPairs,
  }

  const costAndBudgetSummary = {
    totalUsageCost: Number(raw.costAndBudgetSummary?.totalUsageCost ?? 0),
    totalBudgetAllocated: Number(raw.costAndBudgetSummary?.totalBudgetAllocated ?? 0),
    totalBudgetSpent: Number(raw.costAndBudgetSummary?.totalBudgetSpent ?? 0),
    budgetUtilizationPercentage: Number(raw.costAndBudgetSummary?.budgetUtilizationPercentage ?? 0),
  }

  return {
    institutionId: raw.institutionId,
    costAndBudgetSummary,
    departmentUtilization,
    monthlyUtilizationTrends,
    idleEquipmentAlerts,
    sharingAnalytics,
    crossDepartmentSharing,
  }
}

export function normalizeProcurementRecommendation(rec, idx = 0) {
  const metrics = rec.metrics || {}
  return {
    key: rec.equipmentId ? `${rec.reasonCode}-${rec.equipmentId}` : `${rec.reasonCode}-${rec.categoryName || idx}`,
    reasonCode: rec.reasonCode || 'INFO',
    targetType: rec.targetType || 'EQUIPMENT',
    categoryName: rec.categoryName || rec.departmentName || 'General',
    equipmentId: rec.equipmentId,
    equipmentName: rec.equipmentName || rec.categoryName || 'Resource',
    assetTag: rec.assetTag || null,
    recommendationMessage: rec.recommendationMessage || rec.recommendation || '',
    bookingRate: metrics.bookingRate ?? rec.bookingRatePercentage ?? null,
    waitlistEntries: metrics.waitlistEntries ?? rec.waitlistCount ?? null,
    utilizationRate: metrics.utilizationRate ?? null,
    maintenanceCostRatio: metrics.maintenanceCostRatio ?? rec.maintenanceCostPercentage ?? null,
  }
}

export function normalizeLifecycleItem(item) {
  return {
    ...item,
    currentStatus: item.currentStatus ?? item.status ?? 'UNKNOWN',
    totalDowntimeHours: Number(item.totalDowntimeHours ?? item.downtimeHours ?? 0),
  }
}

export function normalizeSystemMonitoring(data) {
  const raw = data || {}
  const users = Array.isArray(raw.users) ? raw.users : []
  const pendingHeads = Array.isArray(raw.pendingDepartmentHeads)
    ? raw.pendingDepartmentHeads
    : users.filter((u) => u.membershipStatus === 'PENDING' && (u.roles || []).includes('DEPARTMENT_HEAD'))

  return {
    totalUsers: Number(raw.totalUsers ?? 0),
    totalEquipment: Number(raw.totalEquipment ?? 0),
    activeEquipmentCount: Number(raw.activeEquipmentCount ?? raw.totalEquipment ?? 0),
    equipmentUnderMaintenanceCount: Number(raw.equipmentUnderMaintenanceCount ?? 0),
    failedNotificationsLast7Days: Number(raw.failedNotificationsLast7Days ?? 0),
    pendingDepartmentHeadCount: Number(raw.pendingDepartmentHeadCount ?? pendingHeads.length),
    pendingDepartmentHeads: pendingHeads,
    lastUtilizationSnapshotDate: raw.lastUtilizationSnapshotDate || null,
    users,
  }
}
