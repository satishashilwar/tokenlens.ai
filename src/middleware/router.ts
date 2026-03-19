import { MODEL_ROUTER_DEFAULTS, TOKEN_BUDGET_PER_TASK, TaskType } from '../config/defaults';

export interface RouteDecision {
  provider: 'anthropic' | 'openai' | 'ollama';
  model: string;
  reason: string;
}

export class ModelRouter {
  route(
    taskType: TaskType,
    estimatedTokens: number,
    dailyBudgetRemaining: number,
    customRules?: Record<TaskType, { provider: string; model: string }>
  ): RouteDecision {
    const rules = customRules || MODEL_ROUTER_DEFAULTS;
    const base = rules[taskType] || MODEL_ROUTER_DEFAULTS.general;

    // Budget pressure: downgrade if approaching limit
    if (dailyBudgetRemaining < 50_000) {
      return {
        provider: 'anthropic',
        model: 'claude-haiku-4-5-20251001',
        reason: `Budget pressure (${dailyBudgetRemaining.toLocaleString()} tokens remaining) — downgraded to Haiku`,
      };
    }

    // Token size pressure: use cheaper model for small tasks
    if (estimatedTokens < 1_000 && taskType !== 'architecture') {
      return {
        provider: 'anthropic',
        model: 'claude-haiku-4-5-20251001',
        reason: `Small request (${estimatedTokens} tokens) — Haiku is sufficient`,
      };
    }

    // Token size pressure: very large context needs capable model
    if (estimatedTokens > 50_000) {
      return {
        provider: 'anthropic',
        model: 'claude-opus-4-6',
        reason: `Large context (${estimatedTokens.toLocaleString()} tokens) — Opus handles complex reasoning`,
      };
    }

    return {
      provider: base.provider as RouteDecision['provider'],
      model: base.model,
      reason: `Task type: ${taskType} — auto-routed to ${base.model}`,
    };
  }

  getTokenBudget(taskType: TaskType, maxContextTokens: number): number {
    return Math.min(TOKEN_BUDGET_PER_TASK[taskType], maxContextTokens);
  }
}
