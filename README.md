# Rōvn Healthcare Operations MCP

Answers questions about US healthcare licensing, licensure compacts, checks for a new hire and Medicare revalidation, inside Claude, ChatGPT, Cursor and other assistants that speak the Model Context Protocol (MCP).

Answers about rules link the official pages and mark the values nobody has confirmed. Everything is read only, with no account and no API key. Made by [Rōvn](https://rovn.to) and MIT licensed.

## What an answer looks like

You ask:

> A nurse lives in Georgia and has a multistate license. Can she work in Massachusetts?

The assistant calls `check_nlc_compact_status` with `{"home_state": "GA", "work_state": "MA"}`. This is the real output, cut to the main fields ([full response](examples/tools/check_nlc_compact_status.response.json)):

```json
{
  "multistateNlcEligible": false,
  "compactSituation": "work_state_enacted_not_implemented",
  "whatTheCompactAllows": "As of the 2026-12-25 review, Massachusetts had enacted the NLC but had not implemented it. Signed November 20, 2024. The state board says the NLC is not in effect until implementation is complete and gives May 2027 as a target. Multistate licensees may not practice there on that license yet. Check whether it has gone live since. Until the NLC is in effect there, a multistate license from Georgia does not reach Massachusetts, and the nurse needs a license issued by Massachusetts.",
  "sources": [
    {
      "title": "Commonwealth of Massachusetts: NLC implementation status",
      "url": "https://www.mass.gov/info-details/the-nurse-licensure-compact-nlc",
      "type": "state",
      "link_status": "indexed_official"
    }
  ],
  "citation": {
    "cite_as": "Nurse Licensure Compact status, Georgia and Massachusetts, compiled by Rōvn (https://rovn.to/compacts/nlc), reviewed 2026-12-25; official authority: Nurse Licensure Compact (https://www.nursecompact.com/)."
  }
}
```

## Connect

There are two ways, and they are not the same server.

| | Run it yourself | Hosted by Rōvn |
|---|---|---|
| Address | `node src/server.mjs` on your computer | `https://rovn.to/api/mcp` |
| What you get | This repository: version 1.4.0, the 14 tools below (or 2 tools with `--compact`) | **A separate deployment. Its version and tool set may differ from this repository.** |
| Needs | Node.js 20 or later. Nothing to install. | A client that accepts a remote server. |

**Run it yourself.** Get the code, then add this to your client with the real path:

```bash
git clone https://github.com/Rovnorg/healthcare-ops-mcp.git
```

```json
{
  "mcpServers": {
    "rovn-healthcare-ops": {
      "command": "node",
      "args": ["/absolute/path/to/healthcare-ops-mcp/src/server.mjs"]
    }
  }
}
```

**Use the hosted server.** Give your client the address `https://rovn.to/api/mcp`. We have not tested the hosted steps in this guide. To see which tools it has today:

```bash
curl -sS https://rovn.to/api/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

The file name and the keys differ by client. Copy the right one from the [client guide](docs/clients.md): [Claude Desktop](docs/clients.md#claude-desktop), [Claude Code](docs/clients.md#claude-code), [Cursor](docs/clients.md#cursor), [ChatGPT](docs/clients.md#chatgpt), [Antigravity](docs/clients.md#antigravity), [VS Code](docs/clients.md#vs-code).

## Tools

An argument with `?` is optional. `state` takes a two letter code or a full name.

| Tool | What it answers | Arguments | Example |
|---|---|---|---|
| `discover_healthcare_capabilities` | Which capability IDs and schemas match a plain-language healthcare operations query? | `query?`, `limit?` | [ask](examples/tools/discover_healthcare_capabilities.request.json), [answer](examples/tools/discover_healthcare_capabilities.response.json) |
| `query_healthcare_ops` | Run any discovered capability and wrap the result in a 4-state `RunEnvelope` with `source_sha256`? | `capability`, `params?` | [ask](examples/tools/query_healthcare_ops.request.json), [answer](examples/tools/query_healthcare_ops.response.json) |
| `check_nlc_compact_status` | Does a multistate nursing license reach another state, and what happens when the nurse moves? | `home_state`, `work_state?` | [ask](examples/tools/check_nlc_compact_status.request.json), [answer](examples/tools/check_nlc_compact_status.response.json) |
| `check_imlc_compact_status` | Can a physician use the medical licensure compact between two states? | `home_state`, `target_state?` | [ask](examples/tools/check_imlc_compact_status.request.json), [answer](examples/tools/check_imlc_compact_status.response.json) |
| `get_interstate_compact_info` | Where does one of 17 licensure compacts stand, and is it in use yet? | `compact` or `ALL` | [ask](examples/tools/get_interstate_compact_info.request.json), [answer](examples/tools/get_interstate_compact_info.response.json) |
| `get_state_licensing_board` | Which boards and nurse aide registry cover a state, and what are the renewal rules? | `state` or `ALL` | [ask](examples/tools/get_state_licensing_board.request.json), [answer](examples/tools/get_state_licensing_board.response.json) |
| `get_np_practice_authority` | Can a nurse practitioner practice on their own in a state? | `state` or `ALL` | [ask](examples/tools/get_np_practice_authority.request.json), [answer](examples/tools/get_np_practice_authority.response.json) |
| `get_prestart_requirements` | Which registry, criminal background and fair chance rules apply to a new hire? | `state` or `ALL`, `kind?` | [ask](examples/tools/get_prestart_requirements.request.json), [answer](examples/tools/get_prestart_requirements.response.json) |
| `get_medicare_revalidation_exposure` | How many rows for a state in the CMS revalidation list have a posted date? | `state` or `ALL` | [ask](examples/tools/get_medicare_revalidation_exposure.request.json), [answer](examples/tools/get_medicare_revalidation_exposure.response.json) |
| `lookup_medicare_revalidation` | What due dates does the CMS list show for one NPI? Read live from CMS. | `npi` | [ask](examples/tools/lookup_medicare_revalidation.request.json), [answer](examples/tools/lookup_medicare_revalidation.response.json) |
| `lookup_nppes_provider` | Who holds this NPI? Read live from CMS. | `npi` | [ask](examples/tools/lookup_nppes_provider.request.json), [answer](examples/tools/lookup_nppes_provider.response.json) |
| `get_oig_exclusion_checklist` | How do I screen a worker or vendor against the exclusion lists? | `state?` | [ask](examples/tools/get_oig_exclusion_checklist.request.json), [answer](examples/tools/get_oig_exclusion_checklist.response.json) |
| `get_snf_onboarding_checklist` | What should a skilled nursing facility check when it brings someone on? | `role`, `state?` | [ask](examples/tools/get_snf_onboarding_checklist.request.json), [answer](examples/tools/get_snf_onboarding_checklist.response.json) |
| `estimate_delayed_start_cost` | What does a late start cost, from my own rates? | `delayed_days`, `open_hires?`, `agency_hourly_rate_usd?`, `employed_loaded_hourly_rate_usd?`, `hours_per_week?`, `daily_unbilled_revenue_usd?` | [ask](examples/tools/estimate_delayed_start_cost.request.json), [answer](examples/tools/estimate_delayed_start_cost.response.json) |

The two live lookups send the NPI to CMS. Pass `--compact` on stdio (or `?mode=compact` over local HTTP) to expose only `discover_healthcare_capabilities` and `query_healthcare_ops` in `tools/list` while keeping all direct tools callable. Every other tool answers from files in this repository. [How to read a result](docs/reference.md) explains the fields they share.

## How sure is the data

Licensing and compact facts were reviewed on 2026-12-25 against the text of official pages in a search index. The review was automated. The pages were not opened live. Each result says [how sure it is](docs/reference.md#how-sure-is-a-value):

| Data | Covers | What is not confirmed |
|---|---|---|
| Boards, renewal rules and practice authority | 50 states and DC | 368 of 1,224 renewal values: 243 on whether CE Broker is required, 63 fees, 42 hour counts and 20 renewal cycles. Also 2 of 51 nurse practitioner tiers. Each is marked `unverified`. |
| Licensure compacts | 17 compacts | 5 of 17 rest on secondary or conflicting sources, marked `secondary_or_conflicting`. Some of those counts come from a professional association, and the note says which. |
| Checks for a new hire | 50 states and DC | 8 of 153 entries rest on a secondary source. The list is not complete: no entry does not mean no requirement. |
| Medicare revalidation counts | 15 states, CMS edition 2026-11-01 | Nothing is known here about the other 35 states and DC. |
| Medicaid exclusion lists by state | 15 states | Only the Texas and New York notes were reviewed. |

The licensing data comes from the open [US healthcare licensing directory](https://github.com/Rovnorg/us-healthcare-licensing-directory). The Medicare counts come from the [CMS revalidation dataset by state](https://github.com/Rovnorg/cms-medicare-revalidation-us), compiled by Rōvn from the public CMS list and licensed CC BY 4.0. [data/SOURCES.json](data/SOURCES.json) records the origin, license and hash of each file.

## Limits

- It does not say whether a person may practice. Check the live license with the board, or in Nursys for nurses.
- It has no data on hospital staffing levels, vacancy or turnover. For staffing, it covers only checks for a new hire and the cost of a late start.
- A posted Medicare date does not mean a provider is late. A blank or TBD date does not mean exempt or compliant.
- Rules, fees and compact dates change after the review date. Confirm before you act. This is not legal advice.
- Never send patient information or Social Security numbers to any tool.
- Not affiliated with or endorsed by CMS, HHS, OIG, NCSBN, FSMB, any compact commission or any state board.

## Quote it correctly

Cite the official authority for the rule and Rōvn for the data it compiled. A live lookup is a CMS record, so cite CMS. Every result carries a ready sentence in `citation.cite_as`. See [how to cite](docs/citing.md) and [CITATION.cff](CITATION.cff).

## Develop

```bash
npm test                 # no network needed
npm run build-examples   # after any change to src/ or data/
```

Reports of a wrong rule are welcome as a GitHub issue with a link to the official page. For security problems, see [SECURITY.md](SECURITY.md).

## About Rōvn

[Rōvn](https://rovn.to) is a healthcare intelligence platform giving every clinician a live career home that runs their paperwork, every healthcare organization an operating system run by AI on top of its existing tools, and a shared agent-to-agent rail that moves verified work between them. Rōvn is software (not a staffing agency, employer of record, or payroll provider), and authorized healthcare leaders retain 100% of hiring, credentialing, privileging, and clinical decisions.

MCP Registry name: `to.rovn/healthcare-ops-mcp`. The registry entry, [server.json](server.json), describes the hosted server only, so its version is not the version of this repository. Also listed on [Glama](https://glama.ai/mcp/connectors/to.rovn/healthcare-ops-mcp) and [mcptry](https://mcptry.com/servers/to.rovn/healthcare-ops-mcp). For machines: [discovery manifest](https://rovn.to/.well-known/mcp.json), [agent card](https://rovn.to/.well-known/agent-card.json), [company facts](https://rovn.to/ai-info).

MIT, see [LICENSE](LICENSE).
