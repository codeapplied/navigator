---
paths:
  - "scripts/portfolio/**"
  - "resume/verify.ts"
---

# File hashes

Recording a file hash that line endings can't change.

**Line endings change file hashes**: a file that passed through the Windows laptop (`core.autocrlf=true` there) can come back CRLF, with new bytes. Record every file hash (`artifact.sha256`, a provenance `txt_hash`) with `sha256File` from `scripts/portfolio/inbox-status.ts`, which reads CRLF as LF.
