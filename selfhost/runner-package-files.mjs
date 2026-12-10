// Explicit release inventory. Keep the runtime-only package independent of the
// developer checkout; runner-package.test.mjs verifies its import closure.
export const runnerSourceFiles=Object.freeze([
 'runner','local-ai','process','files','codex-run','pilot-runner',
 'source-revision','git-safety','project-setup','github-import','managed-projects','job-client','codex-account','project-plan'
].map(name=>'selfhost/'+name+'.mjs'));
