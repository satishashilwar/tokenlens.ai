import axios from 'axios';
import { CompletionInput, CompletionOutput } from './anthropic';

export class OllamaProvider {
  private baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:11434') {
    this.baseUrl = baseUrl;
  }

  async complete(input: CompletionInput): Promise<CompletionOutput> {
    const response = await axios.post(`${this.baseUrl}/api/generate`, {
      model: input.model || 'llama3',
      prompt: `${input.systemPrompt || 'You are an expert AI coding assistant.'}\n\n${input.prompt}`,
      stream: false,
    });

    const text = response.data.response || '';
    const promptTokens = Math.ceil(input.prompt.length / 4);
    const responseTokens = Math.ceil(text.length / 4);

    return {
      response: text,
      inputTokens: promptTokens,
      outputTokens: responseTokens,
    };
  }

  async listModels(): Promise<string[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`);
      return response.data.models?.map((m: any) => m.name) || [];
    } catch {
      return [];
    }
  }
}
