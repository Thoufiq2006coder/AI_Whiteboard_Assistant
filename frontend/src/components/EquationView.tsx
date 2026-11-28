// EquationView – renders LaTeX with KaTeX; shows a safe fallback on parse errors
import { BlockMath } from 'react-katex';
import 'katex/dist/katex.min.css';

interface Props {
  latex: string;
}

export function EquationView({ latex }: Props) {
  const clean = latex.trim().replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '').trim();
  if (!clean) return null;
  try {
    return (
      <div className="py-2 overflow-x-auto text-sm">
        <BlockMath math={clean} />
      </div>
    );
  } catch {
    return (
      <p className="text-xs text-amber-700 italic py-1">
        Could not render this equation – please check the LaTeX syntax.
      </p>
    );
  }
}
