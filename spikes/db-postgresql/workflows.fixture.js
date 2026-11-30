// Test data shared by both databases for step 1, with the expected answer and its check.

const { result } = require('./lib');

const TRIGGER = { type: 'trigger', service: 'github', event: 'issue_created' };

const WORKFLOWS = [
  {
    name: 'Alice',
    active: true,
    nodes: [
      { type: 'trigger', service: 'github', event: 'issue_created' },
      { type: 'reaction', service: 'gmail', action: 'send_mail' },
    ],
  },
  {
    name: 'Bob',
    active: true,
    nodes: [
      { type: 'trigger', service: 'github', event: 'issue_created' },
      { type: 'condition', field: 'issue.labels', operator: 'contains', value: 'bug' },
      { type: 'reaction', service: 'gmail', action: 'send_mail' },
      { type: 'reaction', service: 'discord', action: 'post_message' },
      { type: 'reaction', service: 'trello', action: 'create_card' },
      { type: 'reaction', service: 'calendar', action: 'create_event' },
      { type: 'reaction', service: 'drive', action: 'append_row' },
    ],
  },
  {
    name: 'Carol',
    active: false,
    nodes: [
      { type: 'trigger', service: 'github', event: 'issue_created' },
      { type: 'condition', field: 'issue.title', operator: 'contains', value: 'urgent' },
      { type: 'reaction', service: 'gmail', action: 'send_mail' },
    ],
  },
  {
    name: 'Dan',
    active: true,
    nodes: [
      { type: 'trigger', service: 'gmail', event: 'mail_received' },
      { type: 'reaction', service: 'discord', action: 'post_message' },
    ],
  },
];

const EXPECTED = ['Alice', 'Bob'];

function check(found) {
  const got = [...found].sort();
  console.log(`Found: ${got.join(', ') || '(nothing)'}`);
  const ok = JSON.stringify(got) === JSON.stringify(EXPECTED);
  console.log(ok ? 'OK: expected result' : `FAIL: expected ${EXPECTED.join(', ')}`);
  return result(
    1,
    'Query active workflows by trigger',
    ok ? 'OK' : 'FAIL',
    ok ? 'database' : 'nobody',
    `${WORKFLOWS.length} workflows of 2 to 7 nodes stored, found: ${got.join(', ') || 'nothing'}`,
  );
}

module.exports = { TRIGGER, WORKFLOWS, EXPECTED, check };
