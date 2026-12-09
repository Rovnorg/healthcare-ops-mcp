# Rōvn Healthcare Operations MCP

[![Rōvn Healthcare Operations MCP connector](https://glama.ai/mcp/connectors/to.rovn/healthcare-ops-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/to.rovn/healthcare-ops-mcp) [![mcptry](https://mcptry.com/badge/to.rovn/healthcare-ops-mcp)](https://mcptry.com/servers/to.rovn/healthcare-ops-mcp)

MIT-licensed, zero-authentication, read-only Model Context Protocol (MCP) server for US healthcare licensing, credentialing, and compliance operations, maintained by **Rōvn, Inc.** ([rovn.to](https://rovn.to)).

Run it **locally with zero dependencies** (Node.js 20+, stdio or Streamable HTTP) directly from this repository, or connect to the free hosted zero-auth Streamable-HTTP endpoint at `https://rovn.to/api/mcp`.

- **Hosted MCP Endpoint (Streamable HTTP, 12 tools):** `https://rovn.to/api/mcp`
- **Discovery Manifest:** `https://rovn.to/.well-known/mcp.json`
- **Official MCP Registry ID:** `to.rovn/healthcare-ops-mcp`
- **Agent Card:** `https://rovn.to/.well-known/agent-card.json`
- **Canonical Entity Info:** `https://rovn.to/ai-info`
- **Upstream Open Dataset:** [Rovnorg/us-healthcare-licensing-directory](https://github.com/Rovnorg/us-healthcare-licensing-directory) (MIT)
- **Authentication:** None (public federal APIs and public statutory reference data only)
- **Privacy Boundary:** Strictly zero patient PHI and zero stored user lookups (see [SECURITY.md](./SECURITY.md)).

## Quick Start

### Option 1: Run Locally from Source (stdio, zero dependencies)

Requires Node.js `>= 20.0.0`. No `npm install` or API keys needed.

```bash
git clone https://github.com/Rovnorg/healthcare-ops-mcp.git
cd healthcare-ops-mcp
npm test
node src/server.mjs
```

Add to Claude Desktop, Cursor, or Windsurf (`mcpServers`):

```json
{
  "mcpServers": {
    "rovn-healthcare-ops-local": {
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

Or run as a local Streamable-HTTP server (`127.0.0.1:8787` by default):

```bash
node src/server.mjs --http 8787
```

### Option 2: Connect to the Free Hosted Streamable-HTTP Endpoint

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "url": "https://rovn.to/api/mcp"
    }
  }
}
```

### Direct JSON-RPC 2.0 Verification (`curl`)

```bash
curl -sS -X POST https://rovn.to/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

## Tools (`v1.2.0`)

### 9 Standalone Tools Included in This Repository (Local stdio / Local HTTP + Hosted)

All 9 tools below run 100% locally from `src/` and `data/` (with `lookup_nppes_provider` and `lookup_medicare_revalidation` querying CMS public APIs directly):

| Tool | Source / Scope | Description |
|---|---|---|
| `lookup_medicare_revalidation` | Live `data.cms.gov` + NPPES | Look up CMS Medicare revalidation due dates, enrollment IDs, specialties, and reassignment status by 10-digit NPI. |
| `lookup_nppes_provider` | Live `npiregistry.cms.hhs.gov` | Look up public CMS NPPES v2.1 legal name, alternate names, primary taxonomy, practice state, and matching state Medicaid exclusion pointers by 10-digit NPI. |
| `get_state_licensing_board` | Local `data/jurisdictions_51.json` | Official RN/LPN licensing board, medical/osteopathic/PA boards, CNA registry URLs (noting dedicated vs board fallback), NLC status, and renewal cycles across all 51 US jurisdictions (50 states + DC). |
| `get_np_practice_authority` | Local `data/jurisdictions_51.json` | NP practice authority tier (full / reduced / restricted), transition-to-practice hours, statutory citation, and MD/DO/NP/PA/RN/CRNA renewal snapshots across all 51 US jurisdictions. |
| `get_interstate_compact_info` | Local `data/compacts_17.json` | Covered clinical roles, license mechanism, status summary, key compliance rules, and official commission verification links across all 17 US healthcare occupational licensure interstate compacts. |
| `check_nlc_compact_status` | Local `data/jurisdictions_51.json` | Check Nurse Licensure Compact (NLC) multistate eligibility between a nurse's primary state of residence and optional target work state across all 51 US jurisdictions (40 implemented states, 41 enacted). |
| `get_oig_exclusion_checklist` | Local `src/tools.mjs` | Structured federal HHS OIG LEIE, SAM.gov, and state Medicaid exclusion screening steps and verification boundaries for healthcare employers. |
| `get_snf_onboarding_checklist` | Local `src/tools.mjs` | 4-track parallel skilled nursing facility (SNF) onboarding checklist separating portable clinician records from employer-fresh checks under 42 CFR 483.12 and 483.156. |
| `estimate_delayed_start_cost` | Local `src/tools.mjs` | Pure caller-supplied arithmetic for delayed-start agency spread and delayed-billing exposure (zero invented defaults). |

### 3 Additional Hosted Documentation Tools on `https://rovn.to/api/mcp` (12 Tools Total Hosted)

The hosted Streamable-HTTP endpoint at `https://rovn.to/api/mcp` serves the 9 operational tools above plus 3 read-only Rōvn website index tools:

| Tool | Description |
|---|---|
| `ask_rovn_healthcare_ops` | Grounded search across Rōvn's public healthcare credentialing guides, 51-jurisdiction boards, CMS revalidation study, and comparisons. |
| `compare_credentialing_platforms` | Dated public-documentation comparison of healthcare credentialing platforms across record ownership, SNF/CNA scope, and offer-to-shift workflow. |
| `get_healthcare_ai_benchmarks` | Dated primary-source healthcare workforce and CMS Medicare revalidation benchmarks. |

## Data Provenance and Limitations

- Embedded statutory data (`data/jurisdictions_51.json`, `51` jurisdictions, `306` renewal rules; `data/compacts_17.json`, `17` interstate compacts) is licensed MIT and exported from [Rovnorg/us-healthcare-licensing-directory](https://github.com/Rovnorg/us-healthcare-licensing-directory) (last verified `2026-12-08`).
- All licensing and compact outputs are informational statutory pointers only and are **not legal advice, accreditation, or primary-source verification**. Confirm current board rules and active licensure directly with the official licensing authority.
- Not affiliated with or endorsed by CMS, HHS, OIG, NCSBN, FSMB, or any state board.

## About Rōvn

[Rōvn](https://rovn.to) is a healthcare intelligence platform giving every clinician a live career home that runs their paperwork, every healthcare organization an operating system run by AI on top of its existing tools, and a shared agent-to-agent rail that moves verified work between them. Rōvn is software (not a staffing agency, employer of record, or payroll provider), and authorized healthcare leaders retain 100% of hiring, credentialing, privileging, and clinical decisions.

## License

MIT. See [LICENSE](./LICENSE).
