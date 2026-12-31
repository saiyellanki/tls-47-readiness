import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import {
  METHODS,
  buildReadiness,
  createId,
  emptyInventoryState,
  formatNumber,
  loadState,
  methodById,
  saveState,
  workedExample,
} from "./model.js";
import { downloadText, toCsv, toJson, toMarkdown } from "./export.js";
import {
  LIFETIME_STEPS,
  SOURCE,
  formatLongDate,
  issuanceWindowLabel,
  todayIso,
} from "./schedule.js";
import { applyTheme, readTheme, toggleTheme } from "./theme.js";

const VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "inventory", label: "Inventory" },
  { id: "readiness", label: "Readiness" },
  { id: "checklist", label: "Checklist" },
];

const app = document.querySelector("#app");
let state = loadState();
let currentView = viewFromHash();
let statusMessage = "";
let theme = applyTheme(readTheme());

function viewFromHash() {
  const hash = location.hash.replace("#", "");
  return VIEWS.some((view) => view.id === hash) ? hash : "overview";
}

function persist() {
  saveState(state);
}

function setStatus(message) {
  statusMessage = message;
  const node = document.querySelector("[data-status]");
  if (node) node.textContent = message;
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "htmlFor") node.htmlFor = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "dataset") {
      Object.assign(node.dataset, value);
    } else {
      node.setAttribute(key, value === true ? "" : String(value));
    }
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function footer() {
  return el("footer", { className: "site-footer" }, [
    el("div", { className: "shell" }, [
      el("p", {}, [
        "Built with passion 🧡 by ",
        el("a", {
          href: "https://linkedin.com/in/hellosai",
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Sai Yellanki",
        }),
      ]),
    ]),
  ]);
}

function header() {
  return el("header", { className: "site-header" }, [
    el("div", { className: "shell" }, [
      el("div", { className: "brand-row" }, [
        el("div", {}, [
          el("p", { className: "eyebrow", text: "White paper companion" }),
          el("h1", { text: "TLS Lifetime Readiness Planner" }),
          el("p", {
            className: "lede",
            text: "See how renewal volume and lead time change as the maximum lifetime of publicly trusted TLS certificates steps down from 398 days toward 47 days.",
          }),
        ]),
        el("div", { className: "header-tools" }, [
          el("p", {
            className: "privacy-pill",
            text: "Stays in this browser. Nothing is uploaded.",
          }),
          el("button", {
            className: "theme-toggle",
            type: "button",
            "aria-pressed": theme === "dark" ? "true" : "false",
            text: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
            onClick: () => {
              theme = toggleTheme();
              render();
            },
          }),
        ]),
      ]),
      el(
        "nav",
        { className: "nav", "aria-label": "Planner views" },
        VIEWS.map((view) =>
          el("a", {
            href: `#${view.id}`,
            text: view.label,
            "aria-current": currentView === view.id ? "page" : null,
          }),
        ),
      ),
    ]),
  ]);
}

function sourceBox() {
  return el("aside", { className: "source-box" }, [
    el("h3", { text: "Verified schedule source" }),
    el("p", {
      text: `Lifetime dates come from the CA/Browser Forum ${SOURCE.requirementsTitle}, version ${SOURCE.requirementsVersion} (${SOURCE.requirementsDate}), section ${SOURCE.sectionValidity}.`,
    }),
    el("p", {}, [
      el("a", {
        href: SOURCE.requirementsUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        text: "CA/Browser Forum TLS Baseline Requirements",
      }),
    ]),
    el("p", {
      text: `Ballot ${SOURCE.ballotId}, ${SOURCE.ballotTitle}, was adopted on ${formatLongDate(SOURCE.ballotAdopted)}. The Baseline Requirements revision that introduced the schedule became effective on ${formatLongDate(SOURCE.ballotEffective)}.`,
    }),
    el("p", {}, [
      el("a", {
        href: SOURCE.ballotUrl,
        target: "_blank",
        rel: "noopener noreferrer",
        text: `Ballot ${SOURCE.ballotId}`,
      }),
    ]),
    el("p", {
      className: "muted",
      text: "A day is 86,400 seconds. Certificates already issued keep their original expiry; the new maximum applies to certificates issued on or after each effective date. Recommended lead times in this planner are operational guidance, not a Forum requirement.",
    }),
  ]);
}

function exampleBanner() {
  if (!state.usingExample) return null;
  return el("div", { className: "example-banner" }, [
    el("p", {
      text: "Showing a worked example of eight public certificates, including appliances that cannot automate. Edit the inventory or switch to a certificate count to model your own estate.",
    }),
    el("button", {
      className: "secondary",
      type: "button",
      text: "Use my own count",
      onClick: () => {
        state = emptyInventoryState();
        persist();
        render();
      },
    }),
  ]);
}

