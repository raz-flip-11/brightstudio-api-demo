// Generator templates in the demo account, used by collection.createFromTemplate.
// The public gallery IDs on flipsnack.com/templates are rejected by the API ("Template was not found"),
// so each entry needs a generator template hash from the demo account itself.
// `fields` are the template's layer labels (layerLabel) the visitor can fill in.
// The "Create from template" panel stays hidden while this list is empty.

export type DemoTemplate = {
  name: string;
  description: string;
  templateHash: string;
  templatePages?: number[];
  fields: Array<{ name: string; label: string; defaultValue: string }>;
};

export const DEMO_TEMPLATES: DemoTemplate[] = [];
