# Data contract and migrations

Start at schema 1 independently of application 0.1.0. Store immutable snapshots by project and increasing revision, with timestamps. Preserve source files. Reject unknown versions. Before introducing schema 2, prove a full backup, upgrade a populated copy transactionally, restore the original and compare revisions. The SQLite schema stays at 1. No downgrade support.

Local storage lives in .data/studio.sqlite by default or STUDIO_DATA. WAL with synchronous FULL. projects holds JSON without file bytes. originals preserves one base64 payload per project and source UUID. Saves compare the revision in a write transaction. Source reuse with changed bytes is rejected. First open creates v1. Stop the process and preserve the entire storage directory together before experiments. No at-rest encryption, automatic retention or backup scheduling yet.

0.1.1 keeps optional scale evidence and detail rectangles on floors, a project worksheet, device loads and route circuit inputs. Results are recalculated on demand. Older drafts retain their physical measurements. Reconfirm older scales before using electrical length estimates. The 0.1.0 reader rejects new fields. Keep the original database and pre-upgrade backups for that version.

The installed launcher uses %LOCALAPPDATA%\Fire Alarm Design Studio\Data and stores preferences separately from studio.sqlite. On first start without a current store, it checks the original Dev profile, backs up SQLite, checks a restored copy and retains the original. Existing stores take precedence and are never merged.
