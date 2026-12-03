// The electric eel's numbers, each with its source. The figure's motion and readouts all come from here.
//
// [S17] Schroeder et al. 2017, "An electric-eel-inspired soft power source from stacked hydrogels",
//       Nature 552:214–218 (open text: PMC6436395).
// [D19] de Santana et al. 2019, "Unexpected species diversity in electric eels with a description of
//       the strongest living bioelectricity generator", Nature Communications 10:4000 (PMC6736962).
// [C14] Catania 2014, "The shocking predatory strike of the electric eel", Science 346:1231–1234.
// [XL08] Xu & Lavan 2008, Nature Nanotechnology 3:666–670, as summarised on Wikipedia's "Electric eel".

export const SOURCES = {
  S17: { short: "Schroeder et al. 2017, Nature", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6436395/" },
  D19: { short: "de Santana et al. 2019, Nature Communications", href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6736962/" },
  C14: { short: "Catania 2014, Science", href: "https://doi.org/10.1126/science.1260807" },
  WP: { short: "Wikipedia, “Electric eel”", href: "https://en.wikipedia.org/wiki/Electric_eel" },
};

export const EEL = {
  cellV: 0.15, // V across one firing electrocyte, "approximately 150 mV" [S17]
  cellThick: 0.1, // mm: "100 μm-thin electrocytes" [S17]
  big: 600, // V: large eels stack thousands of cells "and can generate potential differences over 600 V" [S17]
  amp: 1, // A: parallel stacks give "peak currents that approach 1 A at short circuit" [S17]
  record: 860, // V: E. voltai, one fish of 1,219 mm total length [D19]
  recordLength: 1219, // mm [D19]
  electricus: 480, // V at 760 mm, E. electricus [D19]
  cited: 650, // V "previously cited for Electrophorus" [D19]
  organShare: 0.8, // the electrocyte stacks "span the rear 80% of the eel's body" [S17]
  pulseMs: 2, // ms: the "~2 ms duration of a discharge" [S17]
  sense: 10, // V: Sachs' organ "nearly 10 volts at a frequency of around 25 Hz" [XL08 via WP]
  senseHz: 25,
};

// Cells in series, the stops of the slider. 67 × 0.15 V ≈ 10 V (a sensing pulse); 4,000 × 0.15 V = 600 V;
// 5,733 × 0.15 V ≈ 860 V, the cell count that voltage implies (derived, not counted).
export const SERIES = [1, 10, 67, 200, 1000, 2000, 4000, 5733];
export const SENSE_N = 67;
export const HUNT_N = 4000;
export const MAX_COLUMNS = 4; // columns drawn side by side; a real organ has many more
export const DISCS = 20; // discs drawn per column; each stands for n / 20 cells once n > 20

export const volts = (n) => n * EEL.cellV;
