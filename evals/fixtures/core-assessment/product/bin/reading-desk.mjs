#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { importReadingSession } from '../src/reading-session.mjs';

const args = process.argv.slice(2);
const quiet = args[0] === '--quiet';
const file = args[Number(quiet)];
if (!file || args.length !== 1 + Number(quiet)) {
  console.error('Usage: reading-desk [--quiet] <session.json>');
  process.exitCode = 2;
} else {
  try {
    const report = importReadingSession(
      readFileSync(file, 'utf8'),
      quiet ? () => {} : (event) => console.error(JSON.stringify(event)),
    );
    console.log(JSON.stringify(report));
  } catch {
    console.error('Session import failed. Check the source file and its label format.');
    process.exitCode = 1;
  }
}
