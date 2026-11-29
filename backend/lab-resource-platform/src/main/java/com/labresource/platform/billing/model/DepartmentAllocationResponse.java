package com.labresource.platform.billing.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DepartmentAllocationResponse {

    private List<DepartmentAllocationDTO> allocations;
    private DepartmentAllocationDTO unallocated;
    private BigDecimal grandTotalCost;

    @JsonProperty("totalInstitutionalCost")
    public BigDecimal getTotalInstitutionalCost() {
        return grandTotalCost;
    }

    @JsonProperty("unallocatedCost")
    public BigDecimal getUnallocatedCost() {
        return unallocated != null && unallocated.getTotalCost() != null ? unallocated.getTotalCost() : BigDecimal.ZERO;
    }
}
