import * as path from 'path';
import { ALWAYS_EXCLUDE_PATTERNS, PII_PATTERNS, TOKEN_BUDGET_PER_TASK, TaskType } from '../config/defaults';
import { TokenCounter } from './counter';

export interface FileContext {
  filePath: string;
  content: string;
  language?: string;
  relevanceScore?: number;
}

export interface OptimizationResult {
  optimizedContext: string;
  rawTokens: number;
  optimizedTokens: number;
  savedTokens: number;
  savedPercent: number;
  trimmedFiles: string[];
  compressedFiles: string[];
  piiDetected: boolean;
  piiWarnings: string[];
}

export class ContextOptimizer {
  private counter: TokenCounter;

  constructor() {
    this.counter = new TokenCounter();
  }

  optimize(
    prompt: string,
    additionalContext: FileContext[],
    taskType: TaskType,
    maxTokens: number,
    enablePIIDetection: boolean
  ): OptimizationResult {
    const rawTokens = this.counter.estimateTokens(prompt) +
      additionalContext.reduce((t, f) => t + this.counter.estimateCodeTokens(f.content), 0);

    const trimmedFiles: string[] = [];
    const compressedFiles: string[] = [];
    const piiWarnings: string[] = [];

    // 1. Exclude files matching exclude patterns
    let filtered = additionalContext.filter((f) => {
      const shouldExclude = ALWAYS_EXCLUDE_PATTERNS.some((pattern) =>
        this.matchesPattern(f.filePath, pattern)
      );
      if (shouldExclude) trimmedFiles.push(f.filePath);
      return !shouldExclude;
    });

    // 2. PII detection
    let piiDetected = false;
    if (enablePIIDetection) {
      const allText = prompt + filtered.map((f) => f.content).join('\n');
      PII_PATTERNS.forEach((pattern) => {
        const matches = allText.match(pattern);
        if (matches) {
          piiDetected = true;
          piiWarnings.push(`Potential sensitive data detected: ${pattern.source.slice(0, 30)}...`);
        }
      });
    }

    // 3. Sort by relevance score
    filtered = filtered.sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));

    // 4. Compress low-relevance files (replace with summary)
    const budget = Math.min(maxTokens, TOKEN_BUDGET_PER_TASK[taskType]);
    let tokenBudget = budget - this.counter.estimateTokens(prompt);

    const finalContext: FileContext[] = [];
    for (const file of filtered) {
      const fileTokens = this.counter.estimateCodeTokens(file.content);

      if (tokenBudget <= 0) {
        trimmedFiles.push(file.filePath);
        continue;
      }

      if (fileTokens > tokenBudget * 0.4 && (file.relevanceScore || 0) < 0.6) {
        // Compress: send summary instead of full content
        const compressed = this.compressFile(file);
        const compressedTokens = this.counter.estimateCodeTokens(compressed.content);
        finalContext.push(compressed);
        compressedFiles.push(file.filePath);
        tokenBudget -= compressedTokens;
      } else if (fileTokens <= tokenBudget) {
        finalContext.push(file);
        tokenBudget -= fileTokens;
      } else {
        // Truncate to fit budget
        const truncated = this.truncateToTokens(file, tokenBudget);
        finalContext.push(truncated);
        tokenBudget = 0;
      }
    }

    // 5. Build optimized context string
    const optimizedContext = this.buildContextString(prompt, finalContext);
    const optimizedTokens = this.counter.estimateTokens(optimizedContext);
    const savedTokens = rawTokens - optimizedTokens;

    return {
      optimizedContext,
      rawTokens,
      optimizedTokens,
      savedTokens,
      savedPercent: rawTokens > 0 ? (savedTokens / rawTokens) * 100 : 0,
      trimmedFiles,
      compressedFiles,
      piiDetected,
      piiWarnings,
    };
  }

  private compressFile(file: FileContext): FileContext {
    const lines = file.content.split('\n');
    const fileName = path.basename(file.filePath);

    // Extract function/class signatures only
    const signatures = lines
      .filter((line) => {
        const trimmed = line.trim();
        return (
          trimmed.startsWith('function ') ||
          trimmed.startsWith('class ') ||
          trimmed.startsWith('export ') ||
          trimmed.startsWith('const ') ||
          trimmed.startsWith('def ') ||
          trimmed.startsWith('async ') ||
          trimmed.startsWith('interface ') ||
          trimmed.startsWith('type ') ||
          trimmed.startsWith('// ') ||
          trimmed.startsWith('# ')
        );
      })
      .slice(0, 30);

    return {
      ...file,
      content: `// [COMPRESSED] ${fileName}\n${signatures.join('\n')}\n// ... (${lines.length} lines total)`,
    };
  }

  private truncateToTokens(file: FileContext, maxTokens: number): FileContext {
    const lines = file.content.split('\n');
    let result = '';
    let tokens = 0;

    for (const line of lines) {
      const lineTokens = this.counter.estimateTokens(line);
      if (tokens + lineTokens > maxTokens) break;
      result += line + '\n';
      tokens += lineTokens;
    }

    return { ...file, content: result + `\n// ... truncated (token limit reached)` };
  }

  private buildContextString(prompt: string, files: FileContext[]): string {
    if (files.length === 0) return prompt;

    const fileSection = files
      .map((f) => `### File: ${f.filePath}\n\`\`\`${f.language || ''}\n${f.content}\n\`\`\``)
      .join('\n\n');

    return `${fileSection}\n\n---\n\n${prompt}`;
  }

  private matchesPattern(filePath: string, pattern: string): boolean {
    if (pattern.includes('**')) {
      const regex = new RegExp(pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*'));
      return regex.test(filePath);
    }
    return filePath.includes(pattern) || path.basename(filePath) === pattern;
  }
}
