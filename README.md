# SPSE Shell

An SPFx application customizer for SharePoint Server Subscription Edition. It hides the default header, footer, left navigation or any other part of a modern page, and shows your own HTML or React 19 components there. You control it with a JSON file, so most changes need no rebuild.

Everything needed to build and deploy is in this folder. Nothing is downloaded, during the build or in the browser.

## How it fits together

Subscription Edition supports SPFx up to 1.5, which needs Node 8 and React 15. React 19 cannot be built with that toolchain, so there are two projects:

| Folder | Built with | Purpose |
| --- | --- | --- |
| `react-app` | Node 26 (`runtime\node26`) | All features and UI, in React 19.3.1 |
| `spfx` | Node 8 (`runtime\node8`) | A small SPFx 1.5.1 extension that loads the React app |

The React 19 app becomes one JavaScript file inside the `.sppkg`. SharePoint serves it from its own app catalog. It does not affect the older React that SharePoint uses.

## 1. Unpack

You need 64-bit Windows 10, Windows Server 2016 or later. You do not need admin rights or an installed Node.

SPFx has very long file paths, so unpack to a short folder, and use `tar` because Explorer can fail on them:

```bat
cd /d C:\
tar -xf <path>\spse-shell-offline-win-x64.zip
cd C:\spse-shell
```

## 2. Deploy

A ready-built package is in `release\spse-shell.sppkg`. The farm needs an app catalog, which in turn needs the App Management service.

1. Upload `release\spse-shell.sppkg` to the **Apps for SharePoint** library in the app catalog.
2. Upload `samples\shell-config.json` and `samples\header.html` to the **Site Assets** library of a test site. Edit the links to suit. If the farm blocks `.json` files, name it `shell-config.txt` and use that name as the config URL below.
3. Switch it on in one of two ways:

**With PowerShell (recommended).** In the trust dialog in step 1, tick **Make this solution available to all sites in the organization**. This alone changes nothing on any site. Then, in the SharePoint Management Shell on a SharePoint server:

```powershell
cd C:\spse-shell
.\scripts\Register-Shell.ps1 -Url https://intranet/sites/test
```

**Per site, without PowerShell.** Leave that box unticked. On the test site choose **Add an app** and add **SPSE Shell**. It reads `SiteAssets/shell-config.json` from that site collection.

4. Open a modern page on the site, then check the selectors as described in section 4.

More uses of the script:

```powershell
# Use another config file
.\scripts\Register-Shell.ps1 -Url https://intranet/sites/hr -ConfigUrl "~sitecollection/SiteAssets/shell-config.txt"

# One shared config for every site collection (all users need read access to the file)
Get-SPSite -WebApplication https://intranet -Limit All | ForEach-Object {
  .\scripts\Register-Shell.ps1 -Url $_.Url -ConfigUrl "/sites/hub/SiteAssets/shell-config.json"
}

# Switch it off
.\scripts\Register-Shell.ps1 -Url https://intranet/sites/hr -Remove
```

If Windows blocks the script, run `Unblock-File .\scripts\Register-Shell.ps1` first.

## 3. Configure

```json
{
  "hide": ["header", "footer", "leftNav"],
  "selectors": {},
  "content": {
    "header":  [ { "type": "htmlFile", "url": "~sitecollection/SiteAssets/header.html" } ],
    "leftNav": [ { "type": "component", "name": "SideMenu", "props": { "title": "Menu", "items": [] } } ],
    "footer":  [ { "type": "html", "html": "<p>Internal use only</p>" } ]
  }
}
```

**`hide`** lists the regions to hide: `suiteBar`, `header`, `footer`, `leftNav`, or a name you define in `selectors`.

**`content`** says what to show in each region. Hiding and showing are independent, so you can do either or both. Each region takes a list, shown in order:

