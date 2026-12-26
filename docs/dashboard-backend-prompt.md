# Backend prompt: FreightIQ live dashboard API

Implement the dashboard data API for the FreightIQ React frontend. Inspect the existing FastAPI models and database first. Do not return mock values or infer missing business metrics from unrelated fields.

## Existing endpoint to extend

The backend already has a protected `GET /api/v1/rfq/dashboard` endpoint with `period=day|month|year`, optional `date_from`, `date_to`, and `source_type`. Preserve its current response fields and backwards compatibility. Extend its response with the real dashboard metrics and chart series below, using the same date range and source filter.

Require the existing `X-API-Key` protection. Validate `date_to >= date_from`; return ISO dates and numeric values. Use `null` when a metric cannot be calculated from persisted data. Exclude test/seed data unless the existing application explicitly includes it.

## Required response fields

```json
{
  "filters": {
    "period": "day",
    "date_from": "2026-10-22",
    "date_to": "2026-11-21",
    "source_type": null
  },
  "summary": {
    "total_rfqs": 128,
    "quotes_sent": 96,
    "win_rate_percent": 34.0,
    "average_margin_amount": 212.0,
    "average_margin_percent": 18.4,
    "pending_quotes": 18,
    "ai_accuracy_percent": 94.0,
    "average_response_time_minutes": 18.0,
    "active_loads": 22
  },
  "status_counts": {"PENDING_REVIEW": 18, "APPROVED": 5, "QUOTED": 96},
  "time_series": [
    {"period":"2026-11-20","rfqs_received":28,"quotes_sent":18,"quote_amount_total":12345.0,"average_response_time_minutes":18.0,"ai_accuracy_percent":94.0}
  ],
  "quote_outcomes": [
    {"name":"Won","count":34}, {"name":"Lost","count":44}, {"name":"Pending","count":18}
  ],
  "profitable_lanes": [
    {"lane":"Chicago, IL → Dallas, TX","loads_count":24,"average_margin_amount":385.0,"total_margin_amount":9240.0}
  ],
  "equipment_demand": [{"name":"Reefer","count":38}],
  "load_status_counts": {"TENDERED":8,"IN_TRANSIT":12,"DELIVERED":20,"EXCEPTION":2},
  "data_availability": {
    "margin": true,
    "outcomes": true,
    "ai_accuracy": true,
    "response_time": true,
    "loads": true
  }
}
```

Values above show the response shape only; calculate actual values from the database. If a domain model/table is absent (for example load tracking or win/loss outcomes), return `null` for the corresponding summary metric, an empty chart array or zero-count status buckets as appropriate, and set its `data_availability` flag to `false`. Do not fabricate chart points.

## Metric definitions

- `total_rfqs`: count of records classified as RFQs within the selected date range.
- `quotes_sent`: count of RFQs whose quote was successfully sent; do not count drafts or merely approved quotes.
- `win_rate_percent`: won outcomes divided by resolved outcomes (won + lost), multiplied by 100. Exclude pending outcomes.
- `average_margin_amount` and `average_margin_percent`: averages over sent quotes with persisted carrier cost and customer price. Define margin amount as customer price minus carrier cost; use the backend's documented margin basis if it includes fuel/accessorial costs.
- `pending_quotes`: count of RFQs awaiting broker review or quote send. Document which persisted statuses are included.
- `ai_accuracy_percent`: derive from extraction evaluation/correction records. Do not substitute model confidence score.
- `average_response_time_minutes`: average elapsed time between RFQ receipt and first successful quote send.
- `active_loads`: loads in tendered, in-transit, or exception states that are not delivered/cancelled.
- `time_series`: return one bucket per selected interval, including zero-activity buckets so charts have a continuous time axis.
- `quote_outcomes`: counts for Won, Lost, Pending.
- `profitable_lanes`: rank lanes by total margin descending; return the top 10.
- `equipment_demand`: RFQ/load counts grouped by normalized equipment type.
- `load_status_counts`: counts grouped by the persisted load status.

## Implementation requirements

1. Use database aggregation/query logic; avoid loading an unbounded table into Python memory.
2. Normalize status and equipment values consistently.
3. Add/update Pydantic response models and endpoint tests for date filters, empty datasets, and unavailable domains.
4. Keep existing `total_rfqs`, `status_counts`, `quotes`, `time_series`, `top_lanes`, `commodities`, and `transport_types` fields available until all existing consumers are migrated.
5. Document the required persisted fields/tables for outcomes, extraction corrections, quote costs, and loads if they do not exist yet.
