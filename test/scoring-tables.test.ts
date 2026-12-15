import { describe, expect, it } from "vitest";
import { UssfHpaScorer as Hpa } from "../typescript-functions/src/UssfHpaScorer.js";
import {
  AGE_GROUPS,
  CARDIO_COMPONENTS,
  CORE_COMPONENTS,
  STRENGTH_COMPONENTS,
  WALK_AGE_GROUPS,
  type ScoredComponent,
  type Sex,
} from "../typescript-functions/src/ussfHpaTypes.js";

const SEXES = ["male", "female"] as const satisfies readonly Sex[];
const COMPONENTS = [
  ...CARDIO_COMPONENTS,
  ...STRENGTH_COMPONENTS,
  ...CORE_COMPONENTS,
] as const satisfies readonly ScoredComponent[];

describe("official scoring table conformance", () => {
  for (const sex of SEXES) {
    for (const ageGroup of AGE_GROUPS) {
      for (const component of COMPONENTS) {
        it(`${sex} ${ageGroup} ${component} reproduces every published chart row`, () => {
          const table = Hpa.table(sex, ageGroup, component);
          const expectedMaximum = component === "run" || component === "hamr" ? 60 : 20;

          expect(table.rows.length).toBeGreaterThan(0);
          expect(table.rows[0]![1]).toBe(expectedMaximum);
          expect(table.minimum.inclusive).toBe(true);
          expect(table.minimum.bound).toBe(table.rows[table.rows.length - 1]![0]);

          for (let index = 0; index < table.rows.length; index += 1) {
            const [bound, points] = table.rows[index]!;
            const previous = table.rows[index - 1];

            expect(Hpa.scoreComponent(sex, ageGroup, component, bound)).toMatchObject({
              component,
              points,
              minimumMet: true,
              minimumBound: table.minimum.bound,
            });

            if (previous !== undefined) {
              expect(points).toBeLessThanOrEqual(previous[1]);
              if (table.direction === "gte") expect(bound).toBeLessThan(previous[0]);
              else expect(bound).toBeGreaterThan(previous[0]);
            }
          }

          const failingValue =
            table.direction === "gte" ? table.minimum.bound - 1 : table.minimum.bound + 1;
          expect(Hpa.scoreComponent(sex, ageGroup, component, failingValue)).toMatchObject({
            points: 0,
            minimumMet: false,
          });
        });
      }
    }
  }

  it("contains the complete published matrix", () => {
    let rowCount = 0;
    let tableCount = 0;
    for (const sex of SEXES) {
      for (const ageGroup of AGE_GROUPS) {
        for (const component of COMPONENTS) {
          rowCount += Hpa.scoringRows(sex, ageGroup, component).length;
          tableCount += 1;
        }
      }
    }

    expect(tableCount).toBe(126);
    expect(rowCount).toBe(2_923);
  });
});

describe("official walk standards", () => {
  const expectedStandards = {
    male: { "<30": 976, "30-39": 978, "40-49": 983, "50-59": 1_000, "60+": 1_018 },
    female: { "<30": 1_042, "30-39": 1_048, "40-49": 1_069, "50-59": 1_091, "60+": 1_133 },
  } as const;

  for (const sex of SEXES) {
    for (const ageGroup of WALK_AGE_GROUPS) {
      it(`${sex} ${ageGroup} accepts the published maximum only`, () => {
        const maximum = expectedStandards[sex][ageGroup];
        expect(Hpa.walkMaxSeconds(sex, ageGroup)).toBe(maximum);
        expect(Hpa.scoreWalk(sex, ageGroup, maximum)).toBe(true);
        expect(Hpa.scoreWalk(sex, ageGroup, maximum + 1)).toBe(false);
      });
    }
  }
});
