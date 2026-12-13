# Data contract and migrations

Start at schema 1 independently of application 0.1.0. Store immutable snapshots by project and increasing revision, with timestamps. Preserve source files. Reject unknown versions. Before introducing schema 2, prove a full backup, upgrade a populated copy transactionally, restore the original and compare revisions. The SQLite schema stays at 1. No downgrade support.

Local storage lives in .data/studio.sqlite by default or STUDIO_DATA. WAL with synchronous FULL. projects holds JSON without file bytes. originals preserves one base64 payload per project and source UUID. Saves compare the revision in a write transaction. Source reuse with changed bytes is rejected. First open creates v1. Stop the process and preserve the entire storage directory together before experiments. No at-rest encryption, automatic retention or backup scheduling yet.

0.1.1 keeps optional scale evidence and detail rectangles on floors, a project worksheet, device loads and route circuit inputs. Results are recalculated on demand. Older drafts retain their physical measurements. Reconfirm older scales before using electrical length estimates. The 0.1.0 reader rejects new fields. Keep the original database and pre-upgrade backups for that version.

The installed launcher uses %LOCALAPPDATA%\Fire Alarm Design Studio\Data and stores preferences separately from studio.sqlite. On first start without a current store, it checks the original Dev profile, backs up SQLite, checks a restored copy and retains the original. Existing stores take precedence and are never merged.

The local service attaches studio.sqlite.leases.sqlite for transient editor coordination across processes using the same database path. A project ID, hashed per-window UUID, acquisition and expiry times are separate from project schema 1. Claims are conditional on the current revision. Existing-project writes check ownership and revision inside BEGIN IMMEDIATE. Release removes the matching row. After a crash an expired row is replaceable after 90 seconds without restoring or migrating the project database. Never use the coordination file as a project backup or audit log. Selective project removal includes its journal files.

Local accounts are kept in an attached studio.sqlite.accounts.sqlite database. Back up the entire profile while stopped. Do not transfer this file via project exports. The first administrator keeps the original preferences file. Other preferences are stored with accounts. The Windows project retention category covers accounts and their journals. The project schema remains 1. An older application cannot enforce these account controls.

0.2.0 adds factors, spares, controls, activity, sharing and online tables to the separate identity store. An existing populated account store without factors triggers integrity-checked copies of both databases in UpgradeCopies before additions. Keep the service stopped for upgrades. Restore the matched pair in a separate profile. Original project schema 1 remains unchanged. Existing projects are admin-only until shared.

## 0.2.0 project archives

For a single project, open a .fads copy or use Revision history. For the whole project database, an administrator can set STUDIO_BACKUP_DIR before service startup to a private writable folder, including an authorized network or synchronized folder. The default is ProjectBackups beside studio.sqlite. The separate studio.sqlite.recovery-key stays on the host. Never sync the live SQLite store. Back up the key separately after the first run. Encrypted archives include all project revisions and original data, excluding accounts, audit history, preferences, and sharing permissions. Preserve the entire stopped profile separately for those records. Do not place real drawings in this development build.

Use Node 24 from the source checkout and run `node scripts/restore.mjs "archive.fadsenc" "studio.sqlite.recovery-key" "new-directory"` with actual paths. The destination must not exist. The restore checks authentication, SQLite integrity and schema before publishing a new file. Set STUDIO_DATA to that fresh folder and use a separate loopback port to inspect it. Create a new administrator and check project counts, revisions and source drawings before considering any switch. Keep the original directory and prior application. Roll back by stopping the isolated instance and reopening the unchanged original profile with its matching build. Do not use older executables on upgraded profiles.

The scheduler checks once per minute while running. After a failure it waits five minutes. Retention prunes only matching archive names for the same key following a verified save. Temporary SQLite snapshots require local space. The live database, temporary files and key rely on operating-system protection. Archive and key folders are deliberately preserved during uninstall. Clean up separately after verifying an independent restore.

Private interrupted edits use identity.drafts. A newer successful save clears the writer draft. Startup removes entries older than seven days. No browser storage of plans or sign-in factors. coordination.sessions associates leases with live session identifiers. Like leases these are transient.

## M2 drawing records

0.3.0 reads existing schema 1 projects. Floor routes retain point arrays in the drawing coordinate system. The kind distinguishes SLC and NAC from non-electrical geometry. Optional ceilingFt is a positive user entry in feet and note stores the manual basis. Omission means unknown. Older clients may reject the added fields or kinds. Preserve originals and use a separate pre-upgrade backup for rollback. No SQLite change.
