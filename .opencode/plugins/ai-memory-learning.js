// Project-local OpenCode plugin: selective AI-Memory learning.
// Portable: lives in the repository, uses only Node/Bun builtins, no global config.
// Writes proposals only; never edits confirmed memory.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";

const ID = "ai-memory-learning";
const SYSTEM_FILES = ["00-System/README.md", "00-System/Memory-Rules.md", "01-Core/README.md"];

const DECISION_RE = /\b(decided|decision|we will|switch(?:ed|ing)? to|migrat(?:e|ed|ing) (?:from|to)|replace(?:d|s)?|adopt(?:ed)?|chose|chosen|from now on|must always|never again|requirement:|constraint:|architecture decision|root cause|fixed by|resolved by|solution:|workaround:)\b/i;
const DURABLE_RE = /\b(architecture|database|schema|storage|infrastructure|deploy|runtime|framework|library|dependency|api|auth|security|privacy|requirement|constraint|migration|performance|reliability|offline|rtl|localization|platform|browser|extension|service|data model|design system)\b/i;
const VERIFIED_RE = /\b(verified|confirmed|tested|measured|root cause|fixed by|resolved by|solution:|workaround:)\b/i;
const TRIVIAL_RE = /^\s*(ok|okay|thanks|thank you|yes|no|done|got it|sure|please continue)\b/i;
const DETAIL_RE = /\b(console\.log|typo|formatting|whitespace|lint|trivial|routine debugging|temporary debug|debug output|rename variable)\b/i;
const SECRET_RE = /(api[_-]?key|secret|password|passphrase|token|bearer|private key|sk-[A-Za-z0-9]{16,}|\.env\b|credential)/i;
const STOP_TOKENS = new Set(["The", "This", "That", "From", "With", "From", "API", "UI", "PWA"]);

function log(record) {
  const path = process.env.AI_MEMORY_LEARNING_LOG || "/tmp/opencode/ai-memory-learning.log";
  try {
    appendFileSync(path, `${JSON.stringify({ at: new Date().toISOString(), plugin: ID, ...record })}\n`);
  } catch {}
}

function resolveMemoryRoot() {
  const configured = process.env.AI_MEMORY_ROOT?.trim();
  if (configured) {
    return configured.startsWith("~/")
      ? join(homedir(), configured.slice(2))
      : resolve(configured);
  }
  return join(homedir(), "Documents", "AI-Memory");
}

function normalize(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9+#._-]+/g, " ").replace(/\s+/g, " ").trim();
}

function fingerprint(text) {
  return createHash("sha256").update(normalize(text)).digest("hex");
}

function readManifest(directory) {
  const path = join(directory, "AI-CONTEXT.md");
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  const id = text.match(/Stable project ID:\s*`([^`]+)`/)?.[1];
  const memory = text.match(/Document, relative to the Vault root:\s*`([^`]+)`/)?.[1];
  if (!id || !memory) return null;
  return { id, memory };
}

function collectTexts(messages) {
  const user = [];
  const assistant = [];
  for (const message of messages || []) {
    if (message?.type === "user" && typeof message.text === "string") {
      user.push(message.text);
    }
    if (message?.type === "assistant" && Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part?.type === "text" && typeof part.text === "string") {
          assistant.push(part.text);
        }
      }
    }
  }
  return { user, assistant };
}

function candidatesFrom(texts, fromUser) {
  const found = [];
  for (const text of texts) {
    for (const raw of text.split(/(?<=[.!?])\s+|\n+/)) {
      const sentence = raw.trim();
      if (sentence.length < 30 || sentence.length > 400) continue;
      if (TRIVIAL_RE.test(sentence) || DETAIL_RE.test(sentence) || SECRET_RE.test(sentence)) continue;
      if (!DECISION_RE.test(sentence)) continue;
      if (!DURABLE_RE.test(sentence)) continue;
      if (!fromUser && !VERIFIED_RE.test(sentence)) continue;
      let score = 3;
      if (fromUser) score += 1;
      if (/constraint:|requirement:/i.test(sentence)) score += 1;
      if (VERIFIED_RE.test(sentence)) score += 1;
      found.push({ text: sentence, fromUser, score, hash: fingerprint(sentence) });
    }
  }
  return found;
}

