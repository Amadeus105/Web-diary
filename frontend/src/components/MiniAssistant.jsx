import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { PiXBold } from "react-icons/pi";
import { useAuth } from "../context/AuthContext";
import PlanetMark from "./ui/PlanetMark";
import Planetarium from "./planetarium/Planetarium";

const PlanetariumDialog = ({ user, onClose }) => {
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const pick = useCallback((to) => { onClose(); navigate(to); }, [navigate, onClose]);

  return createPortal(
    <dialog ref={ref} className="pl-dialog" aria-label="Planetarium menu" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <Planetarium user={user} onPick={pick} />
      <button type="button" className="pl-toggle" aria-label="Close" onClick={onClose}><PiXBold /></button>
    </dialog>,
    document.body,
  );
};

/** Круглая кнопка в углу, открывает планетарий. Без входа все планеты вели бы обратно на логин, поэтому её нет. */
const MiniAssistant = () => {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const close = useCallback(() => setOpen(false), []);

  if (!user || pathname === "/login") return null;
  return (
    <>
      <button type="button" className="pl-toggle" aria-label="Open the planetarium menu" onClick={() => setOpen(true)}>
        <PlanetMark size={34} />
      </button>
      {open && <PlanetariumDialog user={user} onClose={close} />}
    </>
  );
};

export default MiniAssistant;
