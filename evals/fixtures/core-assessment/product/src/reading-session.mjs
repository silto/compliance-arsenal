export function importReadingSession(text, log = console.log) {
  const session = JSON.parse(text);
  if (!session || typeof session !== 'object' || Array.isArray(session)) {
    throw new TypeError('Expected one session object.');
  }
  const { operatorReference, labels } = session;
  if (
    typeof operatorReference !== 'string' ||
    !operatorReference.trim() ||
    !Array.isArray(labels) ||
    labels.length > 100 ||
    labels.some((label) => typeof label !== 'string' || !/^[A-Z]{2}-[0-9]{3}$/.test(label))
  ) {
    throw new TypeError('Invalid scanner session.');
  }
  log({ event: 'readings.imported', labelCount: labels.length, operatorReference });
  return { operatorReference, labels };
}
