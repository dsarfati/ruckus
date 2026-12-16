import * as Dialog from '@radix-ui/react-dialog';
import {forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode} from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'primary' | 'secondary'};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({variant = 'primary', className = '', type = 'button', ...props}, ref) {
  return <button ref={ref} type={type} className={`brand-button brand-button--${variant} ${className}`} {...props} />;
});

type PanelProps = HTMLAttributes<HTMLElement> & {tone?: 'paper' | 'butter' | 'lavender'};
export function Panel({tone = 'paper', className = '', ...props}: PanelProps) {
  return <section className={`brand-panel brand-panel--${tone} ${className}`} {...props} />;
}

export function Score({label = 'Your best', value}: {label?: string; value: number}) {
  return <div className="brand-score"><span>{label}</span><strong>{new Intl.NumberFormat('en-US').format(value)}</strong><span>points</span></div>;
}

export function Sticker({label = 'Standout day', size = 'medium'}: {label?: string; size?: 'small' | 'medium'}) {
  return <span className={`brand-sticker brand-sticker--${size}`} role="img" aria-label={label}>
    <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m20 2 4.5 4 6-.2 1.3 5.8 4.5 4-2.6 5.5 1 6-5.7 1.8-3.6 4.6-5.4-2-5.4 2-3.6-4.6-5.7-1.8 1-6-2.6-5.5 4.5-4 1.3-5.8 6 .2z" fill="#edc96e" stroke="#fffaf0" strokeWidth="2"/><circle cx="20" cy="20" r="9" fill="#f9edd7"/><path d="m20 13.4 2.1 4.3 4.8.7-3.5 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.5-3.3 4.8-.7z" fill="#b16f55"/></svg>
  </span>;
}

export function InfoDialog({trigger = 'How to play', title, children}: {trigger?: string; title: string; children: ReactNode}) {
  return <Dialog.Root><Dialog.Trigger asChild><Button variant="secondary">{trigger}</Button></Dialog.Trigger><Dialog.Portal>
    <Dialog.Overlay className="brand-dialog-overlay" /><Dialog.Content className="brand-dialog">
      <Dialog.Title className="brand-dialog-title">{title}</Dialog.Title>
      <Dialog.Description className="brand-dialog-description">{children}</Dialog.Description>
      <Dialog.Close asChild><Button>Got it</Button></Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
