import { useEffect, useState } from 'react';
import { view } from '@forge/bridge';
import Board from './Board';
import Panel from './Panel';
import Macro from './Macro';

export default function App() {
  const [mod, setMod] = useState<string | null>(null);
  useEffect(() => {
    view.getContext().then((c: { moduleKey?: string }) => setMod(c.moduleKey ?? 'carbon-close-board')).catch(() => setMod('carbon-close-board'));
  }, []);
  if (!mod) return <div className="pad muted">Loading…</div>;
  if (mod === 'carbon-close-figure' || mod === 'carbon-close-context') return <Panel />;
  if (mod === 'carbon-close-report') return <Macro />;
  return <Board />;
}