function overviewView(readiness) {
  const current = readiness.steps.find((row) => row.step.id === readiness.currentStep.id);
  return el("section", { className: "view", id: "overview" }, [
    exampleBanner(),
    el("div", { className: "panel" }, [
      el("div", { className: "hero-grid" }, [
        el("div", {}, [
          el("h2", { text: "Where the schedule stands" }),
          el("p", {
            className: "muted",
            text: `Using today’s date, ${formatLongDate(readiness.today)}, certificates issued now fall under the ${readiness.currentStep.maxDays}-day maximum.`,
          }),
          el("div", { className: "stat-grid" }, [
            stat("Certificates in view", String(readiness.count)),
            stat("Renewals / year now", formatNumber(current.annual)),
            stat("Renewals / year at 47 days", formatNumber(readiness.steps[3].annual)),
            stat(
              "Items that cannot automate",
              String(readiness.flags.length),
            ),
          ]),
        ]),
        sourceBox(),
      ]),
    ]),
    el("div", { className: "panel" }, [
      el("h2", { text: "Lifetime steps" }),
      el(
        "div",
        { className: "timeline" },
        LIFETIME_STEPS.map((step) =>
          el("div", { className: "timeline-item" }, [
            el("span", { className: "days-badge mono", text: `${step.maxDays} days` }),
            el("div", {}, [
              el("strong", { text: issuanceWindowLabel(step) }),
              el("p", {
                className: "muted",
                text: `MUST NOT exceed ${step.maxDays} days. SHOULD NOT exceed ${step.recommendedMaxDays} days. Domain and IP validation reuse: ${step.domainReuseDays} days.`,
              }),
            ]),
          ]),
        ),
      ),
    ]),
    el("div", { className: "panel" }, [
      el("h2", { text: "Worked result" }),
      el("p", {
        className: "muted",
        text: "These figures update as soon as the inventory changes. Open Readiness for lead time and automation flags.",
      }),
      stepCards(readiness),
    ]),
  ]);
}

function stat(label, value) {
  return el("div", { className: "stat" }, [
    el("span", { className: "label", text: label }),
    el("span", { className: "value", text: value }),
  ]);
}

function stepCards(readiness) {
  return el(
    "div",
    { className: "step-grid" },
    readiness.steps.map((row) =>
      el(
        "article",
        {
          className: `step-card${row.step.id === readiness.currentStep.id ? " current" : ""}`,
        },
        [
          el("p", { className: "eyebrow", text: row.step.label }),
          el("h3", { className: "mono", text: `${row.step.maxDays}-day maximum` }),
          el("p", { className: "muted", text: issuanceWindowLabel(row.step) }),
          el("p", {}, [
            el("strong", { text: `${formatNumber(row.annual)} ` }),
            "renewals per year",
          ]),
          el("p", {
            className: "muted",
            text: `${formatNumber(row.perCert, 2)} per certificate · ${formatNumber(row.multiplier, 2)}× the 398-day volume`,
          }),
          el("p", {
            text: `Longest recommended lead time in this estate: ${row.longestLead} days before expiry.`,
          }),
        ],
      ),
    ),
  );
}

function inventoryView() {
  return el("section", { className: "view", id: "inventory" }, [
    exampleBanner(),
    el("div", { className: "panel" }, [
      el("h2", { text: "Inventory" }),
      el("p", {
        className: "muted",
        text: "Use a certificate count for a quick model, or list certificates and appliances. Data is stored only in this browser.",
      }),
      el("div", { className: "mode-toggle" }, [
        modeButton("count", "Certificate count"),
        modeButton("inventory", "Certificate list"),
        el("button", {
          className: "ghost",
          type: "button",
          text: "Load worked example",
          onClick: () => {
            state = workedExample();
            persist();
            render();
          },
        }),
      ]),
      state.mode === "count" ? countForm() : inventoryTable(),
    ]),
  ]);
}

function modeButton(mode, label) {
  return el("button", {
    className: state.mode === mode ? "" : "secondary",
    type: "button",
    text: label,
    onClick: () => {
      state.mode = mode;
      state.usingExample = false;
      if (mode === "inventory" && state.certificates.length === 0) {
        state.certificates = [
          {
            id: createId(),
            name: "",
            expiry: "",
            method: state.countMethod,
            canAutomate: state.countMethod === "acme",
          },
        ];
      }
      persist();
      render();
    },
  });
}

