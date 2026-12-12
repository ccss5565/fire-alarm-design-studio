# Data contract and migrations

Start at schema 1 independently of application 0.1.0. Store immutable snapshots by project and increasing revision, with timestamps. Preserve source files. Reject unknown versions. Before introducing schema 2, prove a full backup, upgrade a populated copy transactionally, restore the original and compare revisions. No migration or downgrade has been authorized.

Local storage lives in .data/studio.sqlite by default or STUDIO_DATA. WAL with synchronous FULL. projects holds JSON without file bytes. originals preserves one base64 payload per project and source UUID. Saves compare the revision in a write transaction. Source reuse with changed bytes is rejected. First open creates v1. Stop the process and preserve the entire storage directory together before experiments. No at-rest encryption, automatic retention or backup scheduling yet.
