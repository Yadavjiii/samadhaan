// Single source of truth for status names / colors / group colors used across
// every analytics chart. Keeping this in one file is what stops the four
// dashboard tabs from disagreeing with each other (different status sets,
// different colors for the same status, etc).

export const ALL_STATUSES = [
  "Pending",
  "Meeting Scheduled",
  "Escalated to Higher Officials",
  "Escalated to Admin",
  "Not Relevant",
  "Resolved",
];

export const STATUS_COLORS = {
  "Pending":                  "#c2410c",
  "Meeting Scheduled":        "#1d4ed8",
  "Escalated to Admin":       "#dc2626",
  "Escalated to CoEFA":       "#7c3aed",
  "Escalated to PD-MSME":     "#0369a1",
  "Escalated to Higher Officials":"#9333ea",
  "Not Relevant":   "#64748b",
  "Resolved":                 "#15803d",
};

export const STATUS_SHORT = {
  "Pending":                  "Pending",
  "Meeting Scheduled":        "Meeting",
  "Escalated to Admin":       "Esc. Admin",
  "Escalated to CoEFA":       "Esc. CoEFA",
  "Escalated to PD-MSME":     "Esc. PD-MSME",
  "Escalated to Higher Officials":"Esc. HQ",
  "Not Relevant":   "Not Relevant",
  "Resolved":                 "Resolved",
};

export const GROUP_COLORS = [
  "#0B2447","#C1922B","#1d4ed8","#0369a1","#0891b2",
  "#15803d","#7c3aed","#c2410c","#92400e","#9333ea","#be185d",
];

export function colorForGroup(group, allGroups) {
  const idx = Math.max(0, (allGroups || []).indexOf(group));
  return GROUP_COLORS[idx % GROUP_COLORS.length];
}