| `type` | Settings | Use it for |
| --- | --- | --- |
| `html` | `html` | Short HTML inside the config |
| `htmlFile` | `url` | HTML kept in its own file |
| `component` | `name`, `props` | React 19 components: `Announcement`, `FooterLinks`, `SideMenu`, or your own |

**`selectors`** says which page element each region is. Add an entry to correct a default or to create a region:

```json
{
  "hide": ["leftNav", "commandBar"],
  "selectors": {
    "leftNav": "#myRealLeftNavId",
    "commandBar": "[data-automationid='pageCommandBar']"
  }
}
```

In URLs, `~site` and `~sitecollection` stand for the current site and site collection. Use the normal address of a file in a library; the extension reads it through the SharePoint REST API. In HTML you can use `{webTitle}`, `{webUrl}`, `{siteUrl}` and `{userName}`.

Scripts and event handlers are removed from HTML, because people who can edit Site Assets could otherwise run code as other users. Use a React component for anything interactive.

`header` and `footer` content goes into SharePoint's supported Top and Bottom placeholders. SPFx has no left navigation placeholder, so `leftNav` content is inserted into the navigation element itself.

## 4. Check the selectors on your farm

**Do this once before rollout, and again after each SharePoint update.** Microsoft does not document this markup. The default `header` and `leftNav` selectors were checked on a team site home page on build 16.0.20326.20440 (December 2026 update). The `footer` selector is a best guess, because that page has no default footer.

1. Add `?shell=debug` to a page address and open the browser console (F12). Wait 3 seconds.
2. The first table shows how many elements each region matches. `0` means the selector does not fit.
3. The second table lists the large elements on the page. Pick the right one and add it to `selectors`, for example `#itsId` or `[data-automationid='itsValue']`.
4. Save the config and reload.

To get the original page back at any time, add `?shell=off` to the address.

## 5. Change the code

**Preview without SharePoint.** Run `preview.cmd` and open http://localhost:4400. It uses the files in `samples`. Reload after each change.

**Add a component.** Create `react-app\src\components\Clock.tsx`:

```tsx
import { useSite } from '../site.ts';

export function Clock({ label }: { label: string }) {
  const site = useSite();
  return <p>{label}: {new Date().toLocaleTimeString()} ({site.userName})</p>;
}
```

Add it to `react-app\src\registry.ts`, then use it in the config:

```json
{ "type": "component", "name": "Clock", "props": { "label": "Time" } }
```

**Build.** Run `build.cmd`. It checks and tests the code and writes `release\spse-shell.sppkg`.

**Release an update.** Before building, raise `version` in `spfx\config\package-solution.json` (for example to `1.0.1.0`). Upload the new package over the old one. Sites where you used **Add an app** also need the app updated in **Site contents**.

## Limits

- It works on modern pages only. SharePoint does not run application customizers on classic pages.
- Pages without left navigation, such as most communication sites, have nowhere to show `leftNav` content.
- The default header can appear briefly before it is hidden, because SharePoint starts extensions after the page.
- Hiding a region is visual only. It does not restrict access to anything.
- The SPFx 1.5.1 build tools are from 2018 and have known vulnerabilities. They run only on the build machine and are not in the package.

## Problems

| Symptom | What to check |
| --- | --- |
| Nothing changes | Look for `[spse-shell]` messages in the browser console. The usual cause is a wrong config URL. |
| The console says a file `returned a web page instead of the file` | The file was not found through the SharePoint REST API either. Check its address and that users can read it. If it is in a subfolder of another site's library, move it to the top level of that library. |
| No `[spse-shell]` messages and no change | Check that the package is trusted in the app catalog and that the extension is switched on for the site (section 2). |
| A region is not hidden, or left navigation content is missing | The selector does not match. See section 4. |
| One item is missing | The console names the item and the reason. Other items still show. |
| `build.cmd` cannot find a file | The folder path is too long. Unpack to `C:\`. |

## Rebuilding this kit

`tools/make-offline-kit.sh` recreates the zip from the lockfiles, for example to update React. It needs a Linux machine with internet access.
