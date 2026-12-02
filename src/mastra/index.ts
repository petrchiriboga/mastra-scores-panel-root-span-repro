import { Agent } from '@mastra/core/agent';
import { createScorer } from '@mastra/core/evals';
import { Mastra } from '@mastra/core/mastra';
import { createMockModel } from '@mastra/core/test-utils/llm-mock';
import { createStep, createWorkflow } from '@mastra/core/workflows';
import { LibSQLStore } from '@mastra/libsql';
import { DefaultExporter, Observability } from '@mastra/observability';
import { z } from 'zod';

const model = createMockModel({ mockText: 'Hello from the mock model.', version: 'v2' });

const alwaysOne = createScorer({
  id: 'always-one',
  name: 'always-one',
  description: 'Scores every run 1.',
}).generateScore(() => 1);

export const greeter = new Agent({
  id: 'greeter',
  name: 'greeter',
  instructions: 'Greet the user.',
  model,
  scorers: { alwaysOne: { scorer: alwaysOne, sampling: { type: 'ratio', rate: 1 } } },
});

const greet = createStep({
  id: 'greet',
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({ text: z.string() }),
  execute: async ({ inputData, mastra, tracingContext }) => {
    const result = await mastra.getAgent('greeter').generate(inputData.message, { tracingContext });
    return { text: result.text };
  },
});

export const greetWorkflow = createWorkflow({
  id: 'greet-workflow',
  inputSchema: z.object({ message: z.string() }),
  outputSchema: z.object({ text: z.string() }),
})
  .then(greet)
  .commit();

export const mastra = new Mastra({
  agents: { greeter },
  workflows: { greetWorkflow },
  scorers: { alwaysOne },
  storage: new LibSQLStore({ id: 'repro', url: 'file:../mastra.db' }),
  observability: new Observability({
    configs: { default: { serviceName: 'repro', exporters: [new DefaultExporter()] } },
  }),
});
