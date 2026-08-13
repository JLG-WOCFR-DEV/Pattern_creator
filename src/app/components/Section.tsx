import { useState, useEffect } from 'react';
import * as stylex from '@stylexjs/stylex';
import { Collapsible } from '@base-ui/react/collapsible';
import { sectionStyles } from '../../styles/components.stylex';

const _sectionStates = new Map<string, boolean>();

export function Section({
  title,
  children,
  hint,
  startOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  hint?: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(() => _sectionStates.get(title) ?? startOpen);
  useEffect(() => {
    _sectionStates.set(title, open);
  }, [title, open]);
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} {...stylex.props(sectionStyles.root)}>
      <Collapsible.Trigger {...stylex.props(sectionStyles.header)} title={hint}>
        <span {...stylex.props(sectionStyles.arrow)}>{open ? '\u25BE' : '\u25B8'}</span>
        <span>{title}</span>
      </Collapsible.Trigger>
      <Collapsible.Panel {...stylex.props(sectionStyles.body)}>{children}</Collapsible.Panel>
    </Collapsible.Root>
  );
}