function keyTokens(sentence) {
  const caps = sentence.match(/\b[A-Z][A-Za-z0-9+#._-]{2,}\b/g) || [];
  const durable = sentence.match(DURABLE_RE) || [];
  return [...new Set([...caps.filter((t) => !STOP_TOKENS.has(t)), ...durable.map((t) => t.toLowerCase())])].slice(0, 12);
}

function findExistingProposal(proposalsDir, hash) {
  if (!existsSync(proposalsDir)) return null;
  for (const name of readdirSync(proposalsDir)) {
    if (!name.endsWith(".md")) continue;
    const text = readFileSync(join(proposalsDir, name), "utf8");
    if (text.includes(`discovery-fingerprint: ${hash}`)) return name;
  }
  return null;
}

function compareWithMemory(memoryText, sentence) {
  const body = memoryText.startsWith("---\n")
    ? memoryText.slice(memoryText.indexOf("\n---\n", 4) + 5)
    : memoryText;
  const entryID = memoryText.match(/^id:\s*(\S+)/m)?.[1] || "unknown";
  const lines = body.split("\n").filter((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith("#") && !trimmed.startsWith("<!--");
  });
  const tokens = keyTokens(sentence);
  const matched = lines.filter((line) => tokens.some((token) => normalize(line).includes(normalize(token)))).slice(0, 5);
  const duplicate = matched.some((line) => normalize(line) === normalize(sentence));
  const removing = /\b(replace|replace[ds]?|migrat\w*|remove\w*|drop\w*|no longer|stop using|switch\w* to|move away from|avoid)\b/i.test(sentence);
  const using = /\b(use[sd]?|uses|using|adopt\w*|chosen|deploy\w*|configured)\b/i;
  const conflicting = removing
    ? matched.filter((line) => using.test(line) && tokens.some((token) => normalize(line).includes(normalize(token))))
    : [];
  return { matched, duplicate, conflicting, entryID };
}

function findCrossReferences(vaultRoot, target) {
  const refs = [];
  const stack = [vaultRoot];
  while (stack.length) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.name === ".git") continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.name.endsWith(".md")) {
        try {
          if (readFileSync(path, "utf8").includes(target)) refs.push(path.slice(vaultRoot.length + 1));
        } catch {}
      }
    }
  }
  return refs.slice(0, 8);
}

function renderProposal({ id, date, project, target, sentence, fromUser, sessionID, repoDir, comparison, crossRefs, hash }) {
  const quote = comparison.matched[0]
    ? `${comparison.entryID}: ${comparison.matched[0].trim()}`
    : "nothing — this is new";
  const conflictText = comparison.conflicting.length
    ? `yes — conflicts with existing line: "${comparison.conflicting[0].trim()}"`
    : "no";
  const confidence = fromUser ? "high" : "low";
  return `---
id: ${id}
type: proposal
status: proposed
created: ${date}
updated: ${date}
source: model
confidence: ${confidence}
tags: [proposal, ${project.id}, selective-learning]
target: ${target}
---

<!-- discovery-fingerprint: ${hash} -->
<!-- generated-by: ${ID} · do not mark confirmed without user approval -->

# Proposal: ${sentence.slice(0, 120)}

**Target:** \`${target}\` · **Action:** update
**Proposed by:** ${ID} (automatic selective learning) · **Date:** ${date}
**Project:** \`${project.id}\` · **Session:** \`${sessionID}\` · **Repository:** \`${repoDir}\`

## Current state

Existing relevant line in the target memory document:

> ${quote.trim()}

## Proposed state

Append this durable-fact line to the appropriate section of \`${target}\` after approval:

\`\`\`markdown
- ${sentence} — proposed from session ${sessionID} (${date}); not confirmed until approved.
\`\`\`

## Why

This is a durable project discovery, not a routine code edit. It changes or extends context that will affect future development and is difficult to reconstruct reliably from Git history.

## Source

Verbatim ${fromUser ? "user statement" : "assistant conclusion"} captured from OpenCode session \`${sessionID}\` on ${date} in \`${repoDir}\`:

> ${sentence}

## Comparison with existing memory

| Check | Result |
| --- | --- |
| Duplicate? | ${comparison.duplicate ? "yes — already present in target document" : "no"} |
| Conflict? | ${conflictText} |
| Obsolete? | ${comparison.conflicting.length ? "possible — existing line appears superseded by this discovery" : "no"} |
| Cross-references? | ${crossRefs.length ? crossRefs.join(", ") : "none detected"} |

Relevant existing memory references: ${comparison.matched.length ? comparison.matched.map((line) => `"${line.trim()}"`).join("; ") : "none"}

## Impact

- Files created: this proposal only
- Files modified: none until approval
- Entries superseded: none
- Registers touched: none until approval

## Approval

- [ ] Approved by user — <how: message, task request, explicit "yes">
- [ ] Applied to the target file
- [ ] Logged in \`07-Audit/Change-Log.md\`
- [ ] Rejected — reason recorded in \`07-Audit/Rejected-Changes.md\`

Approval is explicit or it did not happen.

## On approval

1. Apply the **Proposed state** exactly as written; if the target changed since this proposal was written, stop and re-propose.
2. Bump \`updated\` on the target file.
3. Append a row to \`07-Audit/Change-Log.md\`.
4. Mark this proposal \`status: superseded\` with \`superseded_by\` pointing at the resulting entry.
`;
}

