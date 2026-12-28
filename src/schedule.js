/**
 * Lifetime schedule verified against CA/Browser Forum TLS Baseline Requirements.
 * Do not invent dates. Values below match BR §6.3.2 and §4.2.1.
 *
 * Primary sources:
 * - https://cabforum.org/working-groups/server/baseline-requirements/requirements/
 *   TLS Baseline Requirements version 2.3.2 (3 December 2026)
 * - https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/
 *   Ballot SC-081v3, adopted 11 April 2025; BR revision 2.1.5 effective 16 May 2025
 */

export const SOURCE = {
  requirementsTitle:
    "Baseline Requirements for the Issuance and Management of Publicly-Trusted TLS Server Certificates",
  requirementsVersion: "2.3.2",
  requirementsDate: "3 December 2026",
  requirementsUrl:
    "https://cabforum.org/working-groups/server/baseline-requirements/requirements/",
  ballotId: "SC-081v3",
  ballotTitle: "Introduce Schedule of Reducing Validity and Data Reuse Periods",
  ballotUrl:
    "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/",
  ballotAdopted: "2025-04-11",
  ballotEffective: "2025-05-16",
  sectionValidity: "6.3.2",
  sectionReuse: "4.2.1",
};

export const DAYS_PER_YEAR = 365;

/** @typedef {"398" | "200" | "100" | "47"} LifetimeId */

export const LIFETIME_STEPS = [
  {
    id: "398",
    maxDays: 398,
    recommendedMaxDays: 397,
    issuedOnOrAfter: null,
    issuedBefore: "2026-03-15",
    label: "398-day era",
    shortLabel: "398 days",
    domainReuseDays: 398,
    identityReuseDays: 825,
  },
  {
    id: "200",
    maxDays: 200,
    recommendedMaxDays: 199,
    issuedOnOrAfter: "2026-03-15",
    issuedBefore: "2027-03-15",
    label: "200-day step",
    shortLabel: "200 days",
    domainReuseDays: 200,
    identityReuseDays: 398,
  },
  {
    id: "100",
    maxDays: 100,
    recommendedMaxDays: 99,
    issuedOnOrAfter: "2027-03-15",
    issuedBefore: "2029-03-15",
    label: "100-day step",
    shortLabel: "100 days",
    domainReuseDays: 100,
    identityReuseDays: 398,
  },
  {
    id: "47",
    maxDays: 47,
    recommendedMaxDays: 46,
    issuedOnOrAfter: "2029-03-15",
    issuedBefore: null,
    label: "47-day step",
    shortLabel: "47 days",
    domainReuseDays: 10,
    identityReuseDays: 398,
  },
];

export function parseIsoDate(iso) {
  if (!iso || typeof iso !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function todayIso(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function stepForIssuanceDate(isoDate) {
  const issued = parseIsoDate(isoDate);
  if (!issued) return LIFETIME_STEPS[LIFETIME_STEPS.length - 1];

  for (const step of LIFETIME_STEPS) {
    const afterOk =
      !step.issuedOnOrAfter || issued >= parseIsoDate(step.issuedOnOrAfter);
    const beforeOk = !step.issuedBefore || issued < parseIsoDate(step.issuedBefore);
    if (afterOk && beforeOk) return step;
  }
  return LIFETIME_STEPS[LIFETIME_STEPS.length - 1];
}

export function formatLongDate(iso) {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function issuanceWindowLabel(step) {
  if (!step.issuedOnOrAfter && step.issuedBefore) {
    return `Issued before ${formatLongDate(step.issuedBefore)}`;
  }
  if (step.issuedOnOrAfter && step.issuedBefore) {
    return `Issued on or after ${formatLongDate(step.issuedOnOrAfter)} and before ${formatLongDate(step.issuedBefore)}`;
  }
  return `Issued on or after ${formatLongDate(step.issuedOnOrAfter)}`;
}
