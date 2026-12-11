import { Button, type ButtonProps } from './Button';

export type PillButtonProps = Omit<ButtonProps, 'shape'>;

/** Reusable pill-shaped button aligned with confirmation actions. */
export function PillButton(props: PillButtonProps) {
  return <Button {...props} shape="pill" />;
}