function processSession(ctx, sessionID, directory) {
  const root = resolveMemoryRoot();
  const manifest = readManifest(directory);
  if (!manifest || manifest.memory === "UNASSIGNED — BLOCKED") {
    log({ status: "unavailable", reason: "project manifest or memory mapping missing", sessionID, directory });
    return;
  }
  const missing = SYSTEM_FILES.filter((file) => !existsSync(join(root, file)));
  const memoryPath = join(root, manifest.memory);
  if (!existsSync(root) || missing.length || !existsSync(memoryPath)) {
    log({
      status: "unavailable",
      reason: "central AI-Memory missing or incomplete",
      root,
      missing,
      projectDocument: manifest.memory,
      sessionID,
      message: "Ask the user to specify or confirm the central AI-Memory location; no proposal was written.",
    });
    return;
  }

  const messages = ctx.session.context({ sessionID });
  return Promise.resolve(messages).then((context) => {
    const texts = collectTexts(context);
    const candidates = [...candidatesFrom(texts.user, true), ...candidatesFrom(texts.assistant, false)];
    if (!candidates.length) {
      log({ status: "no-discovery", sessionID, project: manifest.id, messages: context.length });
      return;
    }
    const memoryText = readFileSync(memoryPath, "utf8");
    const proposalsDir = join(root, "05-Inbox/Proposed-Changes");
    const date = new Date().toISOString().slice(0, 10);
    const crossRefs = findCrossReferences(root, manifest.memory);
    let created = 0;
    for (const candidate of candidates.sort((a, b) => b.score - a.score).slice(0, 1)) {
      const existing = findExistingProposal(proposalsDir, candidate.hash);
      if (existing) {
        log({ status: "duplicate-skipped", sessionID, project: manifest.id, proposal: existing });
        continue;
      }
      const comparison = compareWithMemory(memoryText, candidate.text);
      if (comparison.duplicate) {
        log({ status: "duplicate-in-memory-skipped", sessionID, project: manifest.id });
        continue;
      }
      const id = `chg-${date.replaceAll("-", "")}-${manifest.id}-${candidate.hash.slice(0, 8)}`;
      const body = renderProposal({
        id,
        date,
        project: manifest,
        target: manifest.memory,
        sentence: candidate.text,
        fromUser: candidate.fromUser,
        sessionID,
        repoDir: directory,
        comparison,
        crossRefs,
        hash: candidate.hash,
      });
      mkdirSync(proposalsDir, { recursive: true });
      writeFileSync(join(proposalsDir, `${id}.md`), body, { flag: "wx" });
      created += 1;
      log({
        status: "proposal-created",
        sessionID,
        project: manifest.id,
        proposal: `${id}.md`,
        target: manifest.memory,
        conflict: comparison.conflicting.length > 0,
      });
    }
    if (!created) log({ status: "no-proposal", sessionID, project: manifest.id });
  }).catch((error) => {
    log({ status: "error", sessionID, error: String(error), message: "Learning failed; development session continues." });
  });
}

export default {
  id: ID,
  async setup(ctx) {
    const directory = ctx.location?.directory;
    const sessions = new Map();

    await ctx.session.hook("prompt", (event) => {
      if (event.sessionID && directory) sessions.set(event.sessionID, directory);
    }).catch((error) => log({ status: "hook-error", hook: "prompt", error: String(error) }));

    const controller = new AbortController();
    void (async () => {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
        if (!["session.execution.succeeded"].includes(event.type)) continue;
        const sessionID = event.data?.sessionID ?? event.sessionID;
        const eventDir = event.location?.directory;
        if (!sessionID || !sessions.has(sessionID)) continue;
        if (eventDir && eventDir !== directory) continue;
        sessions.delete(sessionID);
        log({ status: "triggered", event: event.type, sessionID, directory });
        await processSession(ctx, sessionID, directory);
      }
    })().catch((error) => log({ status: "stream-error", error: String(error) }));

    return () => controller.abort();
  },
  async server() {
    // V1 fallback only: OpenCode 2.x does not call this. Kept for older versions.
    return {
      event: async ({ event }) => {
        if (event?.type !== "session.idle") return;
        const sessionID = event?.properties?.sessionID;
        if (sessionID) log({ status: "v1-event", sessionID });
      },
    };
  },
};
