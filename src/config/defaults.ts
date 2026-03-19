export const TASK_TYPES = {
  COMPLETION: 'completion',
  BUG_FIX: 'bugfix',
  CODE_REVIEW: 'review',
  ARCHITECTURE: 'architecture',
  DOCUMENTATION: 'documentation',
  REFACTOR: 'refactor',
  TEST_GENERATION: 'test',
  EXPLAIN: 'explain',
  GENERAL: 'general',
} as const;

export type TaskType = (typeof TASK_TYPES)[keyof typeof TASK_TYPES];

export const MODEL_ROUTER_DEFAULTS: Record<TaskType, { provider: string; model: string }> = {
  completion:   { provider: 'anthropic', model: 'claude-haiku-4-5-20251001' },
  bugfix:       { provider: 'anthropic', model: 'claude-sonnet-4-6' },
  review:       { provider: 'anthropic', model: 'claude-sonnet-4-6' },
  architecture: { provider: 'anthropic', model: 'claude-opus-4-6' },
  documentation:{ provider: 'openai',    model: 'gpt-4o-mini' },
  refactor:     { provider: 'anthropic', model: 'claude-sonnet-4-6' },
  test:         { provider: 'anthropic', model: 'claude-haiku-4-5-20251001' },
  explain:      { provider: 'anthropic', model: 'claude-haiku-4-5-20251001' },
  general:      { provider: 'anthropic', model: 'claude-sonnet-4-6' },
};

export const TOKEN_BUDGET_PER_TASK: Record<TaskType, number> = {
  completion:    2_000,
  bugfix:       10_000,
  review:       15_000,
  architecture: 30_000,
  documentation: 5_000,
  refactor:     20_000,
  test:          8_000,
  explain:       5_000,
  general:      20_000,
};

export const ALWAYS_EXCLUDE_PATTERNS = [
  '.env',
  '.env.*',
  '*.pem',
  '*.key',
  '*.cert',
  'node_modules/**',
  '.git/**',
  '*.lock',
  'dist/**',
  'build/**',
  'out/**',
  '.next/**',
  '__pycache__/**',
  '*.pyc',
];

export const PII_PATTERNS = [
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, // email
  /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g,                         // phone
  /\b\d{3}-\d{2}-\d{4}\b/g,                                  // SSN
  /sk-[a-zA-Z0-9]{32,}/g,                                    // OpenAI key
  /AKIA[0-9A-Z]{16}/g,                                       // AWS key
  /ghp_[a-zA-Z0-9]{36}/g,                                    // GitHub PAT
  /anthropic-api-key|sk-ant-[a-zA-Z0-9-_]{32,}/g,           // Anthropic key
];
