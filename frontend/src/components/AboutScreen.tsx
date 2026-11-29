// AboutScreen – plain-language explanation of BoardWise AI's design principles (no course codes)
import { ShieldCheck, UserCheck, AlertTriangle, HelpCircle, Sparkles, Compass } from 'lucide-react';

const PRINCIPLES = [
  {
    icon: Compass,
    title: 'Setting Expectations',
    desc: 'Before you upload, the app shows what it reads well (clear marker text, equations, diagrams) and where it struggles (glare, faint writing, sharp angles).',
  },
  {
    icon: ShieldCheck,
    title: 'Appropriate Trust',
    desc: 'Every extracted equation, term, and answer carries a High, Medium, or Low confidence label instead of pretending to be 100% certain. Always verify important formulas.',
  },
  {
    icon: UserCheck,
    title: 'Human-in-the-Loop',
    desc: 'Nothing is pre-confirmed. You review the extracted notes against your whiteboard photo, edit any mistakes, and check off items yourself before using them in Q&A.',
  },
  {
    icon: AlertTriangle,
    title: 'Communicating Uncertainty',
    desc: 'Uncertain items are highlighted in amber with a specific reason why they were flagged, alongside an overall board legibility rating and a list of unclear areas.',
  },
  {
    icon: HelpCircle,
    title: 'Explanations & Verification',
    desc: 'Every board answer includes a "Why this answer?" panel showing the exact evidence from the board and reasoning steps, plus a "How to verify" tip.',
  },
  {
    icon: Sparkles,
    title: 'Suggested Questions',
    desc: 'To help you get started, the assistant suggests three starter questions tailored to the equations and topics found on your board.',
  },
];

export function AboutScreen() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text mb-1">About BoardWise AI</h1>
        <p className="text-sm text-text-secondary">
          BoardWise AI is designed to keep you in control while turning classroom whiteboard photos into study notes and grounded answers.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        {PRINCIPLES.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="bg-white border border-border rounded-card p-5 shadow-card">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <h2 className="font-semibold text-sm text-text">{item.title}</h2>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-border rounded-card p-5 shadow-card">
        <h2 className="font-semibold text-sm text-text mb-2">How confidence labels work</h2>
        <ul className="text-xs text-text-secondary space-y-1.5 leading-relaxed">
          <li><strong className="text-emerald-700">High:</strong> Handwriting is clear and directly visible on the board. Still editable if you want to refine it.</li>
          <li><strong className="text-amber-700">Medium:</strong> Slightly faded, ambiguous, or based on general subject knowledge rather than written text.</li>
          <li><strong className="text-red-700">Low:</strong> Blurry, obstructed, or incomplete — double-check against your photo or textbook before relying on it.</li>
        </ul>
      </div>
    </div>
  );
}
