import { brand, phaseZeroMessage } from "../lib/brand";

export default function HomePage() {
  return (
    <main>
      <div className="mark" aria-hidden="true">
        <span />
        <span />
      </div>
      <h1>{brand.name}</h1>
      <p>Customer portal for certification and testing projects.</p>
      <section className="card">
        <p>{phaseZeroMessage}</p>
      </section>
    </main>
  );
}
