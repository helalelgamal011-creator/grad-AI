import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { renderMarkdown } from "../utils/markdown";

function ToolItem({ tool, index }) {
  const [open, setOpen] = useState(false);

  let summaryText = "";
  if (tool.name === "search_pdf") {
    const q = tool.args?.query || "";
    summaryText = `📄 بحث في ملف الـ PDF${q ? ` (${q})` : ""}`;
  } else if (tool.name === "search_docs") {
    const q = tool.args?.query || "";
    summaryText = `📚 بحث في الملفات وكتب الكلية${q ? ` (${q})` : ""}`;
  } else {
    const args = Object.values(tool.args || {}).join("، ");
    summaryText = `🔍 ${tool.name}${args ? ` (${args})` : ""}${tool.ok ? "" : " — فشل"}`;
  }

  return (
    <motion.div
      className={`tool-item ${tool.ok ? "" : "bad"} ${open ? "is-open" : ""}`}
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.24,
        delay: Math.min(index * 0.05, 0.25),
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <button
        type="button"
        className="tool-summary"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{summaryText}</span>
        <motion.span
          className="tool-chevron"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown size={14} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="tool-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <pre>{JSON.stringify(tool.result, null, 2)}</pre>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function BotBubble({ msg, onExplainPdfPage }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const plain = msg.content || "";
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  const isStreaming = msg.thinkingLabel === "بيكتب…";
  const isSearchingBooks = msg.thinkingLabel === "بيراجع الكتب…";

  // Deduplicate cited sources (book + page) from retrieval tools for readable chips under the answer,
  // and collect visual PDF pages for the 1-click "Explain diagram" shortcut.
  const sources = [];
  const seenSourceKeys = new Set();
  const visualPdfPages = [];
  const seenVisualKeys = new Set();
  for (const t of msg.tools || []) {
    if (t?.ok === false) continue;
    const results = t?.result?.results;
    if (!Array.isArray(results)) continue;
    const isRetrievalTool =
      t.name === "search_college" ||
      t.name === "search_docs" ||
      t.name === "search_pdf";
    for (const r of results) {
      if (isRetrievalTool && r?.book && r?.page != null) {
        const srcKey = `${r.book}#${r.page}`;
        if (!seenSourceKeys.has(srcKey)) {
          seenSourceKeys.add(srcKey);
          sources.push({ book: r.book, page: r.page });
        }
      }
      if (r?.docId && r?.hasVisuals && r?.page) {
        const key = `${r.docId}#${r.page}`;
        if (!seenVisualKeys.has(key)) {
          seenVisualKeys.add(key);
          visualPdfPages.push({ docId: r.docId, page: r.page, book: r.book });
        }
      }
    }
  }

  return (
    <motion.div
      className="msg-row bot"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {msg.tools && msg.tools.length > 0 && (
        <div className="tools-wrap">
          {msg.tools.map((t, idx) => (
            <ToolItem key={`${t.name}-${idx}`} tool={t} index={idx} />
          ))}
        </div>
      )}

      <div className={`bubble-bot ${isStreaming ? "is-streaming" : ""}`}>
        {msg.error ? (
          <div className="notice warn">
            <span>⚠️ {msg.error}</span>
          </div>
        ) : (
          <div
            className="bot-markdown"
            dir="auto"
            dangerouslySetInnerHTML={{
              __html: renderMarkdown(msg.content || ""),
            }}
          />
        )}

        {sources.length > 0 && !msg.error && (
          <div className="source-chips" aria-label="المصادر">
            <span className="source-chips-label">📚 المصادر:</span>
            {sources.map((src) => (
              <span
                key={`${src.book}#${src.page}`}
                className="source-chip"
                dir="ltr"
                title={`${src.book} — p.${src.page}`}
              >
                <span className="source-chip-book">{src.book}</span>
                <span className="source-chip-page">p.{src.page}</span>
              </span>
            ))}
          </div>
        )}

        <AnimatePresence mode="wait">
          {msg.thinkingLabel && (
            <motion.div
              key={msg.thinkingLabel}
              className={`think-wrap ${isSearchingBooks ? "is-searching" : ""}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <div className="think-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="think-label">{msg.thinkingLabel}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="msg-meta">
          <div className="meta-stats">{msg.stats || ""}</div>
          <div className="meta-actions">
            {onExplainPdfPage &&
              !msg.thinkingLabel &&
              visualPdfPages.slice(0, 2).map((vp) => (
                <motion.button
                  key={`${vp.docId}-${vp.page}`}
                  type="button"
                  className="meta-btn pdf-diagram-chip"
                  title={`شرح الرسمة في صفحة ${vp.page} من ${vp.book}`}
                  whileTap={{ scale: 0.93 }}
                  onClick={() => onExplainPdfPage(vp.docId, vp.page)}
                >
                  📊 شرح رسمة ص {vp.page}
                </motion.button>
              ))}
            <motion.button
              type="button"
              className={`meta-btn ${copied ? "copied" : ""}`}
              whileTap={{ scale: 0.93 }}
              onClick={handleCopy}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={copied ? "done" : "copy"}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.14 }}
                >
                  {copied ? "✓ تم" : "📋 نسخ"}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function ChatMessages({ messages, onExplainPdfPage }) {
  return (
    <>
      {messages.map((msg) =>
        msg.role === "user" ? (
          <motion.div
            key={msg.id}
            className="msg-row user"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {msg.attachment && (
              <div className="msg-attach-label">📎 {msg.attachment}</div>
            )}
            <div className="bubble-user msg" dir="auto">{msg.content}</div>
          </motion.div>
        ) : (
          <BotBubble key={msg.id} msg={msg} onExplainPdfPage={onExplainPdfPage} />
        )
      )}
    </>
  );
}
