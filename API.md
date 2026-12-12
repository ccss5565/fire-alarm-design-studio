# API v1

Target a same-origin /api/v1/projects collection and ID-specific snapshots. A write must carry its expected revision. Return conflict on stale edits, invalid input on unknown schemas and no project contents in logs. Only the local adapter is in scope for the initial experiment. Remote service access remains disabled until identity and authorization are verified.
