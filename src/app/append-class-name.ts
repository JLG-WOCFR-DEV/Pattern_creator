/** Merge a stable global className (e2e / Doctor hooks) onto a StyleX props object. */
export function appendClassName<T extends { className?: string }>(props: T, className: string): T {
  return { ...props, className: `${props.className ?? ''} ${className}`.trim() };
}
