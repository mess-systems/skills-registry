// Starter config. Add project rules after the pipeline rules.
import pipelineRules from './tools/pipeline-checks/eslint/pipeline-rules.mjs';

export default [
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', 'tools/pipeline-checks/**'] },
  ...pipelineRules,
];
