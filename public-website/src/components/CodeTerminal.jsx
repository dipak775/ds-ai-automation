import { useEffect, useState } from 'react';

// A small "live editor" for the hero: it types a few lines of Python once, then keeps a blinking cursor.
// It is decorative, so assistive tech gets one short description instead of every keystroke.
const LINES = [
  [['# Day 1 at DS Computer Institute', 'c']],
  [['student', 'n'], [' = ', 'o'], ['"you"', 's']],
  [['for', 'k'], [' day ', 'n'], ['in', 'k'], [' range', 'f'], ['(1, 91):', 'n']],
  [['    practice', 'f'], ['(student)', 'n']],
  [['print', 'f'], ['(', 'n'], ['"Ready for work"', 's'], [')', 'n']],
];
const TOTAL = LINES.reduce((sum, line) => sum + line.reduce((n, [text]) => n + text.length, 0) + 1, 0);

function render(count) {
  let left = count;
  const out = [];
  LINES.forEach((line, lineIndex) => {
    line.forEach(([text, kind], segmentIndex) => {
      if (left <= 0) return;
      const shown = text.slice(0, left);
      left -= text.length;
      out.push(<span key={`${lineIndex}-${segmentIndex}`} className={kind}>{shown}</span>);
    });
    if (left > 0) {
      out.push('\n');
      left -= 1;
    }
  });
  return out;
}

export default function CodeTerminal() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setCount(TOTAL);
      return undefined;
    }
    const timer = window.setInterval(() => {
      setCount((current) => {
        if (current >= TOTAL) {
          window.clearInterval(timer);
          return current;
        }
        return current + 1;
      });
    }, 55);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="code-terminal" role="img" aria-label="Example of a Python program being typed in a code editor">
      <div className="code-terminal-bar" aria-hidden="true"><b /><b /><b /><span>first_program.py</span></div>
      <pre aria-hidden="true">{render(count)}<span className="code-cursor" />{count >= TOTAL ? <span className="o">&gt; Ready for work</span> : null}</pre>
    </div>
  );
}
