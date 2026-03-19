import Anthropic from '@anthropic-ai/sdk';

export interface CompletionInput {
  prompt: string;
  model: string;
  enableCaching?: boolean;
  systemPrompt?: string;
}

export interface CompletionOutput {
  response: string;
  inputTokens: number;
  outputTokens: number;
}

export class AnthropicProvider {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async complete(input: CompletionInput): Promise<CompletionOutput> {
    const systemContent: any[] = [
      {
        type: 'text',
        text: input.systemPrompt || 'You are an expert AI coding assistant. Be concise and accurate.',
        ...(input.enableCaching ? { cache_control: { type: 'ephemeral' } } : {}),
      },
    ];

    const response = await this.client.messages.create({
      model: input.model,
      max_tokens: 4096,
      system: systemContent,
      messages: [{ role: 'user', content: input.prompt }],
    });

    const text = response.content
      .filter((b) => b.type === 'text')
      .map((b: any) => b.text)
      .join('');

    return {
      response: text,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  }
}
