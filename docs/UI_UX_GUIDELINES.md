# Design specification
Minimal modern Indonesian operational SaaS, clean white surface, navy text #142C3D, blue accent #2563EB, background #F8FAFC, border #E2E8F0, text #0F172A, muted #64748B, semantic #16A34A/#D97706/#DC2626. Inter, Lucide mono icons, flat 4–8 px radius, 4/8/12/16/24/32 spacing, tabular numbers. No excessive gradient, gimmicks, decorative labels. Status text + icon, not solely color. Use 4.5:1 contrast for normal text as design target; test keyboard/mobile.

| Route | Layout and actions |
|---|---|
| /dashboard | KPI strip, live pond table, production chart, alerts and recent feed, finance summary owner only |
| /monitoring | Independent pond values, last updated, parameter graphs, range filter, status/error and calibration |
| /ponds/:id | Dimensions, volume, active cohort, sensor assignments, event history |
| /cycles/:id | Overview / IoT / Feed / Production / Finance / Reports; date filter, progress, RAB and actual |
| /operations/feed | Mobile form pond/cycle SKU qty unit timestamp response; stock preview; post confirmation |
| /operations/sampling | count, sample weight, ABW preview, quality flag |
| /operations/transfers | source/destination, count, weight, validation |
| /operations/harvest | grade, quantity/weight, partial/total |
| /inventory | SKU table qty, stock minimum; cost owner only; receipt, correction, movement |
| /finance | cash, P&L, budget, invoices, journals, asset depreciation; drilldown source |
| /master/:type | search, filter, create/edit drawer, archive, export |
| /devices | assignment map, RSSI, offline, calibration, diagnostics (owner) |

Desktop sidebar 232–256 px, compact topbar, mobile bottom nav with menu overflow. Table columns prioritize relevant metrics; mobile cards or horizontal scroll. All screens loading/empty/invalid/offline/error states, retry actions, confirmation for posting/reversal. Null displays — with reason; stale data never says live. Live vs simulated, estimate vs actual clearly distinguished. Do not show operator finance links or fields. Avoid displaying ROI as universally comparable without scope. Format IDR via Intl and kg/ppm/°C units. Form preview not authority. UI design acceptance at 360, 768, 1440 px; no unintended clipping.
