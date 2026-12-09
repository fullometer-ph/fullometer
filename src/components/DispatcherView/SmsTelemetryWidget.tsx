import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { MessageSquare, Send, CheckCircle2, AlertCircle, Smartphone, Radio } from 'lucide-react';

export const SmsTelemetryWidget: React.FC = () => {
  const { smsMessages, sendSmsCommand } = useApp();
  const [inputText, setInputText] = useState('PUNO BW02-042');
  const [phoneNumber, setPhoneNumber] = useState('+639189876543');
  const [lastFeedback, setLastFeedback] = useState<{ success: boolean; message: string } | null>(
    null
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const res = sendSmsCommand(inputText, phoneNumber);
    setLastFeedback(res);
    setTimeout(() => setLastFeedback(null), 4000);
  };

  const sampleShortcodes = [
    'PUNO BW02-042',
    'KALAHATI BW02-107',
    'MALUWAG BW05-214',
    'PUNO BAY 2',
  ];

  return (
    <div className="bg-cyan-950 text-white rounded-2xl border border-cyan-800 p-4 sm:p-5 shadow-lg flex flex-col justify-between">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-cyan-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-cyan-600/25 text-cyan-300 flex items-center justify-center border border-cyan-500/30 shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-white flex flex-wrap items-center gap-1.5">
                <span>SMS Telemetry Feed</span>
                <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200 text-[10px] font-mono border border-cyan-500/30 shrink-0">
                  22565 SHORTCODE
                </span>
              </h3>
              <p className="text-[10px] text-cyan-200/80">
                Low-connectivity offline driver reporting gateway
              </p>
            </div>
          </div>

          <span className="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800 shrink-0">
            <Radio className="w-3 h-3 animate-pulse" /> Live
          </span>
        </div>

        {/* Live SMS Feed List */}
        <div className="my-3 space-y-2 max-h-48 overflow-y-auto no-scrollbar pr-1">
          {smsMessages.slice(0, 6).map((msg) => (
            <div
              key={msg.id}
              className={`p-2.5 rounded-xl text-xs border transition ${
                msg.is_success
                  ? 'bg-cyan-900/70 border-cyan-800 text-cyan-50'
                  : 'bg-red-950/40 border-red-800/60 text-red-200'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-cyan-200/75 mb-1">
                <span className="font-mono">{msg.phone}</span>
                <span>
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <p className="font-mono font-bold text-white tracking-wide">"{msg.raw_text}"</p>
                {msg.is_success ? (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold bg-emerald-900/40 px-1.5 py-0.5 rounded-sm">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Parsed: {msg.parsed_status}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] text-red-400 font-bold">
                    <AlertCircle className="w-3 h-3" />
                    <span>Failed</span>
                  </span>
                )}
              </div>

              {msg.error_reason && (
                <p className="text-[10px] text-red-400 mt-1">{msg.error_reason}</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive SMS Simulator Box */}
      <div className="pt-3 border-t border-cyan-800/80">
        <p className="text-[11px] font-bold text-cyan-200/80 uppercase tracking-wider mb-2">
          Test Live Driver SMS Shortcode:
        </p>

        {/* Quick chip presets */}
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {sampleShortcodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setInputText(code)}
              className="text-[10px] font-mono px-2 py-1 rounded-md bg-cyan-900 hover:bg-cyan-800 text-cyan-100 border border-cyan-700 cursor-pointer"
            >
              {code}
            </button>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="e.g. PUNO UV-042 or KALAHATI BAY 1"
            className="flex-1 min-w-0 bg-cyan-900/80 border border-cyan-700 rounded-xl px-3 py-2.5 min-h-[44px] text-xs font-mono text-white placeholder:text-cyan-300/60 focus:outline-none focus:ring-1 focus:ring-cyan-400"
          />
          <button
            type="submit"
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px] shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>

        {lastFeedback && (
          <p
            className={`text-[11px] mt-2 font-semibold ${
              lastFeedback.success ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {lastFeedback.message}
          </p>
        )}
      </div>
    </div>
  );
};
