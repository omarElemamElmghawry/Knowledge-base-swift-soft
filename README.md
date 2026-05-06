# Knowledge Base Web Resource

Static web resource (HTML/CSS/JS/JSON) that displays files from OneDrive sharing links.

## How to use

1. Open `manifest.json`.
2. Add folders under `folders`.
3. Add files under `files`.
4. For each file, set:
   - `name`
   - `folder`
   - `category`: `image`, `video`, `pdf`, `office`, or `other`
   - `downloadUrl`
   - `embedUrl` (optional, mainly for office files)
5. Upload the full project as your web resource package.

## OneDrive setup (no login flow)

1. Open your source folder in OneDrive or SharePoint.
2. Share files/folders as **Anyone with the link** and **View only**.
3. Copy each file download link and place it in `downloadUrl`.
4. For Word/Excel/PowerPoint files, either:
   - set `embedUrl` directly from OneDrive embed URL, or
   - omit `embedUrl` and the app will build Office embed URL from `downloadUrl`.

## Notes

- Without backend/auth, any shared file URL in the manifest can be opened by anyone with access to the web resource.
- Prefer short-lived/rotated links if your governance policy requires tighter control.
- If files are renamed/moved in OneDrive, update `manifest.json`.
