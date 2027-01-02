'use client';

import { useId, useState, type ReactNode } from 'react';

interface Tab {
  label: string;
  content: ReactNode;
}

export default function Tabs({ tabs }: { tabs: Tab[] }) {
  const id = useId();
  const [active, setActive] = useState(0);

  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map(({ label }, i) => (
          <button
            key={i}
            role="tab"
            id={`${id}-${i}`}
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            onClick={() => setActive(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="stack" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${active}`} key={active}>
        {tabs[active].content}
      </div>
    </>
  );
}
