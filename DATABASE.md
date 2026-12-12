# Data contract and migrations

Start at schema 1 independently of application 0.1.0. Store immutable snapshots by project and increasing revision, with timestamps. Preserve source files. Reject unknown versions. Before introducing schema 2, prove a full backup, upgrade a populated copy transactionally, restore the original and compare revisions. No migration or downgrade has been authorized.
