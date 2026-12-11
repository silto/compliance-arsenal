# Preview service map

The Studio client sends the selected project layout to a rendering endpoint and
waits for its preview URL. A response timeout leaves the Team Preview pane
unavailable without affecting local edits or exports. The application does not
include a local fallback for Team Preview.

The infrastructure inventory labels the service account "Orbit Host". Service
contracts and delivery records are held by Procurement outside this repo.

Fieldboard Web is a separate browser-only workspace. Its editing and preview
services are separate from the Studio preview endpoint. Our website also serves
the Studio downloads but does not process Team Preview requests.
