import desktopImage from "../assets/hero-store-desktop.jpg";
import mobileImage from "../assets/hero-store-mobile.jpg";

export default function HeroBackdrop() {
  return <>
    <picture className="hero-media" aria-hidden="true">
      <source media="(max-width: 767px)" srcSet={mobileImage} />
      <img className="hero-image" src={desktopImage} alt="" fetchPriority="high" />
    </picture>
    <span className="hero-overlay" aria-hidden="true" />
  </>;
}
