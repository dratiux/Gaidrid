# AGENTS.md

## AI context

Before substantial changes, read [AI-CONTEXT.md](AI-CONTEXT.md). It declares this repository's stable project ID, the central AI-Memory location, the selective loading order, and the required behavior when memory is unavailable. Load central AI-Memory only through that procedure; never duplicate the Vault into this repository.

## Project rules

- Treat this repository — README, manifests, source, and Git state — as authoritative for current implementation details, dependencies, and commands.
- Verify commands from the repository's own configuration before running them; do not assume commands from another project.
- Keep changes consistent with existing conventions. Stop and ask when a product, security, or memory-mapping decision is needed.
