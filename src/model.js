import {
  DAYS_PER_YEAR,
  LIFETIME_STEPS,
  parseIsoDate,
  stepForIssuanceDate,
  todayIso,
} from "./schedule.js";

export const METHODS = [
  {
    id: "manual",
    label: "Manual",
    hint: "Tickets, portals, and hand-installed certificates.",
  },
  {
    id: "semi",
    label: "Semi-automated",
    hint: "Some scripting or a portal workflow, with people still in the loop.",
  },
  {
    id: "acme",
    label: "ACME / automated",
    hint: "Unattended issuance and deployment, typically ACME.",
  },
];

export const STORAGE_KEY = "tls-lifetime-readiness-v1";

export function methodById(id) {
  return METHODS.find((method) => method.id === id) || METHODS[0];
}

export function createId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `cert-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function workedExample() {
  return {
    mode: "inventory",
    usingExample: true,
    count: 8,
    countMethod: "semi",
    certificates: [
      {
        id: "ex-www",
        name: "www.northwind.example",
        expiry: "2027-01-18",
        method: "acme",
        canAutomate: true,
      },
      {
        id: "ex-api",
        name: "api.northwind.example",
        expiry: "2027-02-02",
        method: "acme",
        canAutomate: true,
      },
      {
        id: "ex-shop",
        name: "shop.northwind.example",
        expiry: "2027-01-06",
        method: "semi",
        canAutomate: true,
      },
      {
        id: "ex-mail",
        name: "mail.northwind.example",
        expiry: "2027-03-04",
        method: "semi",
        canAutomate: false,
      },
      {
        id: "ex-vpn",
        name: "vpn-gateway appliance",
        expiry: "2027-01-09",
        method: "manual",
        canAutomate: false,
      },
      {
        id: "ex-lb",
        name: "legacy load balancer",
        expiry: "2027-02-21",
        method: "manual",
        canAutomate: false,
      },
      {
        id: "ex-partner",
        name: "partner.northwind.example",
        expiry: "2027-04-12",
        method: "manual",
        canAutomate: true,
      },
      {
        id: "ex-status",
        name: "status.northwind.example",
        expiry: "2027-01-27",
        method: "acme",
        canAutomate: true,
      },
    ],
  };
}

export function emptyInventoryState() {
  return {
    mode: "count",
    usingExample: false,
    count: 24,
    countMethod: "manual",
    certificates: [],
  };
}

export function recommendedLeadTimeDays(lifetimeDays, method) {
  const rules = {
    acme: { floor: 7, cap: 30, fraction: 1 / 3 },
    semi: { floor: 14, cap: 45, fraction: 1 / 3 },
    manual: { floor: 21, cap: 60, fraction: 1 / 2 },
  };
  const rule = rules[method] || rules.manual;
  const raw = Math.round(lifetimeDays * rule.fraction);
  return Math.min(rule.cap, Math.max(rule.floor, raw));
}

export function renewalsPerCertificatePerYear(lifetimeDays) {
  return DAYS_PER_YEAR / lifetimeDays;
}

export function formatNumber(value, digits = 1) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function certificateCount(state) {
  if (state.mode === "count") {
    const count = Number(state.count);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  }
  return state.certificates.length;
}

export function estateMethods(state) {
  if (state.mode === "count") {
    return [state.countMethod || "manual"];
  }
  const unique = new Set(state.certificates.map((cert) => cert.method));
  return METHODS.map((method) => method.id).filter((id) => unique.has(id));
}

export function flaggedItems(state) {
  if (state.mode === "count") {
    if (state.countMethod === "manual") {
      return [
        {
          name: `${certificateCount(state)} certificates on a manual process`,
          reason: "Manual renewal will not keep pace once lifetimes drop to 100 and 47 days.",
        },
      ];
    }
    return [];
  }

  return state.certificates
    .filter((cert) => !cert.canAutomate || cert.method === "manual")
    .map((cert) => ({
      name: cert.name || "Untitled certificate",
      reason: !cert.canAutomate
        ? "Marked as unable to automate renewal."
        : "Still on a manual renewal method.",
      method: cert.method,
      expiry: cert.expiry,
    }));
}

export function daysUntil(iso, today = todayIso()) {
  const expiry = parseIsoDate(iso);
  const start = parseIsoDate(today);
  if (!expiry || !start) return null;
  return Math.round((expiry - start) / 86400000);
}

export function readinessForStep(state, step) {
  const count = certificateCount(state);
  const methods = estateMethods(state);
  const perCert = renewalsPerCertificatePerYear(step.maxDays);
  const annual = count * perCert;
  const baseline = LIFETIME_STEPS[0];
  const baselineAnnual = count * renewalsPerCertificatePerYear(baseline.maxDays);
  const leadTimes = methods.map((method) => ({
    method,
    days: recommendedLeadTimeDays(step.maxDays, method),
  }));
  const longestLead = leadTimes.reduce((max, item) => Math.max(max, item.days), 0);

  return {
    step,
    count,
    perCert,
    annual,
    multiplier: baselineAnnual === 0 ? 0 : annual / baselineAnnual,
    leadTimes,
    longestLead,
    domainReuseDays: step.domainReuseDays,
    identityReuseDays: step.identityReuseDays,
  };
}

export function buildReadiness(state, today = todayIso()) {
  const currentStep = stepForIssuanceDate(today);
  const steps = LIFETIME_STEPS.map((step) => readinessForStep(state, step));
  const flags = flaggedItems(state);
  const upcoming =
    state.mode === "inventory"
      ? state.certificates
          .map((cert) => ({
            ...cert,
            daysRemaining: daysUntil(cert.expiry, today),
          }))
          .filter((cert) => cert.daysRemaining !== null)
          .sort((a, b) => a.daysRemaining - b.daysRemaining)
      : [];

  return {
    today,
    currentStep,
    count: certificateCount(state),
    steps,
    flags,
    upcoming,
    methods: estateMethods(state),
  };
}

export function sanitizeState(raw) {
  const fallback = workedExample();
  if (!raw || typeof raw !== "object") return fallback;

  const mode = raw.mode === "count" ? "count" : "inventory";
  const count = Number(raw.count);
  const countMethod = METHODS.some((method) => method.id === raw.countMethod)
    ? raw.countMethod
    : "manual";
  const certificates = Array.isArray(raw.certificates)
    ? raw.certificates.map((cert, index) => ({
        id: typeof cert.id === "string" && cert.id ? cert.id : `row-${index}`,
        name: typeof cert.name === "string" ? cert.name : "",
        expiry: typeof cert.expiry === "string" ? cert.expiry : "",
        method: METHODS.some((method) => method.id === cert.method) ? cert.method : "manual",
        canAutomate: Boolean(cert.canAutomate),
      }))
    : [];

  return {
    mode,
    usingExample: Boolean(raw.usingExample),
    count: Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0,
    countMethod,
    certificates,
  };
}

export function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return workedExample();
    return sanitizeState(JSON.parse(stored));
  } catch {
    return workedExample();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
