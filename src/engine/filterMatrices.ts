import type { BeatFilterType } from "./templateSpec";

export type FilterMatrix = number[];

type FilterOperation =
  | { type: "grayscale"; amount: number }
  | { type: "sepia"; amount: number }
  | { type: "contrast"; amount: number }
  | { type: "brightness"; amount: number }
  | { type: "saturate"; amount: number }
  | { type: "hue-rotate"; degrees: number };

const LUMA = {
  red: 0.2126,
  green: 0.7152,
  blue: 0.0722,
} as const;

const FILTER_CHAINS: Partial<Record<BeatFilterType, FilterOperation[]>> = {
  none: [],
  bw: [
    { type: "grayscale", amount: 1 },
    { type: "contrast", amount: 1.16 },
    { type: "brightness", amount: 0.96 },
  ],
  "warm-film": [
    { type: "sepia", amount: 0.22 },
    { type: "contrast", amount: 1.08 },
    { type: "saturate", amount: 1.15 },
  ],
  "golden-glow": [
    { type: "sepia", amount: 0.16 },
    { type: "brightness", amount: 1.06 },
    { type: "contrast", amount: 1.05 },
    { type: "saturate", amount: 1.22 },
  ],
  "emerald-aura": [
    { type: "contrast", amount: 1.14 },
    { type: "saturate", amount: 1.12 },
    { type: "brightness", amount: 0.96 },
  ],
  "crimson-noir": [
    { type: "contrast", amount: 1.2 },
    { type: "saturate", amount: 0.92 },
    { type: "brightness", amount: 0.92 },
  ],
  "cyber-tint": [
    { type: "contrast", amount: 1.16 },
    { type: "saturate", amount: 1.28 },
    { type: "hue-rotate", degrees: -8 },
  ],
};

const IDENTITY: FilterMatrix = [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
];

function multiplyMatrices(
  after: FilterMatrix,
  before: FilterMatrix,
): FilterMatrix {
  return Array.from({ length: 4 }, (_, row) => {
    const rowStart = row * 5;
    return [
      ...Array.from({ length: 4 }, (_, column) =>
        Array.from({ length: 4 }, (_, index) =>
          after[rowStart + index] * before[index * 5 + column],
        ).reduce((sum, value) => sum + value, 0),
      ),
      Array.from({ length: 4 }, (_, index) =>
        after[rowStart + index] * before[index * 5 + 4],
      ).reduce(
        (sum, value) => sum + value,
        after[rowStart + 4],
      ),
    ];
  }).flat();
}

function matrixForOperation(operation: FilterOperation): FilterMatrix {
  const { red, green, blue } = LUMA;

  switch (operation.type) {
    case "grayscale": {
      const amount = operation.amount;
      const inverse = 1 - amount;
      return [
        inverse + red * amount, green * amount, blue * amount, 0, 0,
        red * amount, inverse + green * amount, blue * amount, 0, 0,
        red * amount, green * amount, inverse + blue * amount, 0, 0,
        0, 0, 0, 1, 0,
      ];
    }
    case "sepia": {
      const amount = operation.amount;
      const inverse = 1 - amount;
      return [
        0.393 + 0.607 * inverse,
        0.769 - 0.769 * inverse,
        0.189 - 0.189 * inverse,
        0,
        0,
        0.349 - 0.349 * inverse,
        0.686 + 0.314 * inverse,
        0.168 - 0.168 * inverse,
        0,
        0,
        0.272 - 0.272 * inverse,
        0.534 - 0.534 * inverse,
        0.131 + 0.869 * inverse,
        0,
        0,
        0, 0, 0, 1, 0,
      ];
    }
    case "contrast": {
      const offset = 0.5 * (1 - operation.amount);
      return [
        operation.amount, 0, 0, 0, offset,
        0, operation.amount, 0, 0, offset,
        0, 0, operation.amount, 0, offset,
        0, 0, 0, 1, 0,
      ];
    }
    case "brightness":
      return [
        operation.amount, 0, 0, 0, 0,
        0, operation.amount, 0, 0, 0,
        0, 0, operation.amount, 0, 0,
        0, 0, 0, 1, 0,
      ];
    case "saturate": {
      const amount = operation.amount;
      return [
        red + (1 - red) * amount,
        green - green * amount,
        blue - blue * amount,
        0,
        0,
        red - red * amount,
        green + (1 - green) * amount,
        blue - blue * amount,
        0,
        0,
        red - red * amount,
        green - green * amount,
        blue + (1 - blue) * amount,
        0,
        0,
        0, 0, 0, 1, 0,
      ];
    }
    case "hue-rotate": {
      const angle = (operation.degrees * Math.PI) / 180;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      return [
        red + cosine * (1 - red) + sine * -red,
        green + cosine * -green + sine * -green,
        blue + cosine * -blue + sine * (1 - blue),
        0,
        0,
        red + cosine * -red + sine * 0.143,
        green + cosine * (1 - green) + sine * 0.14,
        blue + cosine * -blue + sine * -0.283,
        0,
        0,
        red + cosine * -red + sine * -(1 - red),
        green + cosine * -green + sine * green,
        blue + cosine * (1 - blue) + sine * blue,
        0,
        0,
        0, 0, 0, 1, 0,
      ];
    }
  }
}

function matrixForChain(operations: FilterOperation[]): FilterMatrix {
  return operations.reduce(
    (current, operation) =>
      multiplyMatrices(matrixForOperation(operation), current),
    IDENTITY,
  );
}

export function getFilterMatrix(
  filter: BeatFilterType | undefined,
): FilterMatrix {
  return matrixForChain(FILTER_CHAINS[filter ?? "none"] ?? []);
}

export function getBwToColorMatrix(progress: number): FilterMatrix {
  const colorProgress = Math.max(0, Math.min(1, progress));
  const gray = 1 - colorProgress;

  if (gray > 0.01) {
    return matrixForChain([
      { type: "grayscale", amount: gray },
      { type: "contrast", amount: 1 + gray * 0.16 },
    ]);
  }

  return matrixForChain([
    { type: "contrast", amount: 1.06 },
    { type: "saturate", amount: 1.12 },
  ]);
}

export function getFilterMatrixForFrame(
  filter: BeatFilterType | undefined,
  localFrame: number,
  duration: number,
): FilterMatrix {
  if (filter !== "bw-to-color") {
    return getFilterMatrix(filter);
  }

  const safeDuration = Math.max(1, duration);
  const snapFrame = Math.max(
    2,
    Math.min(8, Math.floor(safeDuration * 0.35)),
  );
  const gray = Math.max(
    0,
    Math.min(
      1,
      localFrame <= snapFrame
        ? 1
        : 1 - (localFrame - snapFrame) / 2,
    ),
  );

  return getBwToColorMatrix(1 - gray);
}
