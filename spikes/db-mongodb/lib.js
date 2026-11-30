// Helpers shared by every step: a sleep function and the RESULT line read by test-db.sh.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function result(step, check, status, by, detail) {
  console.log(`RESULT|${step}|${check}|${status}|${by}|${detail}`);
  return status !== 'FAIL';
}

module.exports = { sleep, result };
