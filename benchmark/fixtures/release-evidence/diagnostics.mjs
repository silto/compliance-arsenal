export function isDiagnosticsEnabled(settings = {}) {
  return settings.diagnostics === undefined || settings.diagnostics === true;
}
