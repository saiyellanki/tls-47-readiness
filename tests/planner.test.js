import test from "node:test";
import assert from "node:assert/strict";
import {
  LIFETIME_STEPS,
  SOURCE,
  stepForIssuanceDate,
} from "../src/schedule.js";
import {
  buildReadiness,
  recommendedLeadTimeDays,
  renewalsPerCertificatePerYear,
  workedExample,
} from "../src/model.js";
import { toCsv, toJson, toMarkdown } from "../src/export.js";

test("lifetime steps match the verified CA/Browser Forum schedule", () => {
  assert.deepEqual(
    LIFETIME_STEPS.map((step) => [
      step.maxDays,
      step.issuedOnOrAfter,
      step.issuedBefore,
    ]),
    [
      [398, null, "2026-03-15"],
      [200, "2026-03-15", "2027-03-15"],
      [100, "2027-03-15", "2029-03-15"],
      [47, "2029-03-15", null],
    ],
  );
  assert.equal(SOURCE.ballotAdopted, "2025-04-11");
  assert.equal(SOURCE.ballotEffective, "2025-05-16");
});

test("issuance date selects the correct maximum lifetime", () => {
  assert.equal(stepForIssuanceDate("2026-03-14").maxDays, 398);
  assert.equal(stepForIssuanceDate("2026-03-15").maxDays, 200);
  assert.equal(stepForIssuanceDate("2027-03-14").maxDays, 200);
  assert.equal(stepForIssuanceDate("2027-03-15").maxDays, 100);
  assert.equal(stepForIssuanceDate("2029-03-14").maxDays, 100);
  assert.equal(stepForIssuanceDate("2029-03-15").maxDays, 47);
});

test("worked example produces immediate readiness numbers and flags", () => {
  const state = workedExample();
  const readiness = buildReadiness(state, "2026-12-28");
  assert.equal(readiness.count, 8);
  assert.equal(readiness.currentStep.maxDays, 200);
  assert.equal(readiness.flags.length, 4);
  const step47 = readiness.steps.find((row) => row.step.maxDays === 47);
  assert.ok(step47.annual > readiness.steps[0].annual);
  assert.equal(recommendedLeadTimeDays(47, "manual") >= 21, true);
  assert.equal(Number(renewalsPerCertificatePerYear(47).toFixed(2)), 7.77);
});

test("exports include the schedule citation and inventory", () => {
  const state = workedExample();
  const readiness = buildReadiness(state, "2026-12-28");
  const markdown = toMarkdown(state, readiness);
  const json = JSON.parse(toJson(state, readiness));
  const csv = toCsv(state, readiness);
  assert.match(markdown, /SC-081v3/);
  assert.match(markdown, /47-day maximum/);
  assert.equal(json.source.requirementsVersion, "2.3.2");
  assert.match(csv, /vpn-gateway appliance/);
});
