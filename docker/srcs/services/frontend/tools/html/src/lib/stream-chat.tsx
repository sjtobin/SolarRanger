const RAW_CHAT_URL = process.env.NEXT_PUBLIC_CHAT_API_URL || '/api/chat';

const normalizeChatUrl = (raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return new URL(trimmed).pathname || '/api/chat';
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash === '/chat' ? '/api/chat' : withSlash;
};

const CHAT_URL = normalizeChatUrl(RAW_CHAT_URL);

/**
 * Stream chat response from the backend via Server-Sent Events.
 * Supports AbortSignal for cancellation.
 */
export async function* streamChat(
  message: string,
  sessionId?: string,
  userId?: string,
  signal?: AbortSignal,
  currentPage?: string,
): AsyncGenerator<string> {
  const response = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, session_id: sessionId, user_id: userId, current_page: currentPage }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Chat request failed (HTTP ${response.status})`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('No response body');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete SSE lines
      const lines = buffer.split('\n');
      buffer = lines.pop() || ''; // keep the last (potentially incomplete) line

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const data = JSON.parse(line.slice(6));
          if (data.done) return;
          if (data.error) throw new Error(data.error);
          if (data.token) yield data.token;
        } catch (parseErr) {
          // Skip non-JSON lines (e.g. empty keep-alive)
          if (parseErr instanceof SyntaxError) continue;
          throw parseErr;
        }
      }
    }

    // Flush remaining buffer
    if (buffer.startsWith('data: ')) {
      try {
        const data = JSON.parse(buffer.slice(6));
        if (data.token) yield data.token;
      } catch {
        // ignore
      }
    }
  } finally {
    reader.releaseLock();
  }
}
