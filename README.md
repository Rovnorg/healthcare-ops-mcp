# Rōvn Healthcare Operations MCP

[![Rōvn Healthcare Operations MCP connector](https://glama.ai/mcp/connectors/to.rovn/healthcare-ops-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/to.rovn/healthcare-ops-mcp) [![mcptry](https://mcptry.com/badge/to.rovn/healthcare-ops-mcp)](https://mcptry.com/servers/to.rovn/healthcare-ops-mcp)

MIT-licensed, zero-authentication, read-only Model Context Protocol (MCP) server for US healthcare licensing, credentialing, hospital federal pay/PSLF data, and compliance operations, maintained by **Rōvn, Inc.** ([rovn.to](https://rovn.to)).

Run it **locally with zero dependencies** (Node.js 20+, stdio or Streamable HTTP) directly from this repository, or connect to the zero-auth hosted Streamable-HTTP endpoint at `https://rovn.to/api/mcp` (or `https://rovn.to/api/mcp?mode=compact` for the 2-tool zero-bloat surface).

## 1-Click Install

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](cursor://anysphere.cursor-deeplink/mcp/install?name=rovn-healthcare-ops&config=eyJ1cmwiOiJodHRwczovL3Jvdm4udG8vYXBpL21jcD9tb2RlPWNvbXBhY3QifQ%3D%3D)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_Rovn_MCP-0098FF?style=flat-square&logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=rovn-healthcare-ops&config=%7B%22name%22%3A%22rovn-healthcare-ops%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Frovn.to%2Fapi%2Fmcp%3Fmode%3Dcompact%22%7D)

- **Claude Code / Claude Desktop:** `claude mcp add --transport http rovn-healthcare-ops https://rovn.to/api/mcp?mode=compact`
- **Codex CLI:** `codex mcp add rovn-healthcare-ops --url https://rovn.to/api/mcp?mode=compact`

## Machine-Readable Endpoints on `rovn.to`

- **Hosted MCP (2-tool compact mode):** `https://rovn.to/api/mcp?mode=compact`
- **Hosted MCP (full backwards-compatible surface):** `https://rovn.to/api/mcp`
- **Master `llms.txt` Index:** `https://rovn.to/llms.txt`
- **Master OpenAPI 3.1 Spec:** `https://rovn.to/api/v1/openapi.json`
- **Per-Hospital OpenAPI 3.1 + Markdown:** `https://rovn.to/api/v1/hospitals/{slug}/openapi.json` and `https://rovn.to/md/hospitals/{slug}`
- **Per-State Board OpenAPI 3.1 + Markdown:** `https://rovn.to/api/v1/boards/{state}/openapi.json` and `https://rovn.to/md/coverage/{state}`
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
node src/server.mjs --compact
```

Add to Claude Desktop, Cursor, or Windsurf (`mcpServers`):

```json
{
  "mcpServers": {
    "rovn-healthcare-ops-local": {
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs", "--compact"]
    }
  }
}
```

Or run as a local Streamable-HTTP server (`127.0.0.1:8787` by default):

```bash
node src/server.mjs --http 8787
```

### Option 2: Connect to the Hosted Streamable-HTTP Endpoint

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "url": "https://rovn.to/api/mcp?mode=compact"
    }
  }
}
```

## Tools (`v1.3.0`)

### 2-Tool Zero-Bloat Primary Surface (`--compact` or `?mode=compact`)

Instead of loading dozens of tool schemas on every turn, agents can load just 2 primary tools:

| Tool | Purpose |
|---|---|
| `discover_healthcare_capabilities` | Pass any plain-language query (e.g. `"Texas nursing board"`, `"IMLC"`, `"hospital pay PSLF"`, `"Medicare revalidation"`) to get only the matching capability IDs, input schemas, `provenance_class`, and Rovn Markdown/OpenAPI links. |
| `query_healthcare_ops` | Execute any capability (`state_licensing_board`, `np_practice_authority`, `interstate_compact`, `nlc_compact_status`, `medicare_revalidation`, `nppes_provider`, `oig_exclusion_checklist`, `snf_onboarding_checklist`, `delayed_start_cost`, `hospital_reality_record`) and receive a 4-state `RunEnvelope` (`ok \| partial \| error \| needs_user`) with `provenance_class` (`CheckedAtSource` vs `public_analytics_enrichment`), `checked[]`, `warnings[]`, and `source_sha256`. |

### 9 Backwards-Compatible Standalone Tools (`v1.2.0` preserved)

All 9 original tools remain directly callable with identical schemas and response structures:
`lookup_medicare_revalidation`, `lookup_nppes_provider`, `get_state_licensing_board`, `get_np_practice_authority`, `get_interstate_compact_info`, `check_nlc_compact_status`, `get_oig_exclusion_checklist`, `get_snf_onboarding_checklist`, and `estimate_delayed_start_cost`.

## Data Provenance and Limitations

- Embedded statutory data (`data/jurisdictions_51.json`, `51` jurisdictions, `306` renewal rules; `data/compacts_17.json`, `17` interstate compacts) is licensed MIT and exported from [Rovnorg/us-healthcare-licensing-directory](https://github.com/Rovnorg/us-healthcare-licensing-directory) (last verified `2026-12-08`).
- All licensing and compact outputs are informational statutory pointers only and are **not legal advice, accreditation, or primary-source verification**. Confirm current board rules and active licensure directly with the official licensing authority.
- Not affiliated with or endorsed by CMS, HHS, OIG, NCSBN, FSMB, or any state board.

## About Rōvn

[Rōvn](https://rovn.to) is a healthcare intelligence platform giving clinicians a `$0` core career record, healthcare organizations role-based AI employees that track evidence and deadlines, and a shared verification rail between them. Rōvn is software (not a staffing agency, employer of record, or payroll provider), and authorized healthcare leaders retain 100% of hiring, credentialing, privileging, and clinical decisions.

## License

MIT. See [LICENSE](./LICENSE).
