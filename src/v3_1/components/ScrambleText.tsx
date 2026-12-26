import React, { useEffect, useRef, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-*#@';

export const ScrambleText: React.FC<{ text: string; active?: boolean }> = ({
  text,
  active = false,
}) => {
  const [display, setDisplay] = useState(text);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setDisplay(text);
  }, [text]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const trigger = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    let locked = 0;
    const step = () => {
      let out = '';
      for (let i = 0; i < text.length; i++) {
        if (i < locked || text[i] === ' ') {
          out += text[i];
        } else {
          out += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setDisplay(out);
      if (locked < text.length) {
        locked += 1;
        timerRef.current = window.setTimeout(step, 42);
      }
    };
    step();
  };

  useEffect(() => {
    if (active) trigger();
  }, [active]);

  return (
    <span onMouseEnter={trigger} style={{ display: 'inline-block', whiteSpace: 'pre' }}>
      {display}
    </span>
  );
};
