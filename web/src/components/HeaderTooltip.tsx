interface Props {
  text: string;
}

export default function HeaderTooltip({ text }: Props) {
  return (
    <span
      className="group relative inline-flex shrink-0"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <span
        className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-gray-600 text-[10px] leading-none text-gray-500 cursor-help hover:border-gray-400 hover:text-gray-300 transition-colors"
        aria-label={text}
      >
        ?
      </span>
      <span
        role="tooltip"
        className="absolute left-1/2 top-full mt-1.5 -translate-x-1/2 w-max max-w-[240px] px-2.5 py-1.5 text-[11px] normal-case tracking-normal font-normal text-gray-200 bg-gray-900 border border-surface-border rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible pointer-events-none z-50"
      >
        {text}
      </span>
    </span>
  );
}
