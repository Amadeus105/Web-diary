import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { PiXBold } from "react-icons/pi";
import "./ui.css";

/** Окно на базе <dialog>: фокус внутри и закрытие по Esc браузер делает сам. */
const Modal = ({ label, onClose, className = "", children }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return createPortal(
    <dialog ref={ref} className={`ui-modal ${className}`} aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="ui-modal-body">
        <button type="button" className="ui-modal-close" aria-label="Close" onClick={onClose}><PiXBold /></button>
        {children}
      </div>
    </dialog>,
    document.body,
  );
};

export default Modal;
