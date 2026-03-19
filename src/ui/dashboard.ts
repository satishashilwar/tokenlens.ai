import * as vscode from 'vscode';
import { TokenMiddleware, RequestResult } from '../middleware/tokenMiddleware';

export class DashboardPanel {
  public static currentPanel: DashboardPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _middleware: TokenMiddleware;
  private _lastResult: RequestResult | undefined;
  private _activeTab: string;

  public static createOrShow(extensionUri: vscode.Uri, middleware: TokenMiddleware, tab: string = 'dashboard') {
    const column = vscode.window.activeTextEditor
      ? vscode.ViewColumn.Beside
      : vscode.ViewColumn.One;

    if (DashboardPanel.currentPanel) {
      DashboardPanel.currentPanel._panel.reveal(column);
      DashboardPanel.currentPanel._activeTab = tab;
      DashboardPanel.currentPanel._update();
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'tokenlensAI',
      'TokenLens AI',
      column,
      { enableScripts: true, retainContextWhenHidden: true }
    );

    DashboardPanel.currentPanel = new DashboardPanel(panel, extensionUri, middleware, tab);
  }

  public static updateResult(result: RequestResult) {
    if (DashboardPanel.currentPanel) {
      DashboardPanel.currentPanel._lastResult = result;
      DashboardPanel.currentPanel._update();
    }
  }