function countForm() {
  return el("div", { className: "form-grid" }, [
    el("label", { htmlFor: "cert-count" }, [
      "Certificate count",
      el("input", {
        id: "cert-count",
        type: "number",
        min: "0",
        step: "1",
        value: String(state.count),
        onInput: (event) => {
          state.count = Math.max(0, Math.floor(Number(event.target.value) || 0));
          state.usingExample = false;
          persist();
          updateLiveRegions();
        },
      }),
    ]),
    el("label", { htmlFor: "count-method" }, [
      "Current renewal method",
      methodSelect(state.countMethod, (value) => {
        state.countMethod = value;
        state.usingExample = false;
        persist();
        render();
      }, "count-method"),
    ]),
  ]);
}

function methodSelect(value, onChange, id) {
  const select = el(
    "select",
    {
      id,
      onChange: (event) => onChange(event.target.value),
    },
    METHODS.map((method) =>
      el("option", { value: method.id, text: method.label }),
    ),
  );
  select.value = value;
  return select;
}

function inventoryTable() {
  const table = el("table", {}, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", { text: "Name" }),
        el("th", { text: "Expiry" }),
        el("th", { text: "Renewal method" }),
        el("th", { text: "Can automate" }),
        el("th", { text: "" }),
      ]),
    ]),
    el(
      "tbody",
      {},
      state.certificates.map((cert, index) => inventoryRow(cert, index)),
    ),
  ]);

  return el("div", {}, [
    el("div", { className: "table-wrap" }, [table]),
    el("div", { className: "toolbar" }, [
      el("button", {
        type: "button",
        text: "Add certificate",
        onClick: () => {
          state.certificates.push({
            id: createId(),
            name: "",
            expiry: "",
            method: "manual",
            canAutomate: false,
          });
          state.usingExample = false;
          persist();
          render();
        },
      }),
    ]),
  ]);
}

function inventoryRow(cert, index) {
  const nameId = `name-${cert.id}`;
  return el("tr", {}, [
    el("td", { "data-label": "Name" }, [
      el("input", {
        id: nameId,
        type: "text",
        value: cert.name,
        "aria-label": `Certificate ${index + 1} name`,
        onInput: (event) => {
          cert.name = event.target.value;
          state.usingExample = false;
          persist();
        },
      }),
    ]),
    el("td", { "data-label": "Expiry" }, [
      el("input", {
        type: "date",
        value: cert.expiry,
        "aria-label": `Certificate ${index + 1} expiry`,
        onInput: (event) => {
          cert.expiry = event.target.value;
          state.usingExample = false;
          persist();
          updateLiveRegions();
        },
      }),
    ]),
    el("td", { "data-label": "Renewal method" }, [
      methodSelect(cert.method, (value) => {
        cert.method = value;
        state.usingExample = false;
        persist();
        render();
      }),
    ]),
    el("td", { "data-label": "Can automate" }, [
      (() => {
        const select = el("select", {
          "aria-label": `Certificate ${index + 1} can automate`,
          onChange: (event) => {
            cert.canAutomate = event.target.value === "yes";
            state.usingExample = false;
            persist();
            render();
          },
        }, [
          el("option", { value: "yes", text: "Yes" }),
          el("option", { value: "no", text: "No" }),
        ]);
        select.value = cert.canAutomate ? "yes" : "no";
        return select;
      })(),
    ]),
    el("td", { "data-label": "Remove" }, [
      el("button", {
        className: "ghost",
        type: "button",
        text: "Remove",
        onClick: () => {
          state.certificates = state.certificates.filter((item) => item.id !== cert.id);
          state.usingExample = false;
          persist();
          render();
        },
      }),
    ]),
  ]);
}

function readinessView(readiness) {
  return el("section", { className: "view", id: "readiness" }, [
    exampleBanner(),
    el("div", { className: "panel" }, [
      el("h2", { text: "Readiness across each lifetime step" }),
      el("p", {
        className: "muted",
        text: "Renewals per year assume each certificate is replaced once per maximum lifetime, using a 365-day year. Lead time is the recommended number of days before expiry to start renewal.",
      }),
      stepCards(readiness),
    ]),
    el("div", { className: "panel" }, [
      el("h2", { text: "Recommended renewal lead time" }),
      el("p", {
        className: "muted",
        text: "Automated renewals can start later. Manual work needs a longer runway, and that runway has to shrink as lifetimes shrink.",
      }),
      leadTimeTable(readiness),
    ]),
    el("div", { className: "split" }, [
      el("div", { className: "panel" }, [
        el("h2", { text: "Cannot automate" }),
        readiness.flags.length
          ? el(
              "ul",
              { className: "flag-list" },
              readiness.flags.map((flag) =>
                el("li", { className: "flag" }, [
                  el("strong", { text: flag.name }),
                  el("p", { className: "muted", text: flag.reason }),
                ]),
              ),
            )
          : el("p", {
              className: "ok-note",
              text: "No certificates or appliances are currently flagged.",
            }),
      ]),
      el("div", { className: "panel" }, [
        el("h2", { text: "Upcoming expiries" }),
        upcomingList(readiness),
      ]),
    ]),
  ]);
}

