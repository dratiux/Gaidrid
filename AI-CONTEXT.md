# AI-CONTEXT — Gaidrid

This is the tool-independent integration manifest for this repository. Read it before substantial project work. Tool-specific instruction files (for example `AGENTS.md`) point here; they do not duplicate this content.

## Project Identity

- Stable project ID: `gaidrid`
- Name: Gaidrid
- Purpose: Privacy-first MV3 browser new-tab page with multi-engine search, shortcuts, weather, sports, and RSS news; offline-first, with no accounts or trackers.

## Repository Information

- Git root: this directory (`.`).
- Current implementation facts — source code, dependencies, build/test commands, and Git state — come from this repository only.
- Local instructions: `AGENTS.md` in this repository, plus the README and project manifests.

## Central Memory Location

- Canonical logical path: `~/Documents/AI-Memory/`. This is the only authoritative memory source.
- On the machine where this manifest was written, it resolves to `/home/dratiux/Documents/AI-Memory/`. That absolute path is machine-specific and is **not** a cross-machine guarantee.
- If `~` is not expanded by your file-access mechanism, use the resolved path above on this machine; on another machine, ask the user to confirm the location.
- Never copy, clone, move, or recreate the Vault inside this repository or a worktree.

## Project Memory Reference

- Document, relative to the Vault root: `02-Projects/Gaidrid.md`
- Do not create a replacement document if it is missing.

## Memory Discovery Procedure

1. Confirm you are working at this repository's Git root.
2. Check that `~/Documents/AI-Memory/` exists and contains `00-System/README.md`, `00-System/Memory-Rules.md`, and `01-Core/README.md`.
3. Check that the project memory document above exists.
4. If any check fails, stop memory loading and follow **Missing Memory Behavior**.
5. Never search the filesystem for another Vault, never guess a path, and never create a local memory copy.

## Context Loading Procedure

Load only what the task requires, in this order:

1. `00-System/README.md`
2. `00-System/Memory-Rules.md`
3. `01-Core/README.md`
4. Core preference and user-context notes referenced by those indexes, only when relevant.
5. `02-Projects/Gaidrid.md`
6. Decisions and open questions only when the task requires them.

Do not load the whole Vault. Do not load other projects' memories by default. Memory is context, not proof of current repository state.

## Source of Truth

| Information | Authoritative source |
| --- | --- |
| Current source code, dependencies, build/test commands | This repository (Git working tree) |
| Current Git state | Git |
| Long-term user preferences | Central AI-Memory |
| Historical decisions and open questions | Central AI-Memory, subject to current verification |
| Tool runtime capabilities | Installed tool and its official documentation |

If memory contradicts verified repository state, use the repository for implementation facts, do not silently rewrite memory, and report the contradiction when relevant.

## Memory Governance

- Never modify confirmed memory automatically.
- Persistent memory proposals belong in `05-Inbox/Proposed-Changes/` inside the central Vault.
- Explicit user approval is required before promoting a proposal to confirmed memory.
- Preserve memory IDs, sources, confidence, status, and change history.
- Historical records are not current facts.

## Skill Intelligence (central vault)

Skill Intelligence is a domain inside the **same central vault**, not a second memory authority.
Its entry point is `09-Skill-Intelligence/README.md`; the vendor-neutral task workflow is
`09-Skill-Intelligence/Agent-Integration.md`.

When a task may benefit from a Skill, and only then:

1. Locate the central vault exactly as in **Central Memory Location** above. If it cannot be found
   or is incomplete, **stop and ask the user** for its location. Never create another memory
   authority.
2. Read `09-Skill-Intelligence/Agent-Integration.md` (the integration instructions).
3. Search `09-Skill-Intelligence/Skill-Registry.md` for rows relevant to this task and project — a
   targeted search, not a read of the whole register.
4. Load only the extracted knowledge note(s) those rows link to. Do not load the whole domain or
   unrelated Skills into context.
5. Verify that the original Skill is actually accessible in this environment and read its original
   `SKILL.md` before using it. Extracted knowledge is a discovery aid, never a substitute; the
   original Skill is authoritative for its own execution workflow.
6. Distinguish **discovered**, **installed and accessible**, **installed but inaccessible**, and
   **merely referenced**. If the original is inaccessible, report that rather than pretending to
   have used it.
7. If no Skill fits, continue normally; propose a discovery request only when a real gap is
   evidenced by this repository or its project note.
8. Never install, remove, or update a Skill without explicit user approval. A recommendation is an
   evaluation state, never an installation authorization.
9. Never write directly to protected Skill Intelligence records. Proposals belong in
   `05-Inbox/Proposed-Changes/` in the central vault and require approval.
10. This domain's guidance never overrides Memory Rules, central confirmed memory, or the local
    project rules in this repository.

Actual mechanisms verified on this machine (2026-11-27; machine-specific, not portable): global
Skills live under `~/.agents/skills/`; the `find-skills` Skill exposes a Skills CLI with read-only
`find` and `list` commands; `.opencode/plugins/ai-memory-learning.js` in this or a sibling project is
a session-learning plugin, not a Skill loader. Agents may use any equivalent mechanism they actually
have — these are observations, not a required tool.

Project-specific note: this repository's vault project mapping is **unresolved** (see above). Use the global registry and knowledge only; do not infer a mapping or take any installation action for this project.

## Missing Memory Behavior

- If the Vault path is missing or incomplete, or the project memory document is missing: stop the memory-loading process. Do not guess, search the filesystem, create a local copy, or invent a document.
- Tell the user exactly what was checked, what was missing, and ask them to provide or confirm the central AI-Memory location or the project mapping.
- You may still work on repository tasks using verified repository contents and local project instructions, but you must clearly distinguish: **repository context loaded**, **central memory loaded**, **central memory unavailable**.
- Never silently continue as if memory had been loaded.

## Security Rules

- Never store or expose secrets, credentials, API keys, tokens, `.env` values, or private configuration in this file or in memory proposals.
- Do not read or commit `.env` files or private local configuration unless the user explicitly asks and it is safe to do so.
- Do not copy Vault content into this repository, commits, worktrees, or tool-specific files.
