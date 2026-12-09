"use client";

import { useId, useRef, type ReactNode } from "react";

export function DetailDialog({
  title,
  trigger,
  children,
}: {
  title: string;
  trigger: ReactNode;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  function close() {
    dialog.current?.close();
    opener.current?.focus();
  }
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="detail-card-trigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog
        ref={dialog}
        className="detail-dialog"
        aria-labelledby={titleId}
        onClose={() => opener.current?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="detail-dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="detail-dialog-close"
            aria-label="Close details"
            onClick={close}
          >
            ×
          </button>
        </div>
        <div className="detail-dialog-body">{children}</div>
      </dialog>
    </>
  );
}
