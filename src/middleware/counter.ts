// Token counting utility — uses approximation for speed, tiktoken for accuracy
export class TokenCounter {
  // Approximation: ~4 chars per token (works well for English/code)
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  // More accurate estimation for code
  estimateCodeTokens(code: string): number {
    // Code tends to be more token-dense due to special chars
    const lines = code.split('\n').length;
    const chars = code.length;
    return Math.ceil((chars / 3.5) + lines * 0.5);
  }

  estimateMessagesTokens(messages: Array<{ role: string; content: string }>): number {
    return messages.reduce((total, msg) => {
      return total + this.estimateTokens(msg.content) + 4; // ~4 tokens per message overhead
    }, 3); // base overhead
  }

  // Cost calculation per 1M tokens (input/output)
  calculateCost(inputTokens: number, outputTokens: number, model: string): number {
    const pricing: Record<string, { input: number; output: number }> = {
      'claude-haiku-4-5-20251001': { input: 0.80,  output: 4.00  },
      'claude-sonnet-4-6':         { input: 3.00,  output: 15.00 },
      'claude-opus-4-6':           { input: 15.00, output: 75.00 },
      'gpt-4o-mini':               { input: 0.15,  output: 0.60  },
      'gpt-4o':                    { input: 2.50,  output: 10.00 },
      'default':                   { input: 3.00,  output: 15.00 },
    };

    const price = pricing[model] || pricing['default'];
    return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
  }
}
