import { initialize } from '../eval-support/conversation-hooks.mjs';
import { conversationSchedule } from './conversation-tests.mjs';

export function beforeAll(context) {
  return initialize(context, conversationSchedule());
}
