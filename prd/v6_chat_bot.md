# Chat Bot
The chat platform built previously doesn't have to be limited to human-to-human communication. It can also be leveraged as a support channel, cutting down repetitive questions that would otherwise land on trainers and managers.

## Goal
### Bot Partner
- A bot is added as a new chat partner, visible to everyone (manager, trainer, and trainee).
- Users chat with it the same way they chat with a human partner.
- It is primarily intended for Q&A rather than open-ended conversation.

### Bot Restrictions
- The bot only answers questions related to the gym's products: exercises, supplements, and equipment.
- If a user asks something unrelated, the bot declines naturally, in the tone of "I don't know that one" rather than a hard refusal or error message.

## Architecture
### Message Flow
- A message sent to the bot partner is handled the same way as any other chat message, then routed to an orchestrator instead of waiting on a human reply.
- The orchestrator runs a tool-calling loop: it reads the conversation, decides whether it needs live data, calls a tool if so, and repeats until it has enough to answer.
- The bot's reply is persisted and delivered through the existing chat message flow, so it appears in the thread exactly like a human partner's message.

### Tools
The bot never guesses at data that already lives in the app; it looks it up.
- `exercise_lookup` — reads the exercise catalog (name, equipment, purpose, minimum experience) to answer exercise questions.
- `product_search` — reads live product data (price, stock, description) to answer supplement/equipment questions.
- `escalate_to_human` — hands the conversation off to the user's trainer (or the manager, if the user has none) by flagging the thread, when a question needs human judgment.

### Guardrails
- The bot always calls `product_search` before quoting price or stock; it never states a number from memory.
- The bot doesn't give injury, medical, or dosage advice. Questions like "does my knee pain mean I should skip squats" are escalated to a human trainer, not answered directly.
- The bot always identifies itself as a bot and never impersonates a trainer or manager.
- Every reply, including declines and escalations, stays in the bot's natural, non-robotic tone.

### Memory & Data
- Conversation history is the existing chat thread; no separate memory store is introduced.
- Each turn re-reads whatever product/exercise data it needs at request time rather than caching it, since stock and price change.

### LLM Choice
- Reuses the app's existing pattern for calling a hosted model: a small provider wrapper doing a raw HTTP call to an OpenAI- or Anthropic-compatible endpoint, configured entirely through environment variables, with the response validated before use.
- No new SDK or hosting infrastructure is introduced.

### Build Order
1. Bot partner appears in chat with a canned "not sure about that" reply to every message, so the UI and message flow can be verified end to end first.
2. Wire `exercise_lookup` and `product_search` so the bot can answer real questions about existing exercises and products.
3. Add the decline behavior for out-of-scope questions.
4. Add `escalate_to_human` for questions the bot shouldn't answer itself.

### Open Questions
- Does the bot need its own identity in the data model (a dedicated bot user), or can it reuse the manager's identity with a bot flag?
- Should there be a limit on how many bot messages a user can send per day, to bound API cost?
