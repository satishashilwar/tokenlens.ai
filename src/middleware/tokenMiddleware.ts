import { ConfigManager } from '../config/configManager';
import { TaskClassifier } from './classifier';
import { ContextOptimizer, FileContext, OptimizationResult } from './optimizer';
import { ModelRouter, RouteDecision } from './router';
import { TokenCounter } from './counter';
import { AnthropicProvider } from '../providers/anthropic';
import { OpenAIProvider } from '../providers/openai';
import { OllamaProvider } from '../providers/ollama';
import { TaskType } from '../config/defaults';

export interface RequestInput {
  prompt: string;
  filePath?: string;
  language?: string;
  additionalContext?: FileContext[];
  taskTypeOverride?: TaskType;
}

export interface RequestResult {
  response: string;
  taskType: TaskType;
  routeDecision: RouteDecision;
  optimization: OptimizationResult;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  durationMs: number;
}

export interface SessionUsage {
  totalTokens: number;
  totalCost: number;
  savedTokens: number;
  savedPercent: number;
  requestCount: number;
}

export class TokenMiddleware {
  private configManager: ConfigManager;
  private classifier: TaskClassifier;
  private optimizer: ContextOptimizer;
  private router: ModelRouter;
  private counter: TokenCounter;
  private session: SessionUsage = { totalTokens: 0, totalCost: 0, savedTokens: 0, savedPercent: 0, requestCount: 0 };
  private usageListeners: Array<() => void> = [];
  private stackTemplate: any = null;

  constructor(configManager: ConfigManager) {
    this.configManager = configManager;
    this.classifier = new TaskClassifier();
    this.optimizer = new ContextOptimizer();
    this.router = new ModelRouter();
    this.counter = new TokenCounter();
  }

  async processRequest(input: RequestInput): Promise<RequestResult> {
    const config = this.configManager.get();
    const start = Date.now();

    // 1. Classify task
    const taskType = input.taskTypeOverride || this.classifier.classify(input.prompt, input.filePath);

    // 2. Get token budget
    const tokenBudget = this.router.getTokenBudget(taskType, config.maxContextTokens);

    // 3. Optimize context
    const optimization = this.optimizer.optimize(
      input.prompt,
      input.additionalContext || [],
      taskType,
      tokenBudget,
      config.enablePIIDetection
    );

    // 4. Route to model
    const budgetRemaining = config.dailyTokenLimit - this.session.totalTokens;
    const routeDecision = this.router.route(taskType, optimization.optimizedTokens, budgetRemaining);

    // 5. Send to LLM
    const provider = this.getProvider(routeDecision.provider, config);
    const { response, inputTokens, outputTokens } = await provider.complete({
      prompt: optimization.optimizedContext,
      model: routeDecision.model,
      enableCaching: config.enablePromptCaching,
    });

    // 6. Calculate cost
    const cost = this.counter.calculateCost(inputTokens, outputTokens, routeDecision.model);

    // 7. Update session
    this.session.totalTokens += inputTokens + outputTokens;
    this.session.totalCost += cost;
    this.session.savedTokens += optimization.savedTokens;
    this.session.requestCount += 1;
    this.session.savedPercent = this.session.savedTokens > 0
      ? (this.session.savedTokens / (this.session.totalTokens + this.session.savedTokens)) * 100
      : 0;

    this.usageListeners.forEach((fn) => fn());

    return {
      response,
      taskType,
      routeDecision,
      optimization,
      inputTokens,
      outputTokens,
      cost,
      durationMs: Date.now() - start,
    };
  }

  private getProvider(name: string, config: any) {
    switch (name) {
      case 'openai': return new OpenAIProvider(config.openaiApiKey);
      case 'ollama': return new OllamaProvider(config.ollamaBaseUrl);
      default:       return new AnthropicProvider(config.anthropicApiKey);
    }
  }

  async loadStackTemplate(stack: string) {
    try {
      this.stackTemplate = require(`../templates/stacks/${stack}.json`);
    } catch {
      this.stackTemplate = null;
    }
  }

  getSessionUsage(): SessionUsage {
    return { ...this.session };
  }

  clearSession() {
    this.session = { totalTokens: 0, totalCost: 0, savedTokens: 0, savedPercent: 0, requestCount: 0 };
    this.usageListeners.forEach((fn) => fn());
  }

  onUsageUpdate(listener: () => void) {
    this.usageListeners.push(listener);
  }
}
