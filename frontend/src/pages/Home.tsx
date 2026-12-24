import { Link } from "react-router-dom";
import HeroBackdrop from "../components/HeroBackdrop";

export default function Home({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="hero hero-home">
      <HeroBackdrop />
      <div className="hero-copy">
      <p className="eyebrow">Synthetic inventory decision support</p>
      <h1>StockPilot</h1>
      <p className="hero-lead">Know what needs restocking before it becomes a stockout.</p>
      <p>StockPilot brings inventory records, store risk, supplier lead times, and reorder estimates into one clear workspace. Scan the items that need attention first, inspect the figures behind each suggestion, and ask the assistant questions grounded in the latest inventory records.</p>
      <Link className="button" to={signedIn ? "/dashboard" : "/login"}>
        {signedIn ? "Open dashboard" : "Sign in"}
      </Link>
      <p className="demo-note">This app uses a static synthetic inventory demo.</p>
      </div>
    </section>
  );
}
