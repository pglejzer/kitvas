import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react';

export interface PressButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'plain' | 'strong';
}
export declare function PressButton(props: PressButtonProps): ReactElement;

export interface ActionMenuProps {
  'aria-label'?: string;
  triggerLabel: string;
  children: ReactNode;
}
export declare function ActionMenu(props: ActionMenuProps): ReactElement;

export interface NoticeProps {
  children: ReactNode;
}
export declare function Notice(props: NoticeProps): ReactElement;

export interface ActionNoticeProps {
  children: ReactNode;
  actions?: ReactNode;
}
export declare function ActionNotice(props: ActionNoticeProps): ReactElement;

export interface DateFieldProps {
  format?: string;
  pattern?: string;
}
export declare function DateField(props: DateFieldProps): ReactElement;
