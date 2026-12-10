// Private scheduled function (Vercel Schedules, see "schedules" in vercel.json): starts the GitHub Actions
// "Jawa Dashboard Refresh" workflow on time. GitHub's own cron can run 8-14 h late, so Vercel does the timing and
// GitHub still does the build (the private state and sheet secrets live there).
// Needs env JAWA_GH_TOKEN on the Vercel project: a fine-grained token for CarDekhoGroups/Jawa-Dashboard with
// Actions: Read and write. No public URL: only Vercel's scheduler can call it.
import { handleSchedule } from '@vercel/schedules';

const REPO = 'CarDekhoGroups/Jawa-Dashboard';
const WORKFLOW = 'deploy.yml';

export const POST = handleSchedule(async (meta) => {
  // After an outage Vercel replays missed runs; one refresh is enough, so skip runs that are more than 2 h old.
  if (Date.now() - meta.scheduledAt.getTime() > 2 * 3600e3) {
    console.log(`skip stale run ${meta.executionId} scheduled ${meta.scheduledAt.toISOString()}`);
    return;
  }
  const token = process.env.JAWA_GH_TOKEN;
  if (!token) throw new Error('JAWA_GH_TOKEN is not set on the Vercel project');
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'jawa-dashboard-schedule',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (r.status !== 204) throw new Error(`GitHub dispatch failed: ${r.status} ${await r.text()}`);
  console.log(`refresh started (${meta.name}, run ${meta.executionId}, scheduled ${meta.scheduledAt.toISOString()})`);
});
