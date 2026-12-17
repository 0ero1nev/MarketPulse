import { ErrorState, RefreshingIndicator } from "./feedback";

export function QueryFeedback({
  query,
  refreshing,
  failure,
  retryLabel,
}: {
  query: {
    isFetching: boolean;
    isPaused: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
  refreshing?: string;
  failure: string;
  retryLabel?: string;
}) {
  if (query.isPaused)
    return (
      <RefreshingIndicator paused>
        Refresh paused while offline
      </RefreshingIndicator>
    );
  if (query.isFetching)
    return refreshing ? (
      <RefreshingIndicator>{refreshing}</RefreshingIndicator>
    ) : null;
  if (query.isError)
    return (
      <ErrorState
        compact
        title={failure}
        onRetry={query.refetch}
        {...(retryLabel ? { retryLabel } : {})}
      />
    );
  return null;
}
