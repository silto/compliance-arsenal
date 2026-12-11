# Workstation use and retirement

Install on a managed workstation using a package obtained from the designated
Birchline release channel. Verify the approved publisher identity and package
signature before replacing an installation. Release Engineering posts version
and advisory information alongside each approved package. The app has no
built-in auto-updater. In customer organizations, IT selects and applies the
verified package. Essential import and review functions work offline.

Run `node bin/reading-desk.mjs ./session.json` to print the local review
record. For a minimal diagnostic run, stderr carries operational event metadata.
Use `--quiet` before the file name to suppress diagnostics. Support accepts
a short description of the import outcome and number of labels. Do not send
a scan file, operator identifier or review output to support. Keep the input
and any intentionally saved reports in your restricted workstation project
folder. Imported content is held in memory during the run. The app saves no
account, preferences, database or credentials. Prefer encryption and access
controls already configured by IT for any files the operator chooses to keep.

An operator can recover from a failed import by closing and restarting the app
with a verified copy of the scanner export. Invalid labels and malformed
sessions are rejected. Imported records must be treated as data from the
physical workstation. Confirm unexpected changes against the original scanner
export. There are no remote endpoints, listener, public API or calibration
commands in the installed app.

To retire the app, uninstall the package and ask IT to remove retained input
files, explicitly exported copies and terminal captures according to the
workstation retention and sanitization procedure. The product cannot erase
operator-managed files or backups from an application menu. Transfer any
needed copies through the customer's approved restricted file process.
