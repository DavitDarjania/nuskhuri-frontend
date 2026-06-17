import { FormEvent, useEffect, useState } from "react";

export type ActionDialogState =
  | {
      kind: "confirm";
      title: string;
      body: string;
      confirmLabel: string;
      variant?: "danger";
      requireText?: string;
      onConfirm: () => Promise<void> | void;
    }
  | {
      kind: "input";
      title: string;
      label: string;
      initialValue: string;
      confirmLabel: string;
      validate?: (value: string) => string | null;
      onConfirm: (value: string) => Promise<void> | void;
    };

type ActionDialogProps = {
  dialog: ActionDialogState | null;
  onClose: () => void;
};

export function ActionDialog({ dialog, onClose }: ActionDialogProps) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(dialog?.kind === "input" ? dialog.initialValue : "");
    setBusy(false);
    setError(null);
  }, [dialog]);

  if (!dialog) return null;

  const requiredText = dialog.kind === "confirm" ? dialog.requireText : undefined;
  const validationError =
    dialog.kind === "input" && dialog.validate ? dialog.validate(value) : null;
  const disabled = busy || (requiredText ? value !== requiredText : false) || Boolean(validationError);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || disabled) return;

    setBusy(true);
    setError(null);
    try {
      if (dialog.kind === "input") {
        await dialog.onConfirm(value.trim());
      } else {
        await dialog.onConfirm();
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <form
        className="action-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="action-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div>
          <p className="eyebrow">{dialog.kind === "confirm" ? "Confirm" : "Edit"}</p>
          <h2 id="action-dialog-title">{dialog.title}</h2>
        </div>

        {dialog.kind === "confirm" && <p className="dialog-copy">{dialog.body}</p>}

        {dialog.kind === "confirm" && requiredText && (
          <label>
            Type {requiredText} to continue
            <input
              autoFocus
              type="text"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoComplete="off"
            />
          </label>
        )}

        {dialog.kind === "input" && (
          <label>
            {dialog.label}
            <input
              autoFocus
              type="text"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        )}

        {(validationError || error) && <p className="form-error">{validationError || error}</p>}

        <div className="dialog-actions">
          <button type="button" className="secondary-action" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className={dialog.kind === "confirm" && dialog.variant === "danger" ? "danger-action" : "primary-action"}
            disabled={disabled}
          >
            {busy ? "Working..." : dialog.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
