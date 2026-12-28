import { methodById } from "./model.js";
import { SOURCE, formatLongDate, issuanceWindowLabel } from "./schedule.js";

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function buildChecklist(state, readiness) {
  const items = [
    "Confirm which certificates are publicly trusted TLS certificates, as distinct from private PKI.",
    `Record the current estate size: ${readiness.count} certificate${readiness.count === 1 ? "" : "s"}.`,
    `Treat ${formatLongDate(readiness.currentStep.issuedOnOrAfter || readiness.today)} as the issuance window now in force: maximum lifetime ${readiness.currentStep.maxDays} days.`,
    `Prepare operations for the ${formatLongDate("2027-03-15")} step: maximum lifetime 100 days.`,
    `Prepare operations for the ${formatLongDate("2029-03-15")} step: maximum lifetime 47 days.`,
    "Set renewal lead times that still fit inside the shorter lifetime, and renew before expiry rather than on the expiry date.",
    "Automate domain-control validation and deployment wherever the platform allows it.",
    "Track domain and IP address validation reuse separately from certificate expiry; reuse falls to 10 days for certificates issued on or after 15 March 2029.",
    "Keep inventory, ownership, and expiry data in one place that the renewal process can read.",
    "Rehearse a full renew-and-deploy cycle, including rollback, before the next lifetime step.",
  ];

  if (readiness.flags.length) {
    items.push(
      `Remediate ${readiness.flags.length} certificate or appliance item${readiness.flags.length === 1 ? "" : "s"} that cannot automate or still renew manually.`,
    );
  } else {
    items.push("No inventory items are currently flagged as unable to automate.");
  }

  if (state.mode === "inventory") {
    for (const cert of state.certificates) {
      const method = methodById(cert.method).label;
      const automate = cert.canAutomate ? "can automate" : "cannot automate";
      items.push(
        `${cert.name || "Untitled"}: expires ${cert.expiry || "unknown"}, ${method}, ${automate}.`,
      );
    }
  } else {
    items.push(
      `Count mode: ${state.count} certificates renewed by ${methodById(state.countMethod).label}.`,
    );
  }

  return items;
}

export function toMarkdown(state, readiness) {
  const lines = [
    "# TLS Lifetime Readiness Checklist",
    "",
    `Generated locally on ${readiness.today}. Nothing in this planner is uploaded.`,
    "",
    "## Verified lifetime schedule",
    "",
    `Source: CA/Browser Forum, ${SOURCE.requirementsTitle}, version ${SOURCE.requirementsVersion} (${SOURCE.requirementsDate}), section ${SOURCE.sectionValidity}.`,
    SOURCE.requirementsUrl,
    "",
    `Ballot ${SOURCE.ballotId} (${SOURCE.ballotTitle}) was adopted ${formatLongDate(SOURCE.ballotAdopted)}; the Baseline Requirements revision became effective ${formatLongDate(SOURCE.ballotEffective)}.`,
    SOURCE.ballotUrl,
    "",
  ];

  for (const row of readiness.steps) {
    lines.push(
      `- ${row.step.maxDays}-day maximum: ${issuanceWindowLabel(row.step)}. Renewals per year for this estate: ${row.annual.toFixed(1)}.`,
    );
  }

  lines.push("", "## Migration checklist", "");
  for (const item of buildChecklist(state, readiness)) {
    lines.push(`- [ ] ${item}`);
  }

  lines.push("", "## Recommended renewal lead time", "");
  lines.push(
    "Lead times below are planning recommendations from this tool. The CA/Browser Forum Baseline Requirements set maximum lifetimes; they do not prescribe subscriber lead times.",
  );
  lines.push("");
  for (const row of readiness.steps) {
    const leads = row.leadTimes
      .map((item) => `${methodById(item.method).label}: ${item.days} days`)
      .join("; ");
    lines.push(`- ${row.step.maxDays} days: ${leads || "n/a"}`);
  }

  if (readiness.flags.length) {
    lines.push("", "## Items that need automation work", "");
    for (const flag of readiness.flags) {
      lines.push(`- ${flag.name}: ${flag.reason}`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function toJson(state, readiness) {
  return JSON.stringify(
    {
      generatedOn: readiness.today,
      privacy: "Generated in the browser. Inventory data is not uploaded.",
      source: SOURCE,
      inventory: state,
      readiness: {
        currentMaxDays: readiness.currentStep.maxDays,
        certificateCount: readiness.count,
        steps: readiness.steps.map((row) => ({
          maxDays: row.step.maxDays,
          issuedOnOrAfter: row.step.issuedOnOrAfter,
          issuedBefore: row.step.issuedBefore,
          renewalsPerCertificatePerYear: Number(row.perCert.toFixed(3)),
          renewalsPerYear: Number(row.annual.toFixed(3)),
          multiplierVs398: Number(row.multiplier.toFixed(3)),
          recommendedLeadTimeDays: row.leadTimes,
          domainReuseDays: row.domainReuseDays,
        })),
        flags: readiness.flags,
      },
      checklist: buildChecklist(state, readiness),
    },
    null,
    2,
  );
}

export function toCsv(state, readiness) {
  const rows = [
    [
      "record_type",
      "name",
      "expiry",
      "method",
      "can_automate",
      "lifetime_days",
      "renewals_per_year",
      "lead_time_days",
      "notes",
    ],
  ];

  if (state.mode === "inventory") {
    for (const cert of state.certificates) {
      rows.push([
        "certificate",
        cert.name,
        cert.expiry,
        cert.method,
        cert.canAutomate ? "yes" : "no",
        "",
        "",
        "",
        cert.canAutomate ? "" : "Cannot automate renewal",
      ]);
    }
  } else {
    rows.push([
      "count",
      `${state.count} certificates`,
      "",
      state.countMethod,
      state.countMethod === "acme" ? "yes" : "partial",
      "",
      "",
      "",
      "Count-mode inventory",
    ]);
  }

  for (const row of readiness.steps) {
    rows.push([
      "lifetime_step",
      `${row.step.maxDays}-day maximum`,
      row.step.issuedOnOrAfter || "",
      "",
      "",
      row.step.maxDays,
      row.annual.toFixed(2),
      row.longestLead,
      issuanceWindowLabel(row.step),
    ]);
  }

  for (const item of buildChecklist(state, readiness)) {
    rows.push(["checklist", item, "", "", "", "", "", "", ""]);
  }

  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}

export function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
