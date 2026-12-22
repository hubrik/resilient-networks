// A form that stays closed until someone wants to add something.
import { useState, type ReactNode } from 'react';
import { Button, Card, H } from './ui';

/** `children` gets a function that closes the form, for after it is saved. */
export function Adder({ label, color, ghost, children }: { label: string; color?: string; ghost?: boolean; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button label={label} color={color} ghost={ghost} onPress={() => setOpen(true)} />;
  const close = () => setOpen(false);
  return (
    <Card style={{ gap: 10 }}>
      <H size={17}>{label}</H>
      {children(close)}
      <Button label="Cancel" ghost onPress={close} />
    </Card>
  );
}
