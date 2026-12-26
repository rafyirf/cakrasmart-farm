# Business Logic Specification
All formulas from PRD §6–7 are normative. Domain preview implementation packages/domain/formulas.mjs is a reference; use PostgreSQL numeric for posted finance.

## Production algorithm
Store signed events for stocking (+), mortality (-), harvested (-), transfer out (-)/in (+), approved adjustment (+/-). Net population = sum posted events by cycle_pond. No negative. Cross-pond transfers atomic; same cycle internal transfer nets out; external transfers carry biomass/cost. Cohort cannot overlap another active cohort in the same pond. Keep event timestamps/actor/source and reversal links.
Sampling ABW = sample total g / count; biomass = estimated population × ABW / 1000; size = 1000 / ABW. Selection latest valid sample at or before report time. Flag estimates and age. SR = (remaining alive + harvested alive + transferred out alive) / (stocked + external in) × 100 at correct scope (internal transfer excluded for whole cycle). Unknown denominator -> null; no clamping. FCR = feed kg / (ending biomass + harvest + transfer out − starting biomass − transfer in), no mortality biomass added under net method. ADG = (end weight − initial weight)/days; SGR = 100 × ln(end/initial)/days. Weighted FCR = total feed / compatible total gain. Feeding quota = biomass × rate /100; actual operator decides based on response.
Round for display only; invalid inputs return unavailable rather than 0. Panen projection based on expected population × target weight; remaining feed based on remaining growth and marginal FCR, do not double count sold fish.

## Inventory
Qty base (kg etc.), landed receipt cost (net purchase + allocated freight). Lock balance row by farm/item/location. New qty/value = old + receipt; MWA = new value/new qty; issue value = round(issue qty × pre-issue avg, 2); final issue consumes full residual. No negative qty/value. Record immutable stock movement and cost journal. Receipt not expense. Stock adjustment and backdated corrections require approval/re-cost flow; closed periods locked.

## Accounting table for implementation
| Source | Debit | Credit |
|---|---|---|
| Receipt | Inventory | Cash or payable |
| Stocking | WIP | Cash/payable/inventory |
| Feed/treatment | WIP | Inventory |
| Direct production cost | WIP | Cash/payable |
| Shared overhead | Clearing | Cash/payable |
| Allocate | WIP | Clearing |
| Harvest | Finished inventory | WIP |
| Sale | Cash/AR; COGS | Revenue; finished inventory |
| Settle AP | AP | Cash |
| Settle AR | Cash | AR |
| Capital | Cash | Equity |
| Asset buy | Fixed asset | Cash/AP |
| Depreciation | WIP/Expense | Accumulated depreciation |
| Abnormal loss | Loss | WIP/inventory |
| Owner withdrawal | Equity/prive | Cash |

Journal balanced; exactly one positive debit or credit per line; source unique; idempotency key unique by farm; closed-period posting refused. Finance entries carry cycle and cycle_pond where relevant. Stock receipt payment is separate from consumption; payment of invoice does not recognize revenue/expense twice. Record normal mortality without additional expense; exceptional loss only with approval.
Partial harvest and transfer: allocate WIP_before × biomass_out/biomass_before (verify ratio <=1, full harvest consumes all residual). Production closing zero WIP, no unexplained remaining population, no unallocated costs. Financial final snapshot only after harvest inventory sold/disposed and costs final; AR outstanding does not block final P&L. Late costs reallocate to WIP/finished/COGS via approved journal. Closing locks source events; later settlement permitted in open accounting period.
Cost pool by population-days / biomass-days / equal / volume / actual use / manual. Snapshot weights; use largest-remainder apportionment for rounded monetary units (ties stable ID), avoiding negative allocations; total allocated exact. No zero weight sum. Depreciation straight-line (cost-residual)/months, prorate selected policy, cap at depreciable base. Monthly unique asset/period.

## Reporting
HPP production = cost allocated to harvested kg / harvested kg. HPP sale = COGS/kg sold. Cost actual during cycle = production costs incurred/consumed net reversals, not WIP + COGS counted twice. Laba kotor = revenue − COGS; laba manajerial = gross − attributed other expenses + related other income. Margin profit/revenue; ROI profit/total cost. Cash net cash inflow minus outflow; eliminate internal transfers. Budget baseline approved; actual by cost category from consumption not purchase. Forecast separate actual, null for denominator 0.

## Reference expected results
10,000 stock × 3 g, 500 mortality, ABW 80 g, 850 kg feed: 9,500 live; SR 95%; biomass 760 kg; gain 730; FCR 1.16438356; rate 1.5% -> 11.4 kg/day. Purchase 300 kg Rp4,205,000 then consume 15 kg -> WIP Rp210,250 and remaining 285 kg/Rp3,994,750. Final 1,250 kg, Rp18.5m cost and Rp25m sales -> HPP Rp14,800/kg, profit Rp6.5m, margin 26%.

Implementation refinement from PRD: largest-remainder allocation at the smallest monetary unit, rather than assigning cumulative rounding residual to a single largest-weight row. This preserves nonnegative allocations even for tiny pools; owner to confirm before release.
