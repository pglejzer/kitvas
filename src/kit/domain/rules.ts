// Rules the schema cannot express: they compare one part of a kit with another.

import { iconPackageOf, type Kit } from './contract.ts';
import type { KitIssue } from './issues.ts';

export function kitIssues(kit: Kit): KitIssue[] {
  const issues: KitIssue[] = [];
  if (kit.components.length === 0)
    issues.push({ path: 'components', key: 'kitIssue.noComponents', params: {} });
  const seen = new Set<string>();
  const known = new Set(
    kit.components.flatMap((component) => [component.name, ...component.parts]),
  );
  const helpers = new Set(kit.helpers.map((helper) => helper.name));
  // An example may name the icons of the kit's icon package: the build resolves them.
  const iconPackage = iconPackageOf(kit) !== null;

  for (const component of kit.components) {
    const at = `components.${component.name}`;
    if (seen.has(component.name)) {
      issues.push({
        path: at,
        key: 'kitIssue.duplicateComponent',
        params: { name: component.name },
      });
    }
    seen.add(component.name);

    for (const prop of component.props) {
      const params = { component: component.name, prop: prop.name };
      const path = `${at}.props.${prop.name}`;
      if (prop.open === true && prop.type !== 'enum') {
        issues.push({ path, key: 'kitIssue.openNotEnum', params });
      }
      if (prop.type !== 'enum') continue;
      if (!prop.values?.length) {
        issues.push({ path, key: 'kitIssue.enumWithoutValues', params });
      } else if (
        prop.open !== true &&
        prop.default !== undefined &&
        !prop.values.includes(String(prop.default))
      ) {
        issues.push({
          path,
          key: 'kitIssue.defaultNotInValues',
          params: { ...params, value: String(prop.default) },
        });
      }
    }

    const { polymorphic } = component;
    if (polymorphic && polymorphic.prop === undefined && polymorphic.child === undefined) {
      issues.push({
        path: `${at}.polymorphic`,
        key: 'kitIssue.polymorphicEmpty',
        params: { component: component.name },
      });
    }

    for (const example of component.examples) {
      for (const name of example.imports) {
        if (known.has(name) || helpers.has(name) || iconPackage) continue;
        issues.push({
          path: `${at}.examples`,
          key: 'kitIssue.unknownImport',
          params: { component: component.name, name },
        });
      }
    }
  }

  // A helper is exported from `@kit` by its name, beside the components.
  const named = new Set<string>();
  for (const helper of kit.helpers) {
    if (seen.has(helper.name) || named.has(helper.name)) {
      issues.push({
        path: `helpers.${helper.name}`,
        key: 'kitIssue.helperName',
        params: { name: helper.name },
      });
    }
    named.add(helper.name);
  }

  if (kit.icons?.source === 'component' && !seen.has(kit.icons.component)) {
    issues.push({
      path: 'icons.component',
      key: 'kitIssue.iconComponentMissing',
      params: { name: kit.icons.component },
    });
  }
  return issues;
}
