/**
 * AI エージェントが止まったときに、依頼主が次にすることを日本語で伝える。
 * AI から届いた元の文は、末尾にそのまま残す。
 */
export type AgentErrorKind = 'login' | 'limit' | 'network' | 'other';

const AGENT_NAMES: Record<string, string> = { claude: 'Claude', codex: 'ChatGPT（Codex）' };

export function classifyAgentError(raw: string, hint?: string): AgentErrorKind {
  if (hint === 'authentication_failed' || hint === 'billing_error') return 'login';
  if (hint === 'rate_limit') return 'limit';
  if (/not logged in|please run \/login|401|unauthori[sz]ed|authentication|auth login|sign in|login required|missing bearer/i.test(raw)) return 'login';
  if (/usage limit|rate limit|429|limit reached|hit your limit|quota|too many requests|try again (at|in)/i.test(raw)) return 'limit';
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|network|fetch failed|getaddrinfo|offline/i.test(raw)) return 'network';
  return 'other';
}

export function explainAgentError(cli: string, raw: string, hint?: string): string {
  const name = AGENT_NAMES[cli] ?? 'AI';
  // 括弧で終わる名前の後には空白を入れない
  const nm = name.endsWith('）') ? name : `${name} `;
  const kind = classifyAgentError(raw, hint);
  const body = {
    login:
      cli === 'claude'
        ? `${nm}にログインできていないため、作業を始められませんでした。\n\n次の順でログインしてから、もう一度送ってください。\n1. ターミナルを開き、claude と入力して Enter を押します。\n2. 表示に従って、ブラウザでログインします。\n3. この画面に戻り、同じ依頼をもう一度送ります。\n\nログインの状態は、歯車のボタン（設定）の「AI エージェント」で確かめられます。`
        : `${nm}にログインできていないため、作業を始められませんでした。\n\n歯車のボタン（設定）の「AI エージェント」で、${nm}の「ログイン」を押してください。ブラウザでログインが済んだら、この画面に戻り、同じ依頼をもう一度送ります。`,
    limit: `ご契約のプランで使える量の上限に達したため、作業が止まりました。時間をおくと使えるようになります。下の知らせに再開の時刻があれば、その後に同じ依頼をもう一度送ってください。`,
    network: `インターネットにつながらないため、作業が止まりました。接続を確かめてから、同じ依頼をもう一度送ってください。`,
    other: `作業の途中で問題が起きて止まりました。同じ依頼をもう一度送ってください。何度も止まるときは、Aldustry のフォルダにある TROUBLESHOOTING.txt を見てください。`,
  }[kind];
  const detail = raw.trim();
  return detail ? `${body}\n\n${nm}からの知らせ：${detail}` : body;
}

/** 依頼主が止めたときにチャットに残す一言 */
export const STOPPED_MESSAGE = '作業を止めました。続けるときは、頼みたいことをもう一度送ってください。';
