# Studio's trace Scores tab hides live scores of an agent nested in a workflow

Studio's trace Scores tab (and the score count on its tab) loads scores with `listScoresBySpan({ traceId, spanId: rootSpan.spanId })`. A live agent scorer saves its score with `spanId` = the **agent run** span. When the agent runs inside a workflow, the trace root is the `workflow_run` span, so the tab always shows "Scores (0)" / "No scores yet", even though the score exists in the same trace. Selecting the agent span does not change it.

The repro has one workflow (`greet-workflow`) with one step that calls one agent (`greeter`, mock model, no API key). The agent has one live code scorer (`always-one`, sampling rate 1). Storage is LibSQL with `DefaultExporter`.

## Run

```sh
npm install
npm run dev          # Studio on http://localhost:4111
npm run repro        # in a second terminal
```

## Expected

The trace's Scores tab lists the `always-one` score, which belongs to the trace (same `traceId`).

## Actual (`@mastra/core` 1.87.0, `mastra` 1.41.0, `@mastra/libsql` 1.33.0, `@mastra/observability` 1.24.4)

```
workflow status: success
trace: 198943a975b4bf569fcc50a5f86c6fcf
  workflow_run     f3bbaa3b5284be77 parent=-  workflow run: 'greet-workflow'
  workflow_step    cd14c7d0682e6faa parent=f3bbaa3b5284be77  workflow step: 'greet'
  agent_run        7ea44166818decb0 parent=cd14c7d0682e6faa  agent run: 'greeter'
  ...

Studio trace Scores panel  GET /observability/traces/198943a975b4bf569fcc50a5f86c6fcf/f3bbaa3b5284be77/scores  -> 0 scores
Agent span                 GET /observability/traces/198943a975b4bf569fcc50a5f86c6fcf/7ea44166818decb0/scores  -> 1 scores
  always-one score=1 spanId=7ea44166818decb0 entityType=AGENT
```

Studio, trace drawer: "No scores yet" on the workflow trace.

![Trace Scores tab](screenshots/trace-scores-panel-root.png)

The score exists (Scorers > always-one):

![Scorer page](screenshots/scorers-page-score-exists.png)

## Where

All trace-level score views pass the root span:

- [studio-trace-side.tsx#L30-L36](https://github.com/mastra-ai/mastra/blob/01d6f153f48182223a7213ba1dc0dd98ce04904b/packages/playground/src/domains/traces/components/studio-trace-side.tsx#L30-L36) (tab count)
- [traces-score-drawer.tsx#L12-L16](https://github.com/mastra-ai/mastra/blob/01d6f153f48182223a7213ba1dc0dd98ce04904b/packages/playground/src/pages/traces/traces-score-drawer.tsx#L12-L16)
- [trace-scores-tab.tsx](https://github.com/mastra-ai/mastra/blob/01d6f153f48182223a7213ba1dc0dd98ce04904b/packages/playground-ui/src/domains/scores/components/trace-scores-tab.tsx), via [`GET /observability/traces/:traceId/:spanId/scores`](https://github.com/mastra-ai/mastra/blob/01d6f153f48182223a7213ba1dc0dd98ce04904b/packages/server/src/server/handlers/observability.ts#L487-L510)

A trace-level view would list the trace's scores by `traceId` alone. An agent at the root is unaffected, because then the root span is the agent span.
