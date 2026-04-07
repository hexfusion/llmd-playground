import { useEffect, useCallback, useRef } from 'react';
import { TokenDisplay } from './TokenDisplay';
import { tokenize, listTokenizers } from '../../shared/api/tokenizer';
import { usePromptStore } from '../../shared/stores/promptStore';
import { useState } from 'react';
import type { TokenizerInfo } from '../../shared/types/tokenizer';

export function TokenizerPanel() {
  const { text, model, chatTemplate, tokens, tokenCount, templatedText } = usePromptStore();
  const { setText, setModel, setChatTemplate, setTokens } = usePromptStore();

  const [models, setModels] = useState<TokenizerInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    listTokenizers().then(setModels).catch(console.error);
  }, []);

  const doTokenize = useCallback(
    async (inputText: string, inputModel: string, applyTemplate: boolean) => {
      if (!inputText.trim()) {
        setTokens([], null);
        return;
      }
      setLoading(true);
      try {
        const result = await tokenize({
          text: inputText,
          model: inputModel,
          apply_chat_template: applyTemplate,
        });
        setTokens(result.tokens, result.templated_text);
      } catch (err) {
        console.error('Tokenization failed:', err);
      } finally {
        setLoading(false);
      }
    },
    [setTokens],
  );

  // Re-tokenize when inputs change
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      doTokenize(text, model, chatTemplate);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [text, model, chatTemplate, doTokenize]);

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Tokenizer</h2>
        <div className="flex items-center gap-3">
          {models.length > 1 && (
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="bg-slate-700 text-xs text-slate-200 rounded px-2 py-0.5 border border-slate-600"
            >
              {models.map((m) => (
                <option key={m.model_id} value={m.model_id}>
                  {m.model_id.split('/').pop()}
                </option>
              ))}
            </select>
          )}
          <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={chatTemplate}
              onChange={(e) => setChatTemplate(e.target.checked)}
              className="rounded bg-slate-700 border-slate-600"
            />
            Chat template
          </label>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type text to tokenize..."
        rows={2}
        className="w-full bg-slate-800 text-slate-200 rounded-lg px-3 py-2 border border-slate-700 focus:border-blue-500 focus:outline-none resize-none font-mono text-sm"
      />

      <div className="flex-1 min-h-0 overflow-y-auto">
        <TokenDisplay tokens={tokens} />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <div className="flex gap-3">
          <span>{tokenCount} tokens</span>
          <span className="text-slate-600">|</span>
          <span>
            {Math.ceil(tokenCount / 16)} blocks
            <span className="text-slate-600"> x 896 KB = </span>
            <span className="text-slate-400">{(Math.ceil(tokenCount / 16) * 0.875).toFixed(1)} MB</span>
          </span>
        </div>
        <span>{loading ? 'Tokenizing...' : model.split('/').pop()}</span>
      </div>

      {chatTemplate && templatedText && (
        <details className="text-xs">
          <summary className="text-slate-500 cursor-pointer hover:text-slate-400">Chat template applied</summary>
          <pre className="mt-1 text-slate-400 whitespace-pre-wrap font-mono overflow-x-auto bg-slate-800/50 rounded px-2 py-1 border border-slate-700/50 max-h-24 overflow-y-auto">
            {templatedText}
          </pre>
        </details>
      )}
    </div>
  );
}
