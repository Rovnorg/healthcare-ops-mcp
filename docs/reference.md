# Reference

## How to read a result

Every tool returns the same JSON twice: as `structuredContent`, and as text in `content` for older clients. `tools/list` gives the full input and output schema of each tool.

| Field | Meaning |
|---|---|
| `sources` | Pages behind the answer. Most are official; a few belong to a national association. `link_status` says how the link was last seen. Empty for the cost calculator. |
| `citation` | Who to credit, the link and the date. `cite_as` is the sentence to quote. See [how to cite](citing.md). |
| `null_status` | Sits beside any `null` and gives a short code for the reason. |
| `status_legend` | Explains each `null_status` code used in this result. The tables below explain the other codes. |
| `disclaimer` | What the answer is not. |
| `error` | Present only when the call failed, together with `isError: true`. It says what to change in the input. |

### How sure is a value

In the licensing data, `field_status` and `npReviewStatus` say how often official text for a value was found. A reader is one automated pass over the text of official pages in a search index.

| Code | Meaning |
|---|---|
| `two_readers` | Two separate passes found official text for the value. |
| `one_reader` | One pass found official text for the value. |
| `unverified` | The review could not settle the value. Treat it as a lead, not a fact. |

Other results use their own codes, from strongest to weakest:

| Where | Code | Meaning |
|---|---|---|
| `confidence` of a compact | `official_text_indexed` | The status and counts come from official text in a search index. |
| | `secondary_or_conflicting` | A count comes from another body, such as a professional association, or sources disagree. `status_detail.note` says which. |
| `confidence` of a check for a new hire | `official_text_seen` | The rule was found in official text in a search index. |
| | `secondary_source_only` | Only a secondary source was found. |
| `link_status` | `live_confirmed` | The live page was opened. |
| | `indexed_official` | Seen as an official page in a search index, not opened live. |
| | `waf_gated` | The site refuses automated visits. |
| | `unconfirmed` | The right body, but the exact page was not seen. |

### Nurse practitioner tiers

