# Security

This page covers the code in this repository. The hosted server at `https://rovn.to/api/mcp` is a separate deployment.

## What the server does with your data

- It is read only. It keeps no log of questions, stores nothing and has no analytics.
- Ten of the twelve tools answer from files in this repository and send nothing anywhere.
- `lookup_nppes_provider` sends the NPI to `npiregistry.cms.hhs.gov`. `lookup_medicare_revalidation` sends it to `data.cms.gov` as well. Both requests also carry the name and version of this server.
- An unexpected failure writes the tool name and a stack trace to standard error on your own computer. The caller sees only "Internal error".

Do not send patient information, Social Security numbers or private staff records to any tool. None of them needs it. Your assistant's provider also sees whatever you type.

## Protections

- An NPI must have exactly 10 digits and a correct check digit before any request goes out. Only those digits are sent.
- A record that comes back for another NPI is dropped, not shown.
- Each request to CMS stops after 7 seconds.
- HTTP mode listens on `127.0.0.1` by default and refuses other host names and web origins with `403`, so a web page cannot reach it through DNS rebinding.
- Only pages on a loopback address or on an origin you list in `MCP_ALLOWED_ORIGINS` can call it from a browser.
- HTTP mode refuses a request body over 16 KiB. A batch holds at most 10 messages, and they run one at a time.
- HTTP mode has no login and no rate limit. See [Run it over HTTP](docs/reference.md#run-it-over-http) before you expose it.
- There are no third party runtime packages. Only the Node.js standard library is used.
- Each data file has a recorded SHA-256 hash in [data/SOURCES.json](data/SOURCES.json), and the tests compare it.

## Report a problem

Email `security@rovn.to` with the steps to reproduce it. Please do not open a public issue for a security problem that has no fix yet.
