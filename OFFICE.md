# Private office development deployment

Use an isolated synthetic workspace. This is a test deployment for a single organization, with one service process and one local SQLite store per host. Do not open public ports, forward requests, disable certificate checks or serve customer data. An administrator must arrange a private address, a trusted TLS certificate for that exact IP address, and a restricted service identity. This program does not configure the network.

## Prepare

1. Install Node 24.19.0 and PowerShell 7 on the development host. In a fresh checkout run npm ci --ignore-scripts and npm run verify. Keep the dist directory with the checkout.
2. Give only the service identity access to a new data folder on an encrypted local volume and read access to the TLS chain and matching PEM key outside the checkout. Restrict client access to the authorized private network using your organization's controls. Do not use a shared drive for live data.
3. Set environment variables in the service environment. STUDIO_DATA is required. STUDIO_BIND defaults to 127.0.0.1 and accepts one private IPv4 address. STUDIO_CERT and STUDIO_KEY are paths, never key contents. PORT defaults to 8443. STUDIO_BACKUP_DIR is optional. Keep backups separate from the keys. The client must already trust the issuing authority.

Example for a disposable private test host with an assigned address and matching certificate

~~~powershell
$env:STUDIO_DATA = 'D:\StudioTest\Data'
$env:STUDIO_BIND = '192.168.50.10'
$env:STUDIO_CERT = 'D:\StudioTest\TLS\chain.pem'
$env:STUDIO_KEY = 'D:\StudioTest\TLS\host.key'
npm.cmd run office
~~~

## Enroll and test

Start interactively for first enrollment. Use the setup code shown only in the terminal and open the printed HTTPS address from a trusted browser. Stop if you see a certificate warning. Create the first administrator, enroll a time-based authenticator and save the recovery kit offline. Add another account, share one synthetic project and confirm it cannot view an unshared project. Open a shared project in two windows to verify one editor. Check Security activity and make a verified backup. Use the separate-directory recovery procedure in DATABASE.md.

For routine use start the same command with the same working directory under the restricted identity. Stop gracefully with Ctrl+C. After restart sign in again. If a client disconnects, reconnect before editing. Unacknowledged changes may need a .fads export. A cached shell cannot edit server projects offline. Transfer projects with Open backup and an explicit .fads export. No background synchronization runs.

## Evidence and limits

The automated office test creates a short-lived certificate for loopback, trusts only that fixture in its test client, and checks enrollment, conflict handling and project parity. No live LAN or public deployment has been performed. Validate a separate private workstation, real certificate lifecycle and service supervision on the intended network before broader testing. No production or field approval. A shared manufacturer catalog and managed server operations remain subject to the later catalog and administration milestones.