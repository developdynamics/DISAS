import { BrandLogo } from "@/components/brand-logo";

const loadRows = [
  {
    initials: "PA",
    name: "Phelsia  A.",
    score: "27 · High",
    avatar: "#C97A17",
    bar: "#C97A17",
    width: "68%",
    pill: "var(--po-bg)",
    pillText: "var(--po-fg)",
  },
  {
    initials: "AA",
    name: "Awuor A.",
    score: "16 · Balanced",
    avatar: "#2E6F62",
    bar: "#2E6F62",
    width: "40%",
    pill: "var(--pt-bg)",
    pillText: "var(--pt-fg)",
  },
  {
    initials: "MM",
    name: "Mutile M.",
    score: "34 · Over",
    avatar: "#C8102E",
    bar: "#C8102E",
    width: "92%",
    pill: "var(--pr-bg)",
    pillText: "var(--pr-fg)",
  },
];

export function AuthBrandPanel() {
  return (
    <aside className="relative flex min-h-[236px] flex-col overflow-hidden bg-[var(--b-bg)] px-6 py-[26px] text-[var(--b-ink)] before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_18%_12%,var(--b-glow),transparent_46%)] after:absolute after:inset-0 after:bg-[linear-gradient(var(--b-grid)_1px,transparent_1px),linear-gradient(90deg,var(--b-grid)_1px,transparent_1px)] after:bg-[length:48px_48px] after:[mask-image:radial-gradient(ellipse_at_40%_40%,#000_20%,transparent_72%)] lg:min-h-screen lg:justify-between lg:gap-10 lg:px-14 lg:py-10">
      <div className="relative z-[1]">
        <Logo />
      </div>

      <div className="relative z-[1] mt-[18px] lg:my-auto lg:-translate-y-3">
        <h2 className="max-w-none text-[30px] font-semibold leading-[1.05] tracking-[-.025em] lg:max-w-[12ch] lg:text-[clamp(32px,4.2vw,54px)]">
          See who's carrying what, <em className="not-italic text-[var(--b-accent)]">before it breaks.</em>
        </h2>
        <p className="mt-5 hidden max-w-[40ch] text-[15px] leading-[1.6] text-[var(--b-body)] lg:block">
          One place for Lynchpin workload, capacity, Out of Office planning and delivery across every pillar, client and internal function.
        </p>
        <LoadPreviewCard />
      </div>

      <p className="relative z-[1] hidden text-xs tracking-[.04em] text-[var(--b-tag)] lg:block">
        Reframe <i className="px-1.5 not-italic text-dd-red">|</i> Reimagine <i className="px-1.5 not-italic text-dd-red">|</i> Resolve
      </p>
    </aside>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-3">
      <BrandLogo className="size-12" />
      <span>
        <span className="block text-[15px] font-semibold tracking-[.01em]">DISAS</span>
        <span className="mt-px block text-[11.5px] text-[var(--b-muted)]">DD Internal Systems & Alignment</span>
      </span>
    </div>
  );
}

function LoadPreviewCard() {
  return (
    <div
      aria-hidden="true"
      className="mt-[34px] hidden max-w-[400px] rounded-2xl border border-[var(--b-glass-line)] bg-[var(--b-glass)] px-[18px] pb-2 pt-[18px] shadow-[var(--b-glass-shadow)] backdrop-blur-[14px] lg:block"
    >
      <div className="mb-2.5 flex items-center justify-between gap-3 text-xs text-[var(--b-muted)]">
        <p className="text-[12.5px] font-semibold text-[var(--b-ink)]">Team load</p>
        <p>this week</p>
      </div>

      {loadRows.map((row) => (
        <div key={row.initials} className="grid grid-cols-[30px_1fr_auto] items-center gap-3 border-t border-[var(--b-row-line)] py-2.5">
          <span
            className="flex size-[30px] items-center justify-center rounded-full font-mono text-[10.5px] font-semibold text-white"
            style={{ backgroundColor: row.avatar }}
          >
            {row.initials}
          </span>
          <span>
            <span className="mb-1.5 block text-[12.5px] font-medium">{row.name}</span>
            <span className="block h-[5px] rounded-[3px] bg-[var(--b-track)]">
              <span className="block h-[5px] rounded-[3px]" style={{ width: row.width, backgroundColor: row.bar }} />
            </span>
          </span>
          <span
            className="rounded-full px-2 py-[3px] font-mono text-[10.5px] font-semibold"
            style={{ backgroundColor: row.pill, color: row.pillText }}
          >
            {row.score}
          </span>
        </div>
      ))}
    </div>
  );
}
