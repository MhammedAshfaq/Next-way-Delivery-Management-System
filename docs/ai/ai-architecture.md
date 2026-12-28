# AI architecture

Status: proposed; provider contracts and operating policies are TBD.

## Provider independence

Agents and orchestration use a provider-neutral interface. A configuration-driven factory selects an adapter implementing that interface for OpenAI, Anthropic, Google Gemini, or Ollama. Adapters translate requests, responses, errors, and available usage data. Model capabilities and supported features vary and must be checked rather than assumed equivalent.

```mermaid
flowchart LR
  Agent[Agent] --> Port[Provider-neutral interface]
  Port --> Factory[Provider selection]
  Factory --> OpenAI[OpenAI adapter]
  Factory --> Anthropic[Anthropic adapter]
  Factory --> Gemini[Gemini adapter]
  Factory --> Ollama[Ollama adapter]
```

The diagram is conceptual: the final dependency direction and registration mechanism belong in the LLD.

## Execution policy

Selection should consider configured model capabilities, authorization, data handling, availability, latency, and cost. Timeouts, retry classifications, budgets, and fallback order require explicit policy. A fallback must not silently send data to a provider, model, or region that is not authorized. Provider failures and unsupported capabilities must be surfaced.

Track available token usage and distinguish missing or estimated values from provider-reported values. Cost calculations require versioned pricing assumptions, currency, and treatment of unknown usage; none is defined yet.

## Context, memory, and RAG

Context assembly, short-term conversation state, and long-term memory need explicit scope, access controls, retention, and size limits. Knowledge ingestion, chunking, indexing, retrieval, citations, evaluation, and deletion are proposed capabilities; algorithms, embedding models, and storage are TBD. Treat retrieved content, prompts, tool output, and model output as untrusted. Never grant tool access solely because a model requests it.

See [agent design](../agents/agent-design.md) and [security architecture](../security/security-architecture.md).
