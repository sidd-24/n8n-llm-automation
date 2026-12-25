# n8n LLM Automation

![tests](https://github.com/sidd-24/n8n-llm-automation/actions/workflows/tests.yml/badge.svg)

A low-code n8n workflow for support requests. An LLM on Groq classifies and summarizes each request, and urgent ones go straight to another system, for example a ticket tool.

```mermaid
flowchart LR
    A[Support Webhook<br/>checks a secret header] --> B[Classify With Groq<br/>LLM answers in JSON]
    B --> C[Normalize Result<br/>checks the answer]
    C --> D{Urgent?}
    D -->|yes| E[Send Urgent Item<br/>to another system] --> F[Return Urgent Result]
    D -->|no| G[Return Normal Result]
```

**Built with:** n8n, Docker Compose, webhooks, Groq's OpenAI-compatible API, REST and a little JavaScript.

## What it returns

The caller sends a `request_id`, a `customer_email` and a `message`. The answer repeats them and adds:

| Field | Values |
|---|---|
| `category` | billing, technical, account, shipping, other |
| `priority` | low, medium, high, urgent |
| `sentiment` | positive, neutral, negative |
| `summary` | short summary of the request |
| `recommended_action` | suggested next step |
| `processed_at` | time of processing |

## Results

Two requests in n8n, August 2026.

**Normal request.** It takes the `false` branch, and the result goes straight back to the caller.

![Normal request: Urgent? is false, Return Normal Result](docs/Screenshot_Workflow_Normal_Result.png)

**Urgent request.** It is sent to the other system first, then the caller gets the result.

![Urgent request: Urgent? is true, Send Urgent Item, Return Urgent Result](docs/Screenshot_Workflow_Urgent_Result.png)

## Design decisions

- **Only the message text goes to the LLM.** The e-mail address and the request ID stay in n8n.
- **The LLM's answer is checked before it is used.** Invalid JSON or an unknown priority stops the run, and the caller gets an error. Otherwise an urgent request labeled "critical" would pass as not urgent.
- **The LLM can't change the request data.** ID and e-mail address come from the request, never from the answer.
- **The webhook needs a secret header.** Someone who only knows the address can't trigger paid LLM calls.
- **No keys in the repository.** They are stored as credentials in n8n, and the exported workflow doesn't contain them.

## Quick start

You need Docker, a [Groq API key](https://console.groq.com/keys) and an address that receives the urgent requests. [Webhook.site](https://webhook.site) gives you one for testing.

```bash
cp .env.example .env     # enter the address as DESTINATION_URL
docker compose up -d     # then open http://localhost:5678
```

In n8n, import `workflow/groq-support-classifier.json` and add two credentials: your Groq key and a secret for the webhook. The [setup guide](docs/setup.md) explains each step and includes test requests and help with errors.

## Tests

```bash
node --test
```

Seven tests take the LLM request and the code out of the workflow file and run them with made-up LLM answers. They need no packages and no API key. CI also starts the Docker setup and checks that n8n answers.

On 24 December 2026 I also ran the workflow in n8n 2.50.19 with a fake Groq server. The 11 requests included a wrong secret, an answer that isn't JSON, an unknown priority and a destination that was down. In each case the caller got the right result or an error.

On 25 December 2026 a normal and an urgent request also ran through the real Groq API with `openai/gpt-oss-120b`. Both were classified as expected, and only the urgent one was sent on to the destination.

## Limitations

- The real Groq API was only tested with those two requests. The screenshots are from August 2026, with an earlier model.
- I haven't measured how often the LLM picks the right category and priority.
- Nothing is sent a second time. If Groq or the destination is down, the caller gets an error and has to repeat the request.
- Personal data inside the message text still goes to Groq.
- The Docker image is fixed to n8n 2.50.19, the tested version. n8n 3 is not tested.
