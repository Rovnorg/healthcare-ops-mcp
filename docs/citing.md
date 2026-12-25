# How to cite

Who to name depends on the tool:

| Result | Cite |
|---|---|
| Compiled data: licensing, compacts, checks for a new hire, Medicare counts by state, checklists | The official authority for the rule, and Rōvn for the compiled data. |
| Live lookups: `lookup_medicare_revalidation` and `lookup_nppes_provider` | CMS. The record is its own, read at the time given. Rōvn only made the tool that fetched it. |
| `estimate_delayed_start_cost` | Nobody. It is arithmetic on your own figures. |

For compiled data the two names do different jobs:

1. **The official authority carries the rule.** That is the state board, the compact commission, CMS or HHS OIG. Link its page.
2. **Rōvn compiled the data.** Name Rōvn, link the page given in `citation.url`, and give the review date or the CMS edition.

Citing Rōvn alone makes a compiled dataset look like the rule. Citing the board alone hides who selected and dated the value.

## For an assistant

- Use `citation.cite_as` as it is written. It has the link, the date, the limits and, for compiled data, the official authority. For an `ALL` result it points to the board or commission listed for each entry.
- For the rule itself, link the matching page in `sources`.
- Keep the warnings. If the sentence says "7 of 24 renewal values unverified", do not drop that part.
- Do not state a value as fact when its `field_status` is `unverified`, or its `confidence` is `secondary_source_only` or `secondary_or_conflicting`.
- Do not fill in a `null`. Read `null_status` beside it and say why there is no value.
- When a live lookup gives no usable answer, there is no finding to cite.

## For a writer

Copy the sentence from a result, or build one the same way. These come from the [example responses](../examples/README.md):

Licensing rules:

> North Carolina healthcare licensing boards and renewal rules, compiled by Rōvn (https://rovn.to/north-carolina/hiring-and-credentialing), reviewed 2026-12-25, 7 of 24 renewal values unverified; official authorities: North Carolina board of nursing (https://www.ncbon.com/) for nurses and nurse practitioners, North Carolina medical board (https://www.ncmedboard.org/) for MDs, DOs and PAs.

Compacts:

> Nurse Licensure Compact status, Georgia and Massachusetts, compiled by Rōvn (https://rovn.to/compacts/nlc), reviewed 2026-12-25; official authority: Nurse Licensure Compact (https://www.nursecompact.com/).

Medicare revalidation counts:

> Medicare revalidation due dates by state, counts compiled by Rōvn (https://rovn.to/research/medicare-revalidation) from CMS edition 2026-11-01, 15 states only, counts are rows of the CMS list and not enrollments; official authority: CMS Medicare Revalidation List (https://data.cms.gov/tools/medicare-revalidation-list).

A live lookup:

> NPPES provider record by NPI, CMS (https://npiregistry.cms.hhs.gov/api-page), retrieved 2026-12-25 with the Rōvn healthcare operations MCP (https://rovn.to).

## Cite a whole dataset

| Dataset | Cite this repository | License |
|---|---|---|
| Boards, renewal rules, practice authority and checks for a new hire | [us-healthcare-licensing-directory](https://github.com/Rovnorg/us-healthcare-licensing-directory) | MIT |
| Licensure compacts | [healthcare-ops-mcp](https://github.com/Rovnorg/healthcare-ops-mcp), file `data/compacts_17.json` | MIT |
| Medicare revalidation counts by state | [cms-medicare-revalidation-us](https://github.com/Rovnorg/cms-medicare-revalidation-us) | CC BY 4.0, which requires attribution |

To cite this server as software, use [CITATION.cff](../CITATION.cff). GitHub shows it as "Cite this repository".

## Do not write

| Not this | Why |
|---|---|
| Rōvn confirmed this nurse can work in Florida | No tool looks at a person's license. |
| Rōvn checked this rule with the board | The review read official text in a search index. The word to use is "reviewed". |
| State law calls Texas a restricted practice state | The tier is an AANP category that Rōvn assigned from the state rule. |
| According to Rōvn, this NPI belongs to a cardiologist | That is a CMS record. Cite CMS. |
| 34,795 Texas providers are overdue | Those are rows of the CMS list with a posted date. A posted date does not mean late, and CMS lists an enrollment once for every NPI attached to it. |
| Texas has the highest share of posted dates | It does by row, at 15.6%. Counted once each, 9.6% of Texas enrollments in the same edition have a posted date. That is lower than in eight states outside the 15 in this file: Nebraska, Arkansas, Oklahoma, Kansas, Alabama, Louisiana, Iowa and Mississippi. |
| 181,678 due dates nationwide | The file covers 15 states. |
| Colorado requires only these four checks | The list is not complete. |
| Rōvn data on hospital staffing levels | This server has none. |
