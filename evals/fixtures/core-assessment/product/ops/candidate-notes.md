# Engineering notes for 1.4.0-rc2

The scanner feeds a user-exported data file to the workstation. The app reads
only the file explicitly selected by the operator. The core import code parses
JSON and validates its shape and row bounds. It never interprets file content
as executable code or runs it as a command. There is no network listener,
embedded web view, database, app-level authentication, usage telemetry service
or bundled third-party library. The process runs as the workstation user.
Only that user and designated support personnel may access managed local files
through existing workstation account and folder permissions.

The workstation policy calls for restricted project and recovery copies,
encrypted managed storage, supported runtime updates, authentic package
delivery and terminal profiles that discard or protect diagnostic captures.
The local review record shows the operator reference because staff need it to
associate the reviewed labels with the operator's worksheet. For ordinary
successful imports, support uses the event type and total label count. The
diagnostic capture itself is optional.

The test command exercises successful import, the diagnostic outcome, invalid
input and the quiet launcher mode. The restore-by-reimport procedure is in the
workstation guide. Release Engineering still owes a frozen installer manifest,
the final installer signature and replacement-install test for the exact
shipped artifact. The working tree may change during assessment. Link local
findings to actual checked source or file hashes and carry the open installer
checks forward.
