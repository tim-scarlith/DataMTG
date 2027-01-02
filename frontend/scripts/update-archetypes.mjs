// Builds lib/archetypes.json from a local copy of https://github.com/Badaro/MTGOFormatData
// Usage: node scripts/update-archetypes.mjs <path to MTGOFormatData>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FORMATS = ['Standard', 'Pioneer', 'Modern', 'Legacy', 'Vintage', 'Pauper'];
const source = process.argv[2];

// Source files may have a BOM and trailing commas
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '').replace(/,(\s*[\]}])/g, '$1'));

const compact = (rule) => ({
  name: rule.Name,
  color: !!rule.IncludeColorInName,
  conditions: rule.Conditions.map(({ Type, Cards }) => ({ type: Type, cards: Cards })),
  ...(rule.Variants?.length && { variants: rule.Variants.map(compact) }),
});

const rulesIn = (folder) => readdirSync(folder).filter((file) => file.endsWith('.json')).sort().map((file) => readJson(join(folder, file)));

const data = {};
for (const format of FORMATS) {
  const folder = join(source, 'Formats', format);
  data[format] = {
    rules: rulesIn(join(folder, 'Archetypes')).map(compact),
    fallbacks: rulesIn(join(folder, 'Fallbacks')).map(({ Name, IncludeColorInName, CommonCards }) => ({
      name: Name.replace(/^Generic/, ''), color: !!IncludeColorInName, cards: CommonCards,
    })),
  };
  console.log(format, data[format].rules.length, data[format].fallbacks.length);
}
writeFileSync(new URL('../lib/archetypes.json', import.meta.url), JSON.stringify(data));
