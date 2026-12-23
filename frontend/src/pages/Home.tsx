import { Link } from "react-router-dom";

export default function Home({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="hero">
      <p className="eyebrow">Synthetic inventory decision support</p>
      <h1>StockPilot</h1>
      <p>Monitor stock risk, inspect replenishment priorities, and ask grounded questions about the supplied demo inventory.</p>
      <Link className="button" to={signedIn ? "/dashboard" : "/login"}>
        {signedIn ? "Open dashboard" : "Sign in"}
      </Link>
      <p className="demo-note">This app uses a static synthetic inventory demo.</p>
    </section>
  );
}
