// DEMO FEES (GH₵). Replace with your real delivery charges.
export type Region = { name: string; fee: number; days: string };

export const REGIONS: Region[] = [
  { name: "Northern", fee: 15, days: "1 to 2 days" },
  { name: "Savannah", fee: 25, days: "2 to 3 days" },
  { name: "North East", fee: 25, days: "2 to 3 days" },
  { name: "Upper East", fee: 30, days: "2 to 3 days" },
  { name: "Upper West", fee: 30, days: "2 to 3 days" },
  { name: "Bono", fee: 35, days: "3 to 4 days" },
  { name: "Bono East", fee: 35, days: "3 to 4 days" },
  { name: "Ahafo", fee: 40, days: "3 to 4 days" },
  { name: "Ashanti", fee: 40, days: "3 to 4 days" },
  { name: "Oti", fee: 45, days: "3 to 5 days" },
  { name: "Eastern", fee: 50, days: "3 to 5 days" },
  { name: "Volta", fee: 50, days: "3 to 5 days" },
  { name: "Western North", fee: 55, days: "3 to 5 days" },
  { name: "Central", fee: 55, days: "3 to 5 days" },
  { name: "Western", fee: 55, days: "3 to 5 days" },
  { name: "Greater Accra", fee: 55, days: "3 to 5 days" },
];

export const DEFAULT_REGION = "Northern";
// DEMO value (GH₵). Orders at or above this amount get free delivery.
export const FREE_DELIVERY_MIN = 150;