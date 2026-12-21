import cx from "classnames";
import type { ReactNode } from "react";

export const notificationLabels = {
  success: "Success",
  warning: "Warning",
  error: "Error",
  info: "Information",
} as const;

export type NotificationVariant = keyof typeof notificationLabels;

/** Server-rendered feedback uses result focus or the page's existing live region. */
export function Notification({
  variant = "info",
  children,
  id,
  focus = false,
  hidden,
  focusable = focus,
  className,
}: {
  variant?: NotificationVariant;
  children: ReactNode;
  id?: string;
  focus?: boolean;
  hidden?: boolean;
  focusable?: boolean;
  className?: string;
}) {
  const blockClass = "notification";
  return (
    <p
      id={id}
      className={cx(blockClass, `${blockClass}--${variant}`, className)}
      hidden={hidden}
      tabIndex={focusable ? -1 : undefined}
      data-result-focus={focus ? "" : undefined}
    >
      <strong>{notificationLabels[variant]}.</strong> <span>{children}</span>
    </p>
  );
}
