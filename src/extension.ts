import * as vscode from 'vscode';
import { TokenMiddleware } from './middleware/tokenMiddleware';
import { DashboardPanel } from './ui/dashboard';
import { SidebarProvider } from './ui/sidebar';
import { ConfigManager } from './config/configManager';

let middleware: TokenMiddleware;

export function activate(context: vscode.ExtensionContext) {
  console.log('TokenLens AI is now active');

  const configManager = new ConfigManager(context);
  middleware = new TokenMiddleware(configManager);

  // Sidebar
  const sidebarProvider = new SidebarProvider(context.extensionUri, middleware, configManager);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('tokenlens.sidebar', sidebarProvider)
  );

  // Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.openDashboard', () => {
      DashboardPanel.createOrShow(context.extensionUri, middleware);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.selectStack', async () => {
      const stacks = ['nextjs', 'fastapi', 'django', 'react-native', 'flutter', 'go-gin', 'rust-axum', 'custom'];
      const selected = await vscode.window.showQuickPick(stacks, {
        placeHolder: 'Select your project stack template',
      });
      if (selected) {
        await configManager.setStack(selected);
        await middleware.loadStackTemplate(selected);
        vscode.window.showInformationMessage(`TokenLens AI: Stack set to ${selected}`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.configureMCP', () => {
      DashboardPanel.createOrShow(context.extensionUri, middleware, 'mcp');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.sendRequest', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showWarningMessage('TokenLens AI: No active editor');
        return;
      }

      const prompt = editor.document.getText(editor.selection) || editor.document.getText();
      if (!prompt.trim()) {
        vscode.window.showWarningMessage('TokenLens AI: No text selected or file is empty');
        return;
      }

      try {
        const result = await middleware.processRequest({
          prompt,
          filePath: editor.document.fileName,
          language: editor.document.languageId,
        });

        DashboardPanel.createOrShow(context.extensionUri, middleware);
        DashboardPanel.updateResult(result);
      } catch (err: any) {
        vscode.window.showErrorMessage(`TokenLens AI Error: ${err.message}`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.showTokenUsage', () => {
      const usage = middleware.getSessionUsage();
      vscode.window.showInformationMessage(
        `TokenLens AI — Session: ${usage.totalTokens.toLocaleString()} tokens | $${usage.totalCost.toFixed(4)} | Saved: ${usage.savedPercent.toFixed(0)}%`
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tokenlens.clearSession', () => {
      middleware.clearSession();
      vscode.window.showInformationMessage('TokenLens AI: Session cleared');
    })
  );

  // Status bar
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'tokenlens.openDashboard';
  statusBar.text = '$(eye) TokenLens AI';
  statusBar.tooltip = 'Open TokenLens AI Dashboard';
  statusBar.show();
  context.subscriptions.push(statusBar);

  middleware.onUsageUpdate(() => {
    const usage = middleware.getSessionUsage();
    statusBar.text = `$(eye) ${(usage.totalTokens / 1000).toFixed(1)}k tokens | Saved ${usage.savedPercent.toFixed(0)}%`;
  });
}

export function deactivate() {
  console.log('TokenLens AI deactivated');
}
