import { brand, phaseZeroMessage } from "../lib/brand";

export default function HomePage() {
  return (
    <main>
      <h1 className="sr-only">
        {brand.name}. {brand.tagline}
      </h1>
      {/* The file is the supplied artwork. Next image optimisation is not needed. */}
      {/* biome-ignore lint/performance/noImgElement: artwork is already a small PNG */}
      <img
        className="logo"
        src={brand.logo}
        alt={`${brand.name}. ${brand.tagline}`}
        width={1627}
        height={326}
      />
      <p>Customer portal for certification and testing projects.</p>
      <section className="card">
        <p>{phaseZeroMessage}</p>
      </section>
    </main>
  );
}
