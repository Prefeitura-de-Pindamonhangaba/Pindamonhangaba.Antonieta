export interface UnitTotal {
  volume: number
  distributions: number
}

export interface ReportRationVolume {
  ration_id: number
  ration_name: string
  unit: string
  volume: number
  distribution_count: number
}

export interface ReportMonth {
  year: number
  month: number
  month_year: string
  rations: ReportRationVolume[]
  total_volume_month: number
  total_distributions_month: number
  totals_by_unit_month: Record<string, UnitTotal>
}

export interface ReportFiltersApplied {
  year: number | null
  month: number | null
  ration_id: number | null
  start_date: string | null
  end_date: string | null
  beneficiary_id: number | null
}

export interface DistributionVolumeReport {
  filters_applied: ReportFiltersApplied
  summary: {
    total_volume: number
    total_distributions: number
    periods_count: number
    totals_by_unit: Record<string, UnitTotal>
  }
  data: ReportMonth[]
}

export type ReportExportFormat = 'csv' | 'xlsx' | 'pdf'
