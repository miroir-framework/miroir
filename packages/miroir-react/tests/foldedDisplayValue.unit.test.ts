/**
 * #761: the label of a folded union value. Typechecks a value against the Test Entity's real
 * `fullTestDefinition` union (discriminator `testType`), then asks for the folded label the way the
 * value editor does, from the keyMap entry of the value.
 * Not reachable through MiroirTest: the label is a rendering detail of the value editor.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  defaultMiroirModelEnvironment,
  mlsTypeCheck,
  type MiroirModelEnvironment,
  type MlElement,
} from "@miroir-framework/core";

import { getFoldedDisplayValue } from "../src/components/ValueObjectEditor/foldedDisplayValue.js";

const TEST_ENTITY = join(
  __dirname,
  "../../miroir-app-miroir/assets/miroir_model/16dbfe28-e1d7-4f20-9ba4-c1a9873202ad/c37625c7-0b35-4d6a-811d-8181eb978301.json",
);

function testDefinitionSchema(): any {
  return JSON.parse(readFileSync(TEST_ENTITY, "utf8")).mlSchema.definition.definition;
}

const suiteValue = {
  fullTestDefinition: {
    testType: "testCompositeActionSuite",
    testLabel: "my suite",
    testCompositeActions: {},
  },
};

function foldedLabel(schema: MlElement, value: any, path: string): any {
  const typeCheck = mlsTypeCheck(
    schema,
    value,
    [],
    [],
    defaultMiroirModelEnvironment as MiroirModelEnvironment,
    {},
    value,
    {} as any,
    undefined,
    value,
  );
  if (typeCheck.status !== "ok") {
    throw new Error("typecheck failed: " + JSON.stringify(typeCheck).slice(0, 2000));
  }
  const entry = typeCheck.keyMap?.[path];
  return getFoldedDisplayValue(entry?.resolvedSchema, path.split(".").reduce((v, k) => v[k], value), entry);
}

function withDisplayPath(schema: any, path: string): any {
  return { ...schema, tag: { value: { display: { displayedAttributeValueWhenFolded: path } } } };
}

describe("folded label of a union value (#761)", () => {
  it("shows the discriminator value of a discriminated union with no display tag", () => {
    expect(foldedLabel(testDefinitionSchema(), suiteValue, "fullTestDefinition")).toBe(
      "testCompositeActionSuite",
    );
  });

  it("applies the display path set on the union to the chosen branch", () => {
    const schema = testDefinitionSchema();
    schema.definition.fullTestDefinition = withDisplayPath(schema.definition.fullTestDefinition, "testLabel");
    expect(foldedLabel(schema, suiteValue, "fullTestDefinition")).toBe("my suite");
  });

  it("prefers the display path of the chosen branch over the union's", () => {
    const schema = testDefinitionSchema();
    const union = withDisplayPath(schema.definition.fullTestDefinition, "testType");
    union.definition[1] = withDisplayPath(union.definition[1], "testLabel");
    schema.definition.fullTestDefinition = union;
    expect(foldedLabel(schema, suiteValue, "fullTestDefinition")).toBe("my suite");
  });

  it("applies the display path of a union reached through a schemaReference", () => {
    const schema = testDefinitionSchema();
    schema.definition.fullTestDefinition = {
      type: "schemaReference",
      context: { taggedTestDefinition: withDisplayPath(schema.definition.fullTestDefinition, "testLabel") },
      definition: { relativePath: "taggedTestDefinition" },
    };
    expect(foldedLabel(schema, suiteValue, "fullTestDefinition")).toBe("my suite");
  });

  it("shows no label for an object that is not a union value", () => {
    expect(foldedLabel(testDefinitionSchema(), suiteValue, "fullTestDefinition.testCompositeActions")).toBe(null);
  });
});
