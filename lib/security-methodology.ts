export const METHODOLOGY: { step: string; title: string; body: string }[] = [
  {
    step: "01",
    title: "Ground truth",
    body: "Check the RPC answers and the chain id matches before anything else. Dead and spoofed endpoints are common enough to be worth a gate.",
  },
  {
    step: "02",
    title: "Find the core",
    body: "Trace tokens and positions back to whatever deployed them. When the explorer is thin, the frontend bundle usually has the addresses labelled by role.",
  },
  {
    step: "03",
    title: "Map the surface",
    body: "Balance, code size, Sourcify match, selector dump. This decides whether I am reading source or working from bytecode.",
  },
  {
    step: "04",
    title: "Triage auth",
    body: "Call the admin and keeper signatures from an address with no privileges. Missing access control shows up here or not at all.",
  },
  {
    step: "05",
    title: "Read the value paths",
    body: "Graduation, migration, settlement, claim accounting, by hand. Most of what I have found came from diffing two contracts that do the same job differently.",
  },
  {
    step: "06",
    title: "Prove it",
    body: "Smallest Foundry test that demonstrates the bound, on a fork or against the exact deployed logic. Nothing runs against live state.",
  },
  {
    step: "07",
    title: "Try to kill it",
    body: "Look for the reason the bug does not work before writing it up. Severity reflects what I proved, not the worst case I can imagine.",
  },
  {
    step: "08",
    title: "Report",
    body: "Plain description first, then the bound, the affected addresses, and the fix. Sent privately and held until it is patched.",
  },
];
