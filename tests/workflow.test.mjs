// Takes the expressions and the code out of the workflow file and runs them with made-up LLM answers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const workflow = JSON.parse(readFileSync(new URL("../workflow/groq-support-classifier.json", import.meta.url), "utf8"));
const node = (name) => workflow.nodes.find((n) => n.name === name).parameters;

const request = { request_id: "ticket-1", customer_email: "anna@example.com", message: 'Frage zu "Größe"' };
const answer = { category: "billing", priority: "low", summary: "Question", sentiment: "neutral", recommended_action: "Reply" };

function groqBody(body) {
  const expression = node("Classify With Groq").jsonBody.match(/^=\{\{([\s\S]*)\}\}$/)[1];
  return JSON.parse(new Function("$json", `return ${expression}`)({ body }));
}

function normalize(content) {
  const run = new Function("$json", "$", node("Normalize Result").jsCode);
  const webhook = () => ({ first: () => ({ json: { body: request } }) });
  return run({ choices: [{ message: { content } }] }, webhook)[0].json;
}

test("Groq gets the message as text, without the e-mail address or the request ID", () => {
  const body = groqBody(request);
  assert.equal(body.messages[1].content, request.message);
  assert.doesNotMatch(JSON.stringify(body), /anna@example\.com|ticket-1/);
});

test("the result contains the request and the classification", () => {
  const { processed_at, ...result } = normalize(JSON.stringify(answer));
  assert.deepEqual(result, {
    request_id: "ticket-1", customer_email: "anna@example.com", original_message: request.message, ...answer,
  });
  assert.ok(!Number.isNaN(Date.parse(processed_at)));
});

test("a priority written as 'Urgent' counts as urgent", () => {
  assert.equal(normalize(JSON.stringify({ ...answer, priority: "Urgent" })).priority, "urgent");
});

test("an unknown or missing priority stops the run instead of counting as not urgent", () => {
  assert.throws(() => normalize(JSON.stringify({ ...answer, priority: "critical" })), /unknown priority: critical/);
  assert.throws(() => normalize(JSON.stringify({ ...answer, priority: undefined })), /unknown priority/);
});

test("an empty answer or one that is not JSON stops the run", () => {
  assert.throws(() => normalize(""), /no message content/);
  assert.throws(() => normalize("Sure, here you go"), /invalid JSON/);
});

test("the LLM can't replace the request ID or the e-mail address", () => {
  const result = normalize(JSON.stringify({ ...answer, request_id: "x", customer_email: "evil@example.org", extra: 1 }));
  assert.equal(result.request_id, "ticket-1");
  assert.equal(result.customer_email, "anna@example.com");
  assert.ok(!("extra" in result));
});

test("the webhook keeps its address when the file is imported", () => {
  // on import, n8n replaces the path with a random one if it equals the webhook ID
  const webhook = workflow.nodes.find((n) => n.name === "Support Webhook");
  assert.equal(webhook.parameters.path, "support-intake");
  assert.notEqual(webhook.webhookId, webhook.parameters.path);
});
