import { Children, cloneElement } from "react";

// Переиспользуемое поле формы: подпись, само поле и текст ошибки,
// связанные через id / aria-describedby / aria-invalid.
export default function FormField({ id, label, error, children }) {
  const errorId = `${id}-error`;
  const control = Children.only(children);
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(control, {
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? errorId : undefined,
      })}
      {error && (
        <p className="field-error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
