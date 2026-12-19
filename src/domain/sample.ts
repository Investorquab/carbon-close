// The fictional sample company used by "Start a sample year". All names and numbers are invented and labelled as sample data.
export const SAMPLE_COMPANY = 'Adire Foods Ltd (sample)';

export const SAMPLE_SITES: Record<string, string> = {
  'Head office': 'Lagos office',
  'Second office': 'Abuja office',
  Warehouse: 'Ikeja warehouse',
};

interface SampleLine {
  lastYear: number;
  /** What the owner submits this year, in `unit`. Absent = still requested. */
  value?: number;
  unit?: string;
  evidence?: string;
  accepted?: boolean;
  reason?: string;
}

export const SAMPLE_VALUES: Record<string, SampleLine> = {
  'elec-hq': { lastYear: 398_500, value: 412.88, unit: 'MWh', evidence: 'ekedc-bills-2026.pdf', accepted: true },
  'elec-2': { lastYear: 91_300, value: 88_120, unit: 'kWh', evidence: 'aedc-bills-2026.pdf', accepted: true },
  'elec-wh': { lastYear: 152_000, value: 160_450, unit: 'kWh', evidence: 'ikeja-meter-readings.xlsx', accepted: true },
  // Planted outlier: about +340% on last year, waiting for a reason or a correction.
  'diesel-hq': { lastYear: 21_900, value: 96_400, unit: 'L', evidence: 'fuel-invoices-q1-q4.pdf' },
  'diesel-2': { lastYear: 7_900, value: 7_300, unit: 'L', evidence: 'abuja-fuel-log.xlsx', accepted: true },
  'diesel-wh': { lastYear: 30_200, value: 33_100, unit: 'L', evidence: 'warehouse-fuel-log.xlsx' },
  'petrol-2': { lastYear: 1_150, value: 1_090, unit: 'L', evidence: 'abuja-fuel-log.xlsx', accepted: true },
  'lpg-hq': { lastYear: 2_400, value: 2_520, unit: 'L', evidence: 'gas-supplier-statement.pdf', accepted: true },
  r410a: { lastYear: 6 },
  r32: { lastYear: 3, value: 3.5, unit: 'kg', evidence: 'hvac-service-report.pdf', accepted: true },
  'fleet-petrol': { lastYear: 17_600, value: 18_250, unit: 'L', evidence: 'fleet-card-export.csv', accepted: true },
  'fleet-diesel': { lastYear: 4_300, value: 4_020, unit: 'L', evidence: 'fleet-card-export.csv', accepted: true },
  'air-dom': { lastYear: 212_000 },
  'air-intl': { lastYear: 486_000, value: 455_300, unit: 'pkm', evidence: 'travel-agency-report.xlsx' },
  car: { lastYear: 38_000 },
};
