import type { ComponentPropsWithoutRef, ReactNode } from "react";

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />;
}

export function Skeleton({
  width,
  height,
  className = "",
}: {
  width?: string;
  height?: string;
  className?: string;
}) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ inlineSize: width, blockSize: height }}
      aria-hidden="true"
    />
  );
}

export function PageLoader({
  label,
  children,
}: {
  label: string;
  children?: ReactNode;
}) {
  return (
    <>
      <p className={children ? "sr-only" : "page-loader"} role="status">
        {!children && <Spinner />}
        {label}
      </p>
      {children && (
        <div aria-busy="true" aria-hidden="true" inert>
          {children}
        </div>
      )}
    </>
  );
}

export function LoadingButton({
  pending,
  pendingLabel,
  children,
  className = "button",
  disabled,
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "children"> & {
  children: string;
  pending: boolean;
  pendingLabel: string;
}) {
  return (
    <button
      type="button"
      {...props}
      className={`${className} loading-button`}
      disabled={disabled || pending}
      data-pending={pending || undefined}
    >
      <span className="loading-button-label" aria-hidden="true">
        {children}
      </span>
      <span className="loading-button-label" aria-hidden="true">
        <Spinner />
        {pendingLabel}
      </span>
      <span className="sr-only">{pending ? pendingLabel : children}</span>
    </button>
  );
}

export function RefreshingIndicator({
  children,
  paused = false,
}: {
  children: ReactNode;
  paused?: boolean;
}) {
  return (
    <span className="refreshing-indicator" role="status">
      {!paused && <Spinner />}
      <span>{children}</span>
    </span>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="view-message">
      <p className="view-message-title" role="status">
        {title}
      </p>
      {children}
    </div>
  );
}

export function ErrorState({
  title,
  children,
  onRetry,
  retryLabel = "Try again",
  compact = false,
}: {
  title: string;
  children?: ReactNode;
  onRetry: () => void;
  retryLabel?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? "inline-message feedback-error" : "view-message"}
      data-kind="error"
    >
      <p className={compact ? undefined : "view-message-title"} role="alert">
        {title}
      </p>
      {children}
      <button className="button" type="button" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  );
}
