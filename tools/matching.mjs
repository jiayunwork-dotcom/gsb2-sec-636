// 两批异常报告的配对算法。
// 帧相等：同一 src 文件的同一行，列可不同。配对分数为两份栈的最长公共子序列长度；
// 不到两分不能配成一对。整批先追求最多配对数，再在其中追求总分最高；
// 枚举所有最优配法，汇总每份线上报告可能配到的复演和是否可能落单。

export function frameKey(frame) {
  return `${frame.file}:${frame.line}`;
}

// 从栈顶往下的最长公共子序列：可跳过中间帧、不可颠倒顺序、同一帧不重复使用；
// 同一行反复出现每次都能算。
export function frameScore(left, right) {
  const previous = new Array(right.length + 1).fill(0);
  for (let i = 1; i <= left.length; i += 1) {
    const current = new Array(right.length + 1).fill(0);
    for (let j = 1; j <= right.length; j += 1) {
      current[j] =
        frameKey(left[i - 1]) === frameKey(right[j - 1])
          ? previous[j - 1] + 1
          : Math.max(previous[j], current[j - 1]);
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[right.length];
}

function pairWeights(live, local) {
  const weights = live.map((report, i) =>
    local.map((other, j) => frameScore(report.frames, other.frames)),
  );
  return weights.map((row) => row.map((score) => (score >= 2 ? score : 0)));
}

function lexAdd([pairs, score], edge) {
  return [pairs + 1, score + edge];
}

function lexBetter([pairsA, scoreA], [pairsB, scoreB]) {
  return pairsA > pairsB || (pairsA === pairsB && scoreA > scoreB);
}

// 返回每份线上报告在“最多配对、再最高总分”的最优配法里的汇总。
export function optimalMatching(live, local) {
  const weights = pairWeights(live, local);
  const noMatch = [0, 0];
  const forward = Array.from({ length: live.length + 1 }, () =>
    Array.from({ length: 1 << local.length }, () => null),
  );
  forward[0][0] = noMatch;

  for (let i = 0; i < live.length; i += 1) {
    for (let mask = 0; mask < 1 << local.length; mask += 1) {
      const base = forward[i][mask];
      if (!base) continue;
      // 线上报告 i 落单。
      if (!forward[i + 1][mask] || lexBetter(base, forward[i + 1][mask])) {
        forward[i + 1][mask] = base;
      }
      // 线上报告 i 配一份还没被占用的复演。
      for (let j = 0; j < local.length; j += 1) {
        const edge = weights[i][j];
        if (!edge || mask & (1 << j)) continue;
        const nextMask = mask | (1 << j);
        const candidate = lexAdd(base, edge);
        if (!forward[i + 1][nextMask] || lexBetter(candidate, forward[i + 1][nextMask])) {
          forward[i + 1][nextMask] = candidate;
        }
      }
    }
  }

  const optimum = forward[live.length].reduce(
    (best, value) => (value && lexBetter(value, best) ? value : best),
    noMatch,
  );
  const [optimalPairs, optimalScore] = optimum;

  // 反向 DP：bestSuffix[i][mask] 为只处理 i 及之后的线上报告、已占用集合为 mask 时的最优目标。
  const suffix = Array.from({ length: live.length + 1 }, () =>
    Array.from({ length: 1 << local.length }, () => null),
  );
  suffix[live.length].fill(noMatch);
  for (let i = live.length - 1; i >= 0; i -= 1) {
    for (let mask = 0; mask < 1 << local.length; mask += 1) {
      let best = noMatch;
      const skipped = suffix[i + 1][mask];
      if (lexBetter(skipped, best)) best = skipped;
      for (let j = 0; j < local.length; j += 1) {
        const edge = weights[i][j];
        if (!edge || mask & (1 << j)) continue;
        const candidate = lexAdd(suffix[i + 1][mask | (1 << j)], edge);
        if (lexBetter(candidate, best)) best = candidate;
      }
      suffix[i][mask] = best;
    }
  }

  return live.map((report, i) => {
    const possible = new Set();
    let canBeUnmatched = false;
    for (let mask = 0; mask < 1 << local.length; mask += 1) {
      const head = forward[i][mask];
      if (!head) continue;
      // 报告 i 落单：head + suffix[i+1][mask] 达到整体最优。
      const skipTotal = [head[0] + suffix[i + 1][mask][0], head[1] + suffix[i + 1][mask][1]];
      if (skipTotal[0] === optimalPairs && skipTotal[1] === optimalScore) {
        canBeUnmatched = true;
      }
      // 报告 i 配复演 j：该边出现在某个最优配法里。
      for (let j = 0; j < local.length; j += 1) {
        const edge = weights[i][j];
        if (!edge || mask & (1 << j)) continue;
        const tail = suffix[i + 1][mask | (1 << j)];
        const total = [head[0] + 1 + tail[0], head[1] + edge + tail[1]];
        if (total[0] === optimalPairs && total[1] === optimalScore) {
          possible.add(j);
        }
      }
    }
    return {
      id: report.id,
      // 按复演输入顺序列出且不重复。
      matches: [...possible].sort((a, b) => a - b).map((j) => local[j].id),
      canBeUnmatched,
    };
  });
}
