# Knowledge Base Web Resource

Live OneDrive integration using `MSAL.js` + `Microsoft Graph` from a static frontend.

## How it works

1. User opens the web resource.
2. User clicks **Connect to OneDrive** (first visit only).
3. App acquires delegated Graph token via browser redirect flow.
4. App loads all folders/files from Graph based on configured root folder.
5. App polls Graph delta endpoint to keep UI in sync with OneDrive changes.

## One-time Microsoft Entra setup

1. Open **Azure Portal > Microsoft Entra ID > App registrations > New registration**.
2. Name it: `Knowledge Base Web Resource`.
3. Supported account type: **Single tenant**.
4. Add **Redirect URI**:
   - Platform: **Single-page application (SPA)**
   - URI: your final hosted web resource URL
5. Under **API permissions** add delegated permissions:
   - `User.Read`
   - `Files.Read`
   - Add `Sites.Read.All` only if your tenant policy or target path requires it
6. No client secret is needed for SPA.
7. Copy:
   - Application (client) ID
   - Directory (tenant) ID

## Configure app settings

Edit `config.json`:

- `auth.clientId`: your app registration client ID
- `auth.authority`: `https://login.microsoftonline.com/<tenant-id>`
- `auth.redirectUri`: hosted app URL
- `graphScopes`: Graph delegated scopes to request
- `drive.driveId`: target OneDrive/SharePoint drive ID
- `drive.rootFolderPath`: folder path to mirror
- `pollIntervalMs`: delta polling interval (default `30000`)

## Getting the drive ID

After sign-in, use Graph Explorer and run one of:

- `GET /me/drive` (if signed-in user owns the target folder)
- `GET /users/{user-id}/drive` (if browsing another user's drive)

Use the returned `id` as `drive.driveId`.
