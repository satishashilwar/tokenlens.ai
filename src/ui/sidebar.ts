import * as vscode from 'vscode';
import { TokenMiddleware } from '../middleware/tokenMiddleware';
import { ConfigManager } from '../config/configManager';

export class SidebarProvider implements vscode.WebviewViewProvider {
  private _view?: vscode.WebviewView;

  constructor(
    private readonly _extensionUri: vscode.Uri,
    private readonly _middleware: TokenMiddleware,
    private readonly _configManager: ConfigManager
  ) {
    _middleware.onUsageUpdate(() => this._refresh());
  }

  resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    this._refresh();

    webviewView.webview.onDidReceiveMessage((message) => {
      switch (message.command) {
        case 'openDashboard':
          vscode.commands.executeCommand('tokenlens.openDashboard');
          break;
        case 'sendRequest':
          vscode.commands.executeCommand('tokenlens.sendRequest');
          break;
        case 'selectStack':
          vscode.commands.executeCommand('tokenlens.selectStack');
          break;
        case 'configureMCP':
          vscode.commands.executeCommand('tokenlens.configureMCP');
          break;
      }
    });
  }

  private _refresh() {
    if (!this._view) return;
    const usage = this._middleware.getSessionUsage();
    const config = this._configManager.get();
    this._view.webview.html = this._getHtml(usage, config);
  }

  private _getHtml(usage: any, config: any): string {
    const savedBar = Math.min(100, Math.round(usage.savedPercent));

    return `<!DOCTYPE html>
<html>
<head>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: var(--vscode-font-family); background: var(--vscode-sideBar-background); color: var(--vscode-sideBar-foreground); padding: 12px; font-size: 12px; }
    .section { margin-bottom: 14px; }
    .section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--vscode-descriptionForeground); margin-bottom: 6px; }
    .stat { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .val { font-weight: 600; }
    .val.green { color: #4ec9b0; }
    .val.yellow { color: #dcdcaa; }
    .val.blue { color: var(--vscode-textLink-foreground); }
    .bar { height: 4px; background: var(--vscode-progressBar-background); border-radius: 2px; margin: 2px 0 8px; }
    .bar-fill { height: 100%; border-radius: 2px; background: #4ec9b0; }
    .btn { width: 100%; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; padding: 6px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-bottom: 4px; text-align: left; }
    .btn:hover { background: var(--vscode-button-hoverBackground); }
    .btn.secondary { background: transparent; color: var(--vscode-textLink-foreground); padding: 4px 0; }
    .provider { font-size: 11px; color: var(--vscode-descriptionForeground); }
    .badge { display: inline-block; padding: 1px 6px; border-radius: 8px; font-size: 10px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }
  </style>
</head>
<body>
  <div class="section">
    <div class="section-title">Session</div>
    <div class="stat"><span>Tokens</span><span class="val blue">${usage.totalTokens.toLocaleString()}</span></div>
    <div class="stat"><span>Saved</span><span class="val green">${savedBar}%</span></div>
    <div class="bar"><div class="bar-fill" style="width:${savedBar}%"></div></div>
    <div class="stat"><span>Cost</span><span class="val yellow">$${usage.totalCost.toFixed(4)}</span></div>
    <div class="stat"><span>Requests</span><span class="val">${usage.requestCount}</span></div>
  </div>

  <div class="section">
    <div class="section-title">Config</div>
    <div class="stat"><span>Provider</span><span class="badge">${config.defaultProvider}</span></div>
    <div class="stat"><span>Stack</span><span class="badge">${config.stackTemplate}</span></div>
    <div class="stat"><span>Max Tokens</span><span class="val">${config.maxContextTokens.toLocaleString()}</span></div>
  </div>

  <div class="section">
    <div class="section-title">Actions</div>
    <button class="btn" onclick="msg('sendRequest')">⚡ Send Optimized Request</button>
    <button class="btn" onclick="msg('openDashboard')">👁 Open Dashboard</button>
    <button class="btn secondary" onclick="msg('selectStack')">📦 Change Stack Template</button>
    <button class="btn secondary" onclick="msg('configureMCP')">🔌 Configure MCP Servers</button>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    function msg(command) { vscode.postMessage({ command }); }
  </script>
</body>
</html>`;
  }
}
