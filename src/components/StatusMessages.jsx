// Переиспользуемые блоки состояний: загрузка, ошибка с повтором, пустой результат.

export function LoadingState({ text = "Загружаем…" }) {
  return (
    <p className="list-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {text}
    </p>
  );
}

export function ErrorState({ message, onRetry, retryLabel = "Повторить" }) {
  return (
    <div className="list-error">
      <p role="alert">{message}</p>
      {onRetry && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state" role="status">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
