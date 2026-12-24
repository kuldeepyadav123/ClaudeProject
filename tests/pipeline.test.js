const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("all top-level pipeline agents are present", () => {
  const requiredAgents = [
    "orchestrator-agent.agent.md",
    "gap-scanner-agent.agent.md",
    "jira-agent.agent.md",
    "docs-agent.agent.md",
    "developer-agent.agent.md",
    "reviewer-agent.agent.md",
    "deploy-agent.agent.md",
    "tester-agent.agent.md",
    "confluence-agent.agent.md",
  ];

  for (const agent of requiredAgents) {
    assert.ok(
      fs.existsSync(path.join(root, "agents", agent)),
      `Missing agent: ${agent}`,
    );
  }
});

test("documentation subagents and templates are present", () => {
  const requiredFiles = [
    "subagents/requirements-subagent.agent.md",
    "subagents/planner-subagent.agent.md",
    "subagents/design-subagent.agent.md",
    "templates/requirements-template.md",
    "templates/impl-plan-template.md",
    "templates/design-template.md",
  ];

  for (const file of requiredFiles) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing file: ${file}`);
  }
});

test("pipeline rules preserve Jira write and merge boundaries", () => {
  const rules = read("rules/pipeline-rules.md");

  assert.match(rules, /Only Jira Agent may call the Jira REST API/);
  assert.match(rules, /Mode 3/);
  assert.match(rules, /No agent ever merges a PR/);
  assert.match(rules, /delete a Jira issue/);
});

test("pipeline configuration contains repository and runtime boundaries", () => {
  const config = read("config/pipeline-config.md");

  assert.match(config, /GITHUB_REPO_NAME/);
  assert.match(config, /GITHUB_TEST_REPO_NAME/);
  assert.match(config, /http:\/\/localhost:5050/);
  assert.match(config, /feature\/copilot-\{\{STORY_ID\}\}/);
  assert.match(config, /books, members, loans/);
});

test("orchestrator defines stage checkpoints and resume flow", () => {
  const orchestrator = read("agents/orchestrator-agent.agent.md");
  const hooks = read("hooks/pipeline-hooks.md");

  assert.match(orchestrator, /Stage 5 — Code Review/);
  assert.match(orchestrator, /Stage 6 — Merge/);
  assert.match(orchestrator, /Stage 9 — Test Execution/);
  assert.match(orchestrator, /APPROVE/);
  assert.match(hooks, /resume-context\.md/);
  assert.match(hooks, /Next Action/);
});

test("shared hooks append to one audit log and recovery context", () => {
  const hooks = read("hooks/pipeline-hooks.md");

  assert.match(hooks, /pipeline-log\.md/);
  assert.match(hooks, /same single file-writer call/);
  assert.match(hooks, /Overwrite \(not append\)/);
});
