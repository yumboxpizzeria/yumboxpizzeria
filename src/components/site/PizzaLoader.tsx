import wordmark from "@/assets/yumbox-wordmark-dark.webp";

/** Stable circular pizza with one independently animated slice. */
export function PizzaLoader() {
  return (
    <div className="yumbox-loader__inner">
      <img
        src={wordmark}
        alt="YUMBOX"
        className="yumbox-loader__wordmark"
        width={774}
        height={137}
      />
      <svg
        className="yumbox-loader__pizza"
        viewBox="0 0 200 215"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id="yb-base-clip">
            <path d="M60 30.718 A80 80 0 1 0 140 30.718 L100 100 Z" />
          </clipPath>
          <clipPath id="yb-slice-clip">
            <path d="M100 100 L60 30.718 A80 80 0 0 1 140 30.718 Z" />
          </clipPath>
          <g id="yb-pepperoni">
            <circle className="yumbox-loader__pepperoni" r="10" />
            <circle className="yumbox-loader__pepperoni-rim" r="10" />
            <circle className="yumbox-loader__pepperoni-shine" r="6.4" />
          </g>
          <g id="yb-olive">
            <circle className="yumbox-loader__olive" r="4.6" />
            <circle className="yumbox-loader__olive-hole" r="1.9" />
          </g>
          <g id="yb-pizza-art">
            <circle className="yumbox-loader__crust" cx="100" cy="100" r="80" />
            <circle className="yumbox-loader__crust-rim" cx="100" cy="100" r="80" />
            <circle className="yumbox-loader__cheese" cx="100" cy="100" r="67" />
            <circle className="yumbox-loader__cheese-rim" cx="100" cy="100" r="67" />
            <use href="#yb-pepperoni" x="100" y="48" />
            <use href="#yb-pepperoni" x="142" y="104" />
            <use href="#yb-pepperoni" x="58" y="104" />
            <use href="#yb-pepperoni" x="100" y="148" />
            <use href="#yb-pepperoni" x="128" y="130" />
            <use href="#yb-pepperoni" x="72" y="130" />
            <use href="#yb-olive" x="100" y="76" />
            <use href="#yb-olive" x="124" y="94" />
            <use href="#yb-olive" x="76" y="94" />
            <use href="#yb-olive" x="100" y="124" />
            <use href="#yb-olive" x="120" y="114" />
            <use href="#yb-olive" x="80" y="114" />
          </g>
        </defs>
        <g clipPath="url(#yb-base-clip)">
          <use href="#yb-pizza-art" />
        </g>
        <g className="yumbox-loader__slice">
          <g clipPath="url(#yb-slice-clip)">
            <use href="#yb-pizza-art" />
          </g>
        </g>
      </svg>
      <p className="yumbox-loader__tagline">
        Fresh <span>&amp; Hot</span>
      </p>
    </div>
  );
}
