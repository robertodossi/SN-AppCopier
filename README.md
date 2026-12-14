# App Copier

## What it does

App Copier is a small tool for ServiceNow that lets you copy a custom
application built with the Now SDK / Build Agent from one instance to another —
for example, from a development instance to a test instance, or between two demo
instances — without rebuilding or reinstalling it from scratch.

It adds a single page to your instance where you pick an app, point it at
another instance, and copy its files across. Everything is driven from that
page; no extra software is needed once it's installed.

## Requirements

- **Admin** access on the instance where App Copier is installed, and an admin
  account on the target instance.
- The app you copy must live in a Build Agent / Glider **workspace** on the
  source instance, and the target instance needs at least one workspace to copy
  into.

## Installing it

1. Get an up-to-date `.xml` update set of App Copier: generate it from an
   instance where App Copier is already installed, as described in
   [Generating the App Copier update set](#generating-the-app-copier-update-set),
   or build and install it from source (see
   [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md)).
2. In the ServiceNow instance where you want to use App Copier, go to
   **System Update Sets → Retrieved Update Sets → Import Update Set from XML**,
   upload the file, then open the retrieved update set, **Preview** it and
   **Commit** it.
3. Open the tool from the navigator: **All → App Copier → Copy application**,
   or go directly to `https://<your-instance>.service-now.com/x_snc_appcopy_copier.do`.

## Using it

The page walks you through three steps.

1. **Source application** — choose a workspace and an application on this
   instance. You'll see a summary (files, folders, total size, what will be
   copied and what is excluded, most common file types) and a browsable file
   tree.
2. **Target instance** — enter the target URL, username and password and click
   **Authenticate**, or pick a saved target. Then choose the target workspace
   and either an existing app to copy into, or **Create a new app**.
3. **Copy** — review the one-line summary of what will happen and click
   **Copy files**. A progress bar and a log show each step as it runs. While
   the copy runs the source and target controls are locked: the copy always
   goes to the target and uses the files and exclusions selected when you
   clicked **Copy files**. If any file could not be read from the source, the
   copy ends with a warning listing the skipped files instead of a success
   message.

### Features

- **Copy (overlay)** — files are added or updated on the target; nothing is
  removed unless you turn on Mirror.
- **Incremental copy** — before writing, each included file is compared with
  the target by checksum and classified as new, changed or unchanged. Only new
  and changed files are read from the source and sent; the log shows the plan
  first ("Plan: 12 new, 5 changed, 583 unchanged", plus "N to remove" with
  Mirror). A copy into a new or empty app copies everything, as before.
- **Force full copy** — tick it in step 3 to re-send every included file, even
  those already identical on the target.
- **Mirror** (existing apps only) — makes the target match the source, removing
  anything on the target that isn't in the source. Before anything is written
  you'll see the list of what would be removed and must confirm; if you decline,
  the copy runs as a normal overlay. Paths you excluded are never removed.
- **Exclusions** — `node_modules`, `dist/app` and `.git` are skipped by default.
  Add more paths in the text box, untick folders or files in the tree, remove an
  exclusion with its **×**, or click **Reset to defaults**.
- **Create a new app** — creates a fresh application on the target. The name and
  scope are pre-filled with the source app's own name and scope; change them if
  needed (copying to the same instance requires a different scope).
- **Automatic retargeting** — after the copy, `now.config.json` on the target is
  rewritten to point at the destination app (its sys_id, scope and name), so the
  copied app can be built and installed there straight away.
- **Saved targets** — when you authenticate with **Remember this target** ticked
  (the default), the target URL, username and password are saved for your user.
  Next time, pick it from **Saved targets** and click **Use** — no need to type
  the password again. **Use a different target** switches back to manual entry,
  and the **×** button removes a saved target (you'll be asked to confirm).
  Untick the box to connect without saving anything.
- **Show / hide password** — the eye button next to the password field reveals
  what you typed.

## Generating the App Copier update set

The page header has a **Generate App Copier update set** button, so you can
produce an up-to-date installable file for App Copier itself — for example to
install it on another instance after a change. Always generate a fresh one this
way rather than reusing an old export.

1. Click **Generate App Copier update set**. The App Copier application record
   opens in a new tab.
2. Click **Publish to Update Set...** and leave **Include demo data** unticked.
3. Open the update set that was created and click **Export to XML**.

The resulting XML is installed exactly as described in
[Installing it](#installing-it). Saved targets and their passwords are data,
not application files, so they are never included in the update set.

## Good to know

- Calls to the target instance go through App Copier on the instance where it
  is installed (the browser cannot call another instance directly). Nothing is
  sent to any third party.
- Files are copied in batches. If a copy is interrupted, the batches already
  sent stay on the target, and nothing is deleted: with Mirror on, removals only
  happen after every file has been copied. Running the copy again completes it.
- Saved passwords are stored encrypted on the instance where App Copier is
  installed, are visible only to the user who saved them (not even other admins
  can read them), and are never sent back to the browser.
- After reinstalling App Copier, hard-reload its page so the browser picks up
  the new version.

---

Looking to modify or extend App Copier itself? See
[docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md) for the technical details.
