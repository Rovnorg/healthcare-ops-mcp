# Security Policy

## Scope and Privacy Boundary

`Rovnorg/healthcare-ops-mcp` operates strictly on **public federal datasets** (CMS NPPES v2.1, CMS Medicare Revalidation List), **public statutory licensing directories** (50 US states + DC), and **caller-supplied operational counts**.

- **Zero PHI / PII:** Do not send patient health information (PHI), patient identifiers, or private clinician records to any tool in this server.
- **Read-only:** Every tool carries `readOnlyHint: true` and `idempotentHint: true`. No tool writes to external systems, modifies state, or stores caller lookups.
- **Input and transport hardening:**
  - NPI lookups validate a strict 10-digit regex (`/^\d{10}$/`) before issuing outbound HTTPS requests to `data.cms.gov` or `npiregistry.cms.hhs.gov`.
  - Outbound HTTP requests enforce a 7-second `AbortController` timeout.
  - Optional `--http` mode binds to `127.0.0.1` by default and caps request bodies at 16 KiB (`16,384` bytes).
  - Zero third-party npm runtime dependencies (Node.js standard library only).

## Reporting a Vulnerability

Please report suspected security issues privately by email to `security@rovn.to` with reproduction steps. Do not open public GitHub issues for unpatched vulnerabilities.
