import "./ui.css";

/** Знак сайта: планета с кольцом. Используется в меню, на входе и на кнопке планетария. */
const PlanetMark = ({ size = 28 }) => (
  <span className="planet-mark" style={{ "--s": `${size}px` }} aria-hidden="true">
    <i className="planet-mark-ball" />
    <i className="planet-mark-ring" />
  </span>
);

export default PlanetMark;
