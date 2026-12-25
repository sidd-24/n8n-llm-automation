# Setup guide

Everything runs on your own computer. You need [Docker](https://www.docker.com/products/docker-desktop/), a [Groq API key](https://console.groq.com/keys) and an address that receives the urgent requests. For testing, open [Webhook.site](https://webhook.site) and copy your address there.

## 1. Start n8n

```bash
cp .env.example .env
```

Enter the address as `DESTINATION_URL` in `.env`. Git ignores this file. The Groq key doesn't go in here; you add it in step 3.

```bash
docker compose up -d      # start, then open http://localhost:5678
docker compose logs -f    # show the log
docker compose down       # stop; after changing .env, stop and start again
```

On the first start, n8n asks you to create an account. It exists only on your computer.

## 2. Import the workflow

Create a new workflow, open the **…** menu next to its name and choose **Import → From file**. Select `workflow/groq-support-classifier.json`. If n8n asks about an AI tool, click **Skip**.

## 3. Add the two credentials

An exported workflow never contains credentials, so you add them once. Double-click the step and create a new credential in the credential field.

| Step | Credential type | What to enter |
|---|---|---|
| Support Webhook | Header Auth | Name `X-Webhook-Token`, and a long random secret as the value |
| Classify With Groq | Groq | Your Groq API key |

If you already use n8n, it may select an existing credential by itself. Check that it is the right one.

## 4. Send a test request

Click **Execute** at the bottom. n8n now waits for one request at the test address.

Bash:

```bash
curl -X POST http://localhost:5678/webhook-test/support-intake \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Token: your-secret" \
  -d '{"request_id": "ticket-1001", "customer_email": "customer@example.com", "message": "I have a question about my order."}'
```

PowerShell:

```powershell
$body = @{
  request_id = "ticket-1001"
  customer_email = "customer@example.com"
  message = "I have a question about my order."
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:5678/webhook-test/support-intake" `
  -ContentType "application/json; charset=utf-8" -Headers @{ "X-Webhook-Token" = "your-secret" } -Body $body
```

For the urgent path, click **Execute** again and send a message such as "My payment failed and I need help immediately." The result then also arrives at your `DESTINATION_URL`.

## 5. Publish the workflow

Click **Publish** at the top right. The workflow now runs all the time at `http://localhost:5678/webhook/support-intake`, without `-test` in the address.

## If something doesn't work

| Message | Reason |
|---|---|
| Docker can't connect to `dockerDesktopLinuxEngine` | Docker Desktop isn't running. Start it and wait until it is ready. |
| `403 Authorization data is wrong!` | The `X-Webhook-Token` header is missing or differs from the secret in n8n. |
| `404 ... is not registered` | The test address works for one request after each click on **Execute**, the permanent one only after **Publish**. Both accept only `POST`, so opening them in a browser doesn't work. |
| `500 Error in workflow` | Open **Executions** in n8n. The failed step shows the reason. |
| Groq: invalid API key | The key is wrong, revoked or was copied with a space. |
| Groq: the model doesn't exist | Groq retires models from time to time. Choose one from the [list of models](https://console.groq.com/docs/models) and change the name in **Classify With Groq**. |

## Before real use

- Put n8n behind HTTPS and add a rate limit.
- Check whether customer messages may go to an external LLM (GDPR).
- If a key or the webhook secret becomes public, revoke it and create a new one.