  private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, middleware: TokenMiddleware, tab: string) {
    this._panel = panel;
    this._extensionUri = extensionUri;
    this._middleware = middleware;
    this._activeTab = tab;
    this._update();

    this._panel.onDidDispose(() => { DashboardPanel.currentPanel = undefined; });
    this._panel.webview.onDidReceiveMessage((message) => this._handleMessage(message));
    middleware.onUsageUpdate(() => this._update());
  }

  private _handleMessage(message: any) {
    switch (message.command) {
      case 'clearSession':
        this._middleware.clearSession();
        break;
      case 'openSettings':
        vscode.commands.executeCommand('workbench.action.openSettings', 'tokenlens');
        break;
      case 'selectStack':
        vscode.commands.executeCommand('tokenlens.selectStack');
        break;
    }
  }

  private _update() {
    const usage = this._middleware.getSessionUsage();
    this._panel.webview.html = this._getHtml(usage, this._lastResult);
  }

  private _getHtml(usage: any, result?: RequestResult): string {
    const savedBar = Math.min(100, Math.round(usage.savedPercent));
    const usageBar = usage.totalTokens > 0 ? Math.min(100, Math.round((usage.totalTokens / 500000) * 100)) : 0;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>TokenLens AI</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: var(--vscode-font-family); background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); padding: 16px; font-size: 13px; }
    h1 { font-size: 18px; font-weight: 600; margin-bottom: 4px; color: var(--vscode-textLink-foreground); }
    .subtitle { font-size: 11px; color: var(--vscode-descriptionForeground); margin-bottom: 16px; }
    .card { background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-editorWidget-border); border-radius: 6px; padding: 14px; margin-bottom: 12px; }
    .card-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--vscode-descriptionForeground); margin-bottom: 10px; }
    .stat-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    .stat-label { color: var(--vscode-descriptionForeground); }
    .stat-value { font-weight: 600; font-variant-numeric: tabular-nums; }
    .stat-value.green { color: #4ec9b0; }
    .stat-value.yellow { color: #dcdcaa; }
    .stat-value.blue { color: var(--vscode-textLink-foreground); }
    .progress-bar { height: 6px; background: var(--vscode-progressBar-background); border-radius: 3px; margin: 4px 0 10px; overflow: hidden; }
    .progress-fill { height: 100%; border-radius: 3px; transition: width 0.3s; }
    .progress-fill.green { background: #4ec9b0; }
    .progress-fill.blue { background: var(--vscode-textLink-foreground); }
    .progress-fill.orange { background: #ce9178; }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 11px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); margin-right: 4px; }
    .trim-list { font-size: 11px; color: var(--vscode-descriptionForeground); }
    .trim-list li { margin-bottom: 3px; list-style: none; padding-left: 12px; position: relative; }
    .trim-list li::before { content: "—"; position: absolute; left: 0; }
    .response-box { background: var(--vscode-editor-background); border: 1px solid var(--vscode-editorWidget-border); border-radius: 4px; padding: 10px; font-family: var(--vscode-editor-font-family); font-size: 12px; white-space: pre-wrap; max-height: 300px; overflow-y: auto; margin-top: 8px; }
    .btn { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-right: 6px; margin-top: 8px; }
    .btn:hover { background: var(--vscode-button-hoverBackground); }
    .btn.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
    .pii-warning { background: #5a1d1d; border: 1px solid #be1100; border-radius: 4px; padding: 8px 12px; margin-bottom: 8px; font-size: 12px; color: #f14c4c; }
    .empty-state { text-align: center; padding: 32px; color: var(--vscode-descriptionForeground); }
    .empty-state .icon { font-size: 32px; margin-bottom: 8px; }
  </style>
</head>
<body>
  <h1>👁 TokenLens AI</h1>
  <p class="subtitle">Intelligent token middleware for AI developers</p>

  <!-- Session Stats -->
  <div class="card">
    <div class="card-title">Session Usage</div>
    <div class="stat-row">
      <span class="stat-label">Total Tokens</span>
      <span class="stat-value blue">${usage.totalTokens.toLocaleString()}</span>
    </div>
    <div class="progress-bar"><div class="progress-fill blue" style="width:${usageBar}%"></div></div>

    <div class="stat-row">
      <span class="stat-label">Tokens Saved</span>
      <span class="stat-value green">${usage.savedTokens.toLocaleString()} (${savedBar}%)</span>
    </div>
    <div class="progress-bar"><div class="progress-fill green" style="width:${savedBar}%"></div></div>

    <div class="stat-row">
      <span class="stat-label">Total Cost</span>
      <span class="stat-value yellow">$${usage.totalCost.toFixed(4)}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Requests</span>
      <span class="stat-value">${usage.requestCount}</span>
    </div>
  </div>

  <!-- Last Request -->
  ${result ? `
  <div class="card">
    <div class="card-title">Last Request</div>
    ${result.optimization.piiDetected ? `<div class="pii-warning">⚠️ PII detected in context — review before sharing</div>` : ''}
    <div class="stat-row">
      <span class="stat-label">Task Type</span>
      <span class="tag">${result.taskType}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Model Used</span>
      <span class="stat-value">${result.routeDecision.model}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Raw Context</span>
      <span class="stat-value">${result.optimization.rawTokens.toLocaleString()} tokens</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">After Optimize</span>
      <span class="stat-value green">${result.optimization.optimizedTokens.toLocaleString()} tokens</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Saved</span>
      <span class="stat-value green">${result.optimization.savedPercent.toFixed(0)}%</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Cost</span>
      <span class="stat-value yellow">$${result.cost.toFixed(5)}</span>
    </div>
    <div class="stat-row">
      <span class="stat-label">Duration</span>
      <span class="stat-value">${result.durationMs}ms</span>
    </div>
    <div style="margin-top:8px; font-size:11px; color:var(--vscode-descriptionForeground);">
      Route reason: ${result.routeDecision.reason}
    </div>
    ${result.optimization.trimmedFiles.length > 0 ? `
    <div style="margin-top:10px;">
      <div class="card-title">Trimmed Files (${result.optimization.trimmedFiles.length})</div>
      <ul class="trim-list">
        ${result.optimization.trimmedFiles.slice(0, 5).map(f => `<li>${f}</li>`).join('')}
        ${result.optimization.trimmedFiles.length > 5 ? `<li>+${result.optimization.trimmedFiles.length - 5} more</li>` : ''}
      </ul>
    </div>` : ''}
    ${result.response ? `
    <div style="margin-top:10px;">
      <div class="card-title">Response</div>
      <div class="response-box">${result.response.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
    </div>` : ''}
  </div>
  ` : `
  <div class="card">
    <div class="empty-state">
      <div class="icon">👁</div>
      <div>No requests yet</div>
      <div style="font-size:11px; margin-top:4px;">Select code and run "TokenLens AI: Send Optimized Request"</div>
    </div>
  </div>
  `}

  <!-- Actions -->
  <div>
    <button class="btn" onclick="sendMessage('clearSession')">Clear Session</button>
    <button class="btn secondary" onclick="sendMessage('openSettings')">Settings</button>
    <button class="btn secondary" onclick="sendMessage('selectStack')">Change Stack</button>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    function sendMessage(command) { vscode.postMessage({ command }); }
  </script>
</body>
</html>`;
  }
}
