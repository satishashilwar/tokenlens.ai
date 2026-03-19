import { TASK_TYPES, TaskType } from '../config/defaults';

const TASK_PATTERNS: Record<TaskType, RegExp[]> = {
  completion: [/complete|autocomplete|finish|continue writing/i],
  bugfix: [/fix|bug|error|exception|crash|broken|not working|issue|debug|TypeError|undefined|null/i],
  review: [/review|check|audit|look at|assess|evaluate|feedback/i],
  architecture: [/architect|design|structure|plan|approach|strategy|system design|how should|best way to/i],
  documentation: [/document|docs|readme|comment|jsdoc|docstring|explain this to|write docs/i],
  refactor: [/refactor|clean up|improve|restructure|rename|simplify|optimize code/i],
  test: [/test|spec|unit test|jest|pytest|vitest|coverage|assert/i],
  explain: [/explain|what does|how does|walk me through|understand|what is this/i],
  general: [],
};

export class TaskClassifier {
  classify(prompt: string, filePath?: string): TaskType {
    const lower = prompt.toLowerCase();

    for (const [taskType, patterns] of Object.entries(TASK_PATTERNS)) {
      if (taskType === TASK_TYPES.GENERAL) continue;
      if (patterns.some((p) => p.test(lower))) {
        return taskType as TaskType;
      }
    }

    // Fallback: infer from file context
    if (filePath) {
      if (filePath.includes('.test.') || filePath.includes('.spec.')) return TASK_TYPES.TEST_GENERATION;
      if (filePath.includes('README') || filePath.endsWith('.md')) return TASK_TYPES.DOCUMENTATION;
    }

    return TASK_TYPES.GENERAL;
  }

  getConfidence(prompt: string, taskType: TaskType): number {
    const patterns = TASK_PATTERNS[taskType];
    if (!patterns || patterns.length === 0) return 0.5;
    const matches = patterns.filter((p) => p.test(prompt)).length;
    return Math.min(1, matches / patterns.length + 0.3);
  }
}
