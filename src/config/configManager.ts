import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export interface TokenLensConfig {
  anthropicApiKey: string;
  openaiApiKey: string;
  ollamaBaseUrl: string;
  defaultProvider: 'anthropic' | 'openai' | 'ollama';
  dailyTokenLimit: number;
  alertThreshold: number;
  stackTemplate: string;
  enablePIIDetection: boolean;
  enablePromptCaching: boolean;
  maxContextTokens: number;
  mcp: Record<string, MCPConfig>;
}

export interface MCPConfig {
  enabled: boolean;
  [key: string]: any;
}

export class ConfigManager {
  private context: vscode.ExtensionContext;
  private projectConfigPath: string | undefined;

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
    this.initProjectConfig();
  }

  private initProjectConfig() {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (workspaceFolders && workspaceFolders.length > 0) {
      this.projectConfigPath = path.join(workspaceFolders[0].uri.fsPath, '.tokenlens', 'config.json');
    }
  }

  get(): TokenLensConfig {
    const vsConfig = vscode.workspace.getConfiguration('tokenlens');
    const projectConfig = this.loadProjectConfig();

    return {
      anthropicApiKey: process.env.ANTHROPIC_API_KEY || vsConfig.get('anthropicApiKey', ''),
      openaiApiKey: process.env.OPENAI_API_KEY || vsConfig.get('openaiApiKey', ''),
      ollamaBaseUrl: vsConfig.get('ollamaBaseUrl', 'http://localhost:11434'),
      defaultProvider: vsConfig.get('defaultProvider', 'anthropic'),
      dailyTokenLimit: vsConfig.get('dailyTokenLimit', 500000),
      alertThreshold: vsConfig.get('alertThreshold', 0.8),
      stackTemplate: projectConfig?.stack || vsConfig.get('stackTemplate', 'custom'),
      enablePIIDetection: vsConfig.get('enablePIIDetection', true),
      enablePromptCaching: vsConfig.get('enablePromptCaching', true),
      maxContextTokens: vsConfig.get('maxContextTokens', 20000),
      mcp: projectConfig?.mcp || {},
    };
  }

  private loadProjectConfig(): any {
    if (!this.projectConfigPath) return null;
    try {
      if (fs.existsSync(this.projectConfigPath)) {
        return JSON.parse(fs.readFileSync(this.projectConfigPath, 'utf-8'));
      }
    } catch {}
    return null;
  }

  async setStack(stack: string) {
    await vscode.workspace.getConfiguration('tokenlens').update('stackTemplate', stack, vscode.ConfigurationTarget.Workspace);
  }

  async saveMCPConfig(name: string, config: MCPConfig) {
    if (!this.projectConfigPath) return;

    const dir = path.dirname(this.projectConfigPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const existing = this.loadProjectConfig() || {};
    existing.mcp = existing.mcp || {};
    existing.mcp[name] = config;

    fs.writeFileSync(this.projectConfigPath, JSON.stringify(existing, null, 2));
  }
}
