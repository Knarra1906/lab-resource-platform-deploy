package com.labresource.platform.report.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public record ReportResult(
        String reportType,
        String reportTitle,
        LocalDateTime generatedAt,
        Map<String, Object> appliedFilters,
        List<ReportColumn> columns,
        List<Map<String, Object>> rows,
        Map<String, Object> totals,
        List<Map<String, Object>> chartData
) {
    private static final Map<String, String> TOTAL_FALLBACK_KEYS = Map.ofEntries(
            Map.entry("operatingHours", "totalOperatingHours"),
            Map.entry("usedHours", "totalUsedHours"),
            Map.entry("utilizationPercentage", "averageUtilization"),
            Map.entry("utilizationRate", "averageUtilization"),
            Map.entry("hoursUsed", "totalHoursUsed"),
            Map.entry("totalSpend", "totalSpend"),
            Map.entry("allocatedBudget", "totalBudget"),
            Map.entry("maintenanceCost", "totalMaintenanceCost"),
            Map.entry("totalDowntimeHours", "totalDowntimeHours"),
            Map.entry("purchaseCost", "totalPurchaseCost"),
            Map.entry("usageRevenue", "totalUsageRevenue"),
            Map.entry("roiPercentage", "averageRoi"),
            Map.entry("sharedHours", "totalSharedHours"),
            Map.entry("accruedRevenue", "totalAccruedRevenue"),
            Map.entry("bookingCount", "totalBookings"),
            Map.entry("totalBookings", "totalBookings"),
            Map.entry("externalBookings", "totalExternalBookings"),
            Map.entry("workOrderCount", "totalWorkOrders"),
            Map.entry("workOrdersCount", "totalWorkOrders")
    );

    public static Object resolveTotalValue(Map<String, Object> totals, String colKey) {
        if (totals == null || colKey == null) return null;
        if (totals.containsKey(colKey)) return totals.get(colKey);
        String fallbackKey = TOTAL_FALLBACK_KEYS.get(colKey);
        return fallbackKey != null ? totals.get(fallbackKey) : null;
    }
}