function leadTimeTable(readiness) {
  const methods = METHODS.map((method) => method.id);
  return el("div", { className: "table-wrap" }, [
    el("table", {}, [
      el("thead", {}, [
        el("tr", {}, [
          el("th", { text: "Lifetime" }),
          ...methods.map((method) => el("th", { text: methodById(method).label })),
          el("th", { text: "Domain / IP reuse" }),
        ]),
      ]),
      el(
        "tbody",
        {},
        readiness.steps.map((row) =>
          el("tr", {}, [
            el("td", { "data-label": "Lifetime", text: `${row.step.maxDays} days` }),
            ...methods.map((method) => {
              const lead = row.leadTimes.find((item) => item.method === method);
              return el("td", {
                "data-label": methodById(method).label,
                text: `${lead ? lead.days : "—"} days`,
              });
            }),
            el("td", {
              "data-label": "Domain / IP reuse",
              text: `${row.domainReuseDays} days`,
            }),
          ]),
        ),
      ),
    ]),
  ]);
}

function upcomingList(readiness) {
  if (state.mode !== "inventory") {
    return el("p", {
      className: "muted",
      text: "Switch to the certificate list to track individual expiry dates.",
    });
  }
  if (!readiness.upcoming.length) {
    return el("p", { className: "muted", text: "Add expiry dates to see the next renewals." });
  }
  return el(
    "ul",
    { className: "upcoming" },
    readiness.upcoming.map((cert) =>
      el("li", {}, [
        el("strong", { text: cert.name || "Untitled certificate" }),
        el("p", {
          className: "muted",
          text:
            cert.daysRemaining < 0
              ? `Expired ${Math.abs(cert.daysRemaining)} days ago · ${methodById(cert.method).label}`
              : `${cert.daysRemaining} days remaining · ${methodById(cert.method).label}`,
        }),
      ]),
    ),
  );
}

function checklistView(readiness) {
  const markdown = toMarkdown(state, readiness);
  return el("section", { className: "view", id: "checklist" }, [
    exampleBanner(),
    el("div", { className: "panel" }, [
      el("h2", { text: "Migration checklist" }),
      el("p", {
        className: "muted",
        text: "Export the checklist as Markdown, JSON, or CSV, or copy it to the clipboard. Files are generated in the browser.",
      }),
      el("div", { className: "export-row" }, [
        exportButton("Download Markdown", () =>
          downloadText("tls-lifetime-checklist.md", markdown, "text/markdown"),
        ),
        exportButton("Download JSON", () =>
          downloadText("tls-lifetime-checklist.json", toJson(state, readiness), "application/json"),
        ),
        exportButton("Download CSV", () =>
          downloadText("tls-lifetime-checklist.csv", toCsv(state, readiness), "text/csv"),
        ),
        exportButton("Copy Markdown", async () => {
          await copyText(markdown);
          setStatus("Checklist copied to the clipboard.");
        }, "copy-markdown"),
      ]),
      el("p", { className: "status", "data-status": "", text: statusMessage }),
      el(
        "ol",
        { className: "checklist" },
        markdown
          .split("\n")
          .filter((line) => line.startsWith("- [ ] "))
          .map((line) => el("li", { text: line.replace("- [ ] ", "") })),
      ),
    ]),
    el("div", { className: "panel" }, [sourceBox()]),
  ]);
}

function exportButton(label, onClick, id) {
  return el("button", {
    type: "button",
    id,
    className: label.startsWith("Copy") ? "secondary" : "",
    text: label,
    onClick: async () => {
      try {
        await onClick();
        if (!label.startsWith("Copy")) setStatus(`${label.replace("Download ", "")} ready.`);
      } catch {
        setStatus("Could not complete that export in this browser.");
      }
    },
  });
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the textarea copy path when clipboard permission is denied.
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("copy failed");
}

function updateLiveRegions() {
  const readiness = buildReadiness(state, todayIso());
  const overview = document.querySelector("#overview .stat-grid");
  if (overview && currentView === "overview") {
    render();
    return;
  }
  if (currentView === "readiness" || currentView === "checklist") {
    render();
  }
  void readiness;
}

function render() {
  const readiness = buildReadiness(state, todayIso());
  const main = el("main", { className: "shell", id: "planner" }, [
    currentView === "overview" ? overviewView(readiness) : null,
    currentView === "inventory" ? inventoryView() : null,
    currentView === "readiness" ? readinessView(readiness) : null,
    currentView === "checklist" ? checklistView(readiness) : null,
  ]);

  app.replaceChildren(header(), main, footer());
}

window.addEventListener("hashchange", () => {
  currentView = viewFromHash();
  statusMessage = "";
  render();
});

render();
