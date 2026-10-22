import { Menu } from "lucide-react";

const Header = ({ onToggleSidebar }) => {
  return (
    <header className="am-header">
      <div className="am-header__left">
        <button
          type="button"
          className="am-header__menu"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar menu"
        >
          <Menu size={20} />
        </button>
        <span className="am-header__brand">CIVICOS</span>
      </div>
      <span className="am-header__title">Authority GIS Map</span>
    </header>
  );
};

export default Header;