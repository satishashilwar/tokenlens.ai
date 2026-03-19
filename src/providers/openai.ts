import OpenAI from 'openai';
import { CompletionInput, CompletionOutput } from './anthropic';

export class OpenAIProvider {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey });
  }

  async complete(input: CompletionInput): Promise<CompletionOutput> {
    const response = await this.client.chat.completions.create({
      model: input.model,
      max_tokens: 4096,
      messages: [
        {
          role: 'system',
          content: input.systemPrompt || 'You are an expert AI coding assistant. Be concise and accurate.',
        },
        { role: 'user', content: input.prompt },
      ],
    });

    const choice = response.choices[0];
    return {
      response: choice.message.content || '',
      inputTokens: response.usage?.prompt_tokens || 0,
      outputTokens: response.usage?.completion_tokens || 0,
    };
  }
}
