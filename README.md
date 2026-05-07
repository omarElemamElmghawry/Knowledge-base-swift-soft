# Knowledge Base Web Resource

Live OneDrive integration using a **backend Graph proxy** (no user login in the browser).

## How it works

1. User opens the web resource.
2. Frontend calls backend APIs under `/api/OneDrive/*`.
3. Backend gets an **app-only Graph token** (client credentials).
4. Backend reads OneDrive content using `Sites.Selected` permission.
5. Frontend renders folders/files and polls delta sync through backend.

## Backend and Entra setup (required)

### 1) Entra app registration

1. Open **Microsoft Entra admin center > App registrations**.
2. Use existing app or create one for this integration.
3. Add Microsoft Graph **Application** permission:
   - `Sites.Selected`
4. Click **Grant admin consent**.
5. Create a secret in **Certificates & secrets** and copy its **Value**.

### 2) Per-site grant (critical for Sites.Selected)

`Sites.Selected` gives zero access until the app is granted to a specific site.

Admin must grant read permission to:
`https://excprotection-my.sharepoint.com/personal/mohanad_salah_excp_sa`

Example (PowerShell with `PnP.PowerShell`):

```powershell
Grant-PnPAzureADAppSitePermission -AppId "<clientId>" -DisplayName "Knowledge Base" -Site "https://excprotection-my.sharepoint.com/personal/mohanad_salah_excp_sa" -Permissions Read
```

### 3) Backend config

Set these values in `src/FormBuilder/appsettings.json` under `OneDrive`:

- `TenantId`
- `ClientId`
- `ClientSecret`
- `ShareUrl`

## Frontend config

Edit `config.json`:

- `backendUrl`: FormBuilder backend base URL including language segment used by module routes (example: `https://swiftsoft.excp.sa:8000/en`)
- `drive.shareUrl`: shared folder URL (kept for documentation/reference)
- `pollIntervalMs`: delta polling interval in milliseconds

No `auth` or `graphScopes` are needed in frontend anymore.
