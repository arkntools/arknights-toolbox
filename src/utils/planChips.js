const EPSILON = 1e-8;

const requiredRuns = (need, drop) => (need <= 0 ? 0 : drop > 0 ? need / drop : Infinity);

export default function planChips({ materials, stages, variables, constraints }) {
  const table = Object.fromEntries(materials.map(item => [item.name, item]));
  const needs = Object.fromEntries(
    materials.map(({ name }) => [name, constraints[name]?.min || 0]),
  );
  const owned = variables.have;
  const conversionIds = new Set(
    materials
      .filter(({ name, formula }) => {
        const ingredients = Object.keys(formula || {});
        return ingredients.length === 1 && table[ingredients[0]]?.formula?.[name] > 0;
      })
      .map(({ name }) => name),
  );
  const fixedVariables = {};

  for (const { name, formula } of [...materials].sort((a, b) => b.rare - a.rare)) {
    const key = `synt-${name}`;
    const recipe = variables[key];
    if (recipe) fixedVariables[key] = 0;
    if (conversionIds.has(name) || Object.keys(formula || {}).length === 0) continue;
    const shortage = Math.max(0, needs[name] - (owned[name] || 0));
    if (!recipe) {
      if (shortage > 0) return { feasible: false };
      continue;
    }
    const times = Math.ceil(shortage / recipe[name]);
    fixedVariables[key] = times;
    for (const [ingredient, num] of Object.entries(formula)) {
      needs[ingredient] = (needs[ingredient] || 0) + times * num;
    }
  }

  const handled = new Set();
  for (const first of conversionIds) {
    if (handled.has(first)) continue;
    const second = Object.keys(table[first].formula)[0];
    handled.add(first);
    handled.add(second);
    const codes = [
      ...new Set([
        ...Object.keys(table[first].drop || {}),
        ...Object.keys(table[second].drop || {}),
      ]),
    ].filter(code => stages[code]);
    // shortcut: 每对芯片仅支持一个关卡，出现多个掉落来源时扩展配对求解
    if (codes.length > 1) return { feasible: false };
    const code = codes[0];
    const stage = stages[code] || {};
    let best = { times: Infinity, conversions: 0, target: null };

    for (const [from, to] of [
      [first, second],
      [second, first],
    ]) {
      const recipe = variables[`synt-${to}`];
      const consume = recipe ? -recipe[from] : 0;
      const produce = recipe ? recipe[to] : 0;
      const needFrom = needs[from] - (owned[from] || 0);
      const needTo = needs[to] - (owned[to] || 0);
      const dropFrom = Number.isFinite(stage[from]) && stage[from] > 0 ? stage[from] : 0;
      const dropTo = Number.isFinite(stage[to]) && stage[to] > 0 ? stage[to] : 0;
      const candidates = [0];
      if (recipe) {
        const max = Math.max(0, Math.ceil(needTo / produce));
        const cross =
          dropFrom === 0
            ? Math.floor(-needFrom / consume)
            : dropTo === 0
              ? max
              : (dropFrom * needTo - dropTo * needFrom) / (consume * dropTo + produce * dropFrom);
        const bounded = Math.max(0, Math.min(max, cross));
        candidates.push(Math.floor(bounded), Math.ceil(bounded));
      }
      for (const conversions of candidates) {
        const runs = Math.max(
          requiredRuns(needFrom + conversions * consume, dropFrom),
          requiredRuns(needTo - conversions * produce, dropTo),
        );
        if (!Number.isFinite(runs)) continue;
        const times = Math.max(0, Math.ceil(runs - EPSILON));
        // 关卡次数取整后，选出仍满足需求的最少转换批次
        const count = recipe
          ? Math.max(0, Math.ceil((needTo - times * dropTo - EPSILON) / produce))
          : 0;
        if (
          needFrom + count * consume - times * dropFrom > EPSILON ||
          needTo - count * produce - times * dropTo > EPSILON
        ) {
          continue;
        }
        if (times < best.times || (times === best.times && count < best.conversions)) {
          best = { times, conversions: count, target: to };
        }
      }
    }
    if (!Number.isFinite(best.times)) return { feasible: false };
    if (code) fixedVariables[code] = best.times;
    if (best.conversions > 0) fixedVariables[`synt-${best.target}`] = best.conversions;
  }

  return { feasible: true, fixedVariables };
}
