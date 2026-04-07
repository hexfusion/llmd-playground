import { useState, useEffect, useCallback, useRef } from 'react';
import { TokenDisplay } from './TokenDisplay';
import { tokenize, listTokenizers } from '../../shared/api/tokenizer';
import type { TokenInfo, TokenizerInfo } from '../../shared/types/tokenizer';

export function TokenizerPanel() {
  const [text, setText] = useState('Hello, how are you doing today?');
  const [model, setModel] = useState('Qwen/Qwen2.5-7B-Instruct');
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [models, setModels] = useState<TokenizerInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [templatedText, setTemplatedText] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    listTokenizers().then(setModels).catch(console.error);
  }, []);

  const doTokenize = useCallback(
    async (inputText: string, inputModel: string, applyTemplate: boolean) => {
      if (!inputText.trim()) {
        setTokens([]);
        setTemplatedText(null);
        return;
      }
      setLoading(true);
      try {
        const result = await tokenize({
          text: inputText,
          model: inputModel,
          apply_chat_template: applyTemplate,
        });
        setTokens(result.tokens);
        setTemplatedText(result.templated_text);
      } catch (err) {
        console.error('Tokenization failed:', err);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      doTokenize(text, model, showTemplate);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [text, model, showTemplate, doTokenize]);

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Tokenizer</h2>
        <div className="flex items-center gap-3">
          {models.length > 1 && (
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="bg-slate-700 text-sm text-slate-200 rounded px-2 py-1 border border-slate-600"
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
              checked={showTemplate}
              onChange={(e) => setShowTemplate(e.target.checked)}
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
        rows={3}
        className="w-full bg-slate-800 text-slate-200 rounded-lg px-3 py-2 border border-slate-700 focus:border-blue-500 focus:outline-none resize-none font-mono text-sm"
      />

      {showTemplate && templatedText && (
        <div className="bg-slate-800/50 rounded-lg px-3 py-2 border border-slate-700/50">
          <div className="text-xs text-slate-500 mb-1">Chat template applied:</div>
          <pre className="text-xs text-slate-400 whitespace-pre-wrap font-mono overflow-x-auto">
            {templatedText}
          </pre>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto">
        <TokenDisplay tokens={tokens} />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{tokens.length} tokens</span>
        <span>{loading ? 'Tokenizing...' : model.split('/').pop()}</span>
      </div>
    </div>
  );
}
