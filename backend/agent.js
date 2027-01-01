// Browser-agent skeleton with approval gate.
// It PLANS actions (LinkedIn post, job apply, Instagram upload...) and
// creates a pending approval. It never executes a real external action:
// execution needs a logged-in browser worker + the user's approval.
const RISKY = ['post', 'apply', 'send', 'upload', 'delete', 'pay', 'submit', 'message'];
function plan(task) {
  const t = String(task || '').toLowerCase();
  const site = t.includes('linkedin') ? 'LinkedIn' : t.includes('instagram') ? 'Instagram'
    : t.includes('gmail') || t.includes('mail') ? 'Gmail' : t.includes('job') ? 'Job site' : 'Web';
  return {
    site, task,
    steps: [`Open ${site} in the user's logged-in browser`, 'Read the page and prepare the content/form',
      'Show the exact draft to the user', 'Wait for approval', 'Only then submit and save proof (link/screenshot)'],
    needsApproval: RISKY.some(w => t.includes(w)),
    execution: 'blocked_until_browser_worker_and_approval',
  };
}
module.exports = { plan };
