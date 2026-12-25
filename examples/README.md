# Examples

- `clients/`: settings to copy into each client. The [client guide](../docs/clients.md) says where each one goes.
- `tools/`: one request and one response for each tool, as JSON-RPC messages.

Each response is what this repository's server returns for the request beside it. `npm run build-examples` writes them, and `npm test` fails if one is out of date.

**The two live lookups use made up data.** `lookup_medicare_revalidation` and `lookup_nppes_provider` show a person named SYNTHETIC PERSON with the NPI `0000000006`. No real NPI starts with 0. No CMS service was called.

The time in every example is fixed at 2026-12-25 12:00 UTC.
