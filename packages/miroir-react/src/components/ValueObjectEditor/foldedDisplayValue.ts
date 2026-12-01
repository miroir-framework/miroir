import {
  MiroirLoggerFactory,
  resolvePathOnObject,
  type KeyMapEntry,
  type LoggerInterface,
  type MlElement,
} from "@miroir-framework/core";

import { packageName } from "../../constants.js";
import { cleanLevel } from "../../viewConstants.js";

const _miroirLoggerName = MiroirLoggerFactory.getLoggerName(packageName, cleanLevel, "foldedDisplayValue");
let log: LoggerInterface = MiroirLoggerFactory.getPreStartLogger(_miroirLoggerName);
MiroirLoggerFactory.registerLoggerToStart(_miroirLoggerName, "UI").then((logger: LoggerInterface) => {
  log = logger;
});

/**
 * The typecheck facts about a union node that the folded label needs: the raw schema of the node
 * (the union itself, or a schemaReference to it), the union a schemaReference resolves to, and the
 * discriminator of the unfolded union. `mlsTypeCheck` sets `resolvedReferenceSchemaInContext` on
 * the keyMap entry of a schemaReference, though `KeyMapEntry` does not declare it.
 */
export type FoldedDisplayUnionContext = Partial<Pick<KeyMapEntry, "rawSchema" | "discriminator">> & {
  resolvedReferenceSchemaInContext?: MlElement;
};

function displayPathOf(schema: MlElement | undefined): string | string[] | undefined {
  return (schema as any)?.tag?.value?.display?.displayedAttributeValueWhenFolded;
}

function resolveDisplayPath(displayPath: string | string[], currentValue: any): any {
  try {
    const pathArray = Array.isArray(displayPath) ? displayPath : displayPath.split(".");
    const displayValue = resolvePathOnObject(currentValue, pathArray);
    return displayValue === undefined ? null : displayValue;
  } catch (error) {
    log.warn(
      "Failed to resolve displayedAttributeValueWhenFolded path:",
      displayPath,
      "on value:",
      currentValue,
      "error:",
      error,
    );
    return null;
  }
}

/**
 * The value of the first discriminator attribute that the object carries as a primitive.
 * A discriminator is a single attribute name, or a list of names (or of alternative names).
 */
function discriminatorValueOf(
  discriminator: FoldedDisplayUnionContext["discriminator"],
  currentValue: any,
): any {
  if (!discriminator || typeof currentValue !== "object" || Array.isArray(currentValue)) {
    return null;
  }
  const names: string[] = (Array.isArray(discriminator) ? discriminator : [discriminator]).flat();
  for (const name of names) {
    const value = currentValue[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
  }
  return null;
}

/**
 * The label shown when an object or array is folded, or null when there is none.
 *
 * In order of precedence:
 * 1. the `tag.value.display.displayedAttributeValueWhenFolded` path of the resolved schema (for a
 *    union value, the chosen branch);
 * 2. that path on the union itself, when the value's node is a union (#761);
 * 3. the value of the union's discriminator attribute, when the value is an object (#761).
 *
 * Paths are evaluated on the value, e.g. `"testType"` or `"actionParameters.actionType"`.
 *
 * @param schema - the resolved schema of the value (`KeyMapEntry.resolvedSchema`)
 * @param currentValue - the value shown folded
 * @param unionContext - the value's typecheck entry, when the value's node may be a union
 */
export function getFoldedDisplayValue(
  schema: MlElement | undefined,
  currentValue: any,
  unionContext?: FoldedDisplayUnionContext,
): any {
  if (currentValue === null || currentValue === undefined) {
    return null;
  }

  const branchPath = displayPathOf(schema);
  if (branchPath) {
    const branchValue = resolveDisplayPath(branchPath, currentValue);
    if (branchValue !== null) {
      return branchValue;
    }
  }

  const unionSchema = [unionContext?.rawSchema, unionContext?.resolvedReferenceSchemaInContext].find(
    (candidate) => candidate?.type == "union",
  );
  const unionPath = displayPathOf(unionSchema);
  if (unionPath) {
    const unionValue = resolveDisplayPath(unionPath, currentValue);
    if (unionValue !== null) {
      return unionValue;
    }
  }

  return discriminatorValueOf(
    unionContext?.discriminator ?? (unionSchema as any)?.discriminator,
    currentValue,
  );
}