`full`, `reduced` and `restricted` are the [State Practice Environment](https://www.aanp.org/advocacy/state/state-practice-environment) categories of the American Association of Nurse Practitioners (AANP). They are not terms of state law.

| Tier | Meaning |
|---|---|
| `full` | Nurse practitioners evaluate, diagnose, order and interpret tests, and start and manage treatment, including prescribing, under the board of nursing alone. Some of these states ask for a transition period first. |
| `reduced` | State law limits at least one part of practice, for example through a career long collaborative agreement. |
| `restricted` | State law restricts at least one part of practice and calls for career long supervision, delegation or team management. |

Rōvn assigned each label from the state rule in `npCpaStatute`, so a label can differ from the AANP label for the same state. `npReviewStatus` says how well that rule was confirmed.

### Checks for a new hire

`criminal_background` covers fingerprint checks and name based record checks. Some checks are due within days after hire, not before. The `summary` of each entry says which.

### Exclusion screening independence and scope boundary

HHS OIG LEIE, SAM.gov federal debarment and state Medicaid exclusion lists are independent checks: a clear SAM.gov search never clears or substitutes for a fresh state Medicaid check, and a state Medicaid sanction must not be conflated with SAM.gov. Live transactional workflows in the separate Rōvn CVO engine (such as Texas TDLR allied health Socrata checks, May 2025 BLS OEWS wage benchmarks, CMS 9115-F FHIR payer directory lookups and school-only verification packages) are outside this read-only reference server.

### Lookup status

| `lookupStatus` | Meaning |
|---|---|
| `enrollments_returned`, `found` | CMS returned records for this NPI. |
| `no_rows_returned`, `no_match` | CMS answered and holds no record for this NPI in that list. |
| `rejected_by_source` | NPPES refused the number as invalid. Check it. |
| `unexpected_response` | CMS answered, but not with a record for this NPI. Nothing from the answer is shown. |
| `upstream_unavailable` | CMS did not answer. Try again. |

### Defaults of the cost calculator

`open_hires` is 1 and `hours_per_week` is 36 when you leave them out. `defaulted_inputs` and `note` name each default that was used. No rate has a default.

Agency premium requires both hourly rates. Multiply the positive difference between them by weekly hours, delayed days and hires, then divide by seven. Delayed billing is daily unbilled revenue per hire times delayed days and hires. The calculation uses the supplied numbers at their full parsed precision, even when the displayed hourly difference or hours are rounded. Each cost rounds to cents, with half cents rounded up, before the total is added.

A missing cost is `null`. The total includes whichever costs can be calculated and is `null` if neither can be calculated. If agency cover lets the facility keep billing, use the premium alone.

### Compact mode and RunEnvelope

Start the server with `node src/server.mjs --compact` (or call `POST /mcp?mode=compact` over local HTTP) to expose a 2-tool surface in `tools/list`: `discover_healthcare_capabilities` and `query_healthcare_ops`. All 12 direct tools remain callable for backwards compatibility.

`query_healthcare_ops` wraps every answer in a 4-state `RunEnvelope` with `provenance_class`, `checked`, `warnings`, `source_sha256` (a SHA-256 hex digest of the canonical payload), `sources`, `citation` and `status_legend`:

| Field | Value | Meaning |
|---|---|---|
| `status` | `ok` | Capability completed with a usable answer. |
| | `partial` | Capability returned degraded or fallback output; check `warnings`. |
| | `error` | Capability failed or could not validate the request. |
| | `needs_user` | Caller must supply or correct a required input before retrying. |
| `provenance_class` | `CheckedAtSource` | Live lookup queried directly from a federal CMS endpoint. |
| | `public_analytics_enrichment` | Reference dataset, checklist, calculation or public federal hospital record. |

## Run it over HTTP

```bash
node src/server.mjs --http 8787
```

It answers `POST /mcp` with one JSON body, and `GET /healthz`. It keeps no session and opens no event stream.

| Variable | Default | Use |
|---|---|---|
| `PORT` | `8787` | The port, when none follows `--http`. |
| `HOST` | `127.0.0.1` | The address to listen on. |
| `MCP_ALLOWED_HOSTS` | none | Extra host names clients may use, separated by commas. A port in an entry is ignored. |
| `MCP_ALLOWED_ORIGINS` | none | Extra web origins whose pages may call it from a browser, such as `https://app.example.com`, separated by commas. |

The server answers only `localhost`, `127.0.0.1`, `[::1]` and the address in `HOST`. Any other host name or web origin gets `403`. It does not start when an entry in either list cannot be read. With `HOST=0.0.0.0`, list the names your clients use:

```bash
HOST=0.0.0.0 MCP_ALLOWED_HOSTS=mcp.example.com node src/server.mjs --http 8787
```

There is no login, no encryption and no rate limit in this mode. If other people can reach it, put it behind a proxy that provides all three.

## Protocol

MCP revisions `2025-03-26`, `2025-06-18` and `2025-11-25`, over stdio or Streamable HTTP. Revision `2026-07-28` is not supported yet, so a client that speaks only that one cannot connect. The server offers tools only: no resources and no prompts.

Only `2025-03-26` has batches. A batch holds at most 10 messages, and the server answers them one at a time.

## Update the data

```bash
npm run sync-data        # download the published licensing file and record its hash
npm run sync-data -- --file medicare-revalidation-state-totals-2026-11.csv
npm run check-data       # compare the files with the recorded hashes
npm run build-examples   # then rebuild the examples
npm test                 # fails if a count in the README is now out of date
```

The Medicare counts are rows of the CMS list. CMS lists an enrollment once for every NPI attached to it, so there are more rows than enrollments. The CSV file keeps its published column name `total_medicare_enrollments`, and the tool returns that column as `rows_in_cms_list`. Counts of enrollments are in the [revalidation dataset](https://github.com/Rovnorg/cms-medicare-revalidation-us).

Before a release, publish the [licensing directory](https://github.com/Rovnorg/us-healthcare-licensing-directory) and the [revalidation dataset](https://github.com/Rovnorg/cms-medicare-revalidation-us) first. Then run both `sync-data` commands. Each must end with `(unchanged)`. If one does not, this repository holds data its source does not show.

## Changes in 1.4.0

These can break a caller of 1.2.0:

- Renewal values can now be `null`: `required_hours`, `ce_broker_mandated`, `estimated_fee_usd` and `cycle_months`. They used to hold a number or a yes or no in every case. `null_status` gives the reason.
- `get_state_licensing_board`: `lastVerifiedUtc` is now `lastReviewedUtc`, because the data was reviewed, not checked live.
- `lookup_medicare_revalidation`: `datasetEdition` is now `null`, because CMS does not state the edition in its answer. A due date CMS left blank stays blank, with `dueDateStatus`. It used to read TBD.
- An unknown tool is now the JSON-RPC error `-32602`. It used to be a result with `isError`.
- Unknown arguments, figures sent as text and an NPI with a wrong check digit are now errors.
- A message without `"jsonrpc": "2.0"` is refused.
- HTTP: a request needs `Content-Type: application/json`, or it gets `415`. An `MCP-Protocol-Version` the server does not support, such as `2024-11-05`, gets `400`. Host names and web origins that are not on the list get `403`. See [Run it over HTTP](#run-it-over-http).
- An error reply to a message whose `id` cannot be read has no `id`. It used to have a `null` one, which the MCP schema does not allow.

New or corrected:

- Three new direct tools (`check_imlc_compact_status`, `get_prestart_requirements` and `get_medicare_revalidation_exposure`) plus two compact router tools (`discover_healthcare_capabilities` and `query_healthcare_ops`) for `--compact` and `?mode=compact` 2-tool mode with 4-state `RunEnvelope` provenance receipts.
- Every tool has a title and an output schema. Every result has `sources`, `citation` and `status_legend`.
- `get_np_practice_authority`: `imlcStatus` separates states that issue licenses through the medical compact from states that joined and are still implementing. `imlcMember` is true for both.
- `get_interstate_compact_info`: a credential such as RN, MD or EMT finds its compact. RN used to return the APRN Compact.
- Both live lookups show a record only when it carries the NPI you asked for.
- A state can be written `D.C.` or `Washington, DC`.
- The server now starts when it is called through a symbolic link, as npm does.
