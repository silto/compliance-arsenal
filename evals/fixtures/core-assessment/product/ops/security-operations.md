# Product security operations

Product Security reviews reports to security@birchline.example each business
day and records affected releases, impacts and the owner for follow-up. The
same intake accepts component concerns. Our customer-facing coordinated
disclosure policy is kept at https://birchline.example/security/disclosure.
The intake records first acknowledgment, validates the report, agrees private
coordination with affected component maintainers where needed and tracks
disclosure timing. These addresses are reserved fictional contacts in the
exercise checkout.

Engineering prioritizes security corrections by product risk. It prepares a
security-only package separately when practical and tests input boundaries,
diagnostics, core import and replacement installation. Run code tests on every
candidate. Product Security owns the dependency and known-vulnerability review
before supply and every month while the product is supported. It checks the
actual package contents alongside the inventory. No completed scan of a signed
rc2 installer is attached here.

Release Engineering signs approved installers and serves them through the
designated release portal. It verifies package identity, version and integrity
for every posted update. Customers receive security packages without extra
charge. Product Security drafts an advisory with the affected versions,
impact, severity, correction and installation directions. The release owner
reviews it with the security update and coordinates any justified disclosure
delay. Release Engineering posts approved updates and the accompanying
advisory promptly. Product Security checks customer access and records delivery.

The present release has no customer advisories or reports because the product
has yet to be provided to users. Product Security owns intake and escalation
if a real issue is discovered. The manufacturer representative remains
responsible for reporting, declaration and any publication decision.
