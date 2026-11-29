// Banner component: amber, green, red, blue info banners

type BannerVariant = 'amber' | 'green' | 'red' | 'blue';

interface Props {
  variant: BannerVariant;
  children: React.ReactNode;
}

const STYLES: Record<BannerVariant, string> = {
  amber: 'bg-amber-50 border-amber-300 text-amber-800',
  green: 'bg-emerald-50 border-emerald-300 text-emerald-800',
  red:   'bg-red-50 border-red-300 text-red-800',
  blue:  'bg-blue-50 border-blue-300 text-blue-800',
};

export function Banner({ variant, children }: Props) {
  return (
    <div
      role={variant === 'red' ? 'alert' : 'status'}
      className={`flex gap-2 items-start px-4 py-3 rounded-xl border text-sm leading-relaxed mb-3 ${STYLES[variant]}`}
    >
      {children}
    </div>
  );
}
