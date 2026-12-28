# TLS Lifetime Readiness Planner

A browser-only companion planner for shrinking public TLS certificate lifetimes. Inventory stays in the browser; nothing is uploaded.

## Verified schedule

Maximum validity periods for publicly trusted TLS subscriber certificates, from the CA/Browser Forum TLS Baseline Requirements, section 6.3.2:

| Issued | Maximum lifetime |
| --- | --- |
| Before 15 March 2026 | 398 days |
| On or after 15 March 2026 and before 15 March 2027 | 200 days |
| On or after 15 March 2027 and before 15 March 2029 | 100 days |
| On or after 15 March 2029 | 47 days |

Ballot SC-081v3, *Introduce Schedule of Reducing Validity and Data Reuse Periods*, was adopted on 11 April 2025. Baseline Requirements revision 2.1.5 became effective on 16 May 2025. The same lifetime table remains in TLS Baseline Requirements version 2.3.2, dated 3 December 2026.

Primary sources:

- https://cabforum.org/working-groups/server/baseline-requirements/requirements/
- https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/

Lead times shown in the planner are operational recommendations from this tool. The Baseline Requirements set maximum lifetimes; they do not prescribe subscriber renewal lead times.

## Local use

```bash
npm install
npm test
npm run build
npm run preview
```

The production build is written to `dist/`.
