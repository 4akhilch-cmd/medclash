// Small accessible fallback shown while a lazy chunk loads.
export function LoadingHint({ label }: { label: string }) {
  return (
    <span className="sr-only" role="status">
      {label}
    </span>
  );
}
