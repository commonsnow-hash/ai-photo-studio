/**
 * AI Photo Studio - Arena Manager Module
 * 照片去重模块：分组、7种决策、撤销/重做、自动决策
 */

const ArenaManager = (() => {

  const DecisionType = {
    LEFT: 'left',
    RIGHT: 'right',
    BOTH_KEEP: 'both_keep',
    BOTH_DROP: 'both_drop',
    KICK_LEFT: 'kick_left',
    KICK_RIGHT: 'kick_right',
    SKIP: 'skip'
  };

  const DecisionLabels = {
    left: '保留左边',
    right: '保留右边',
    both_keep: '都保留',
    both_drop: '都不保留',
    kick_left: '去掉左边',
    kick_right: '去掉右边',
    skip: '跳过'
  };

  let groups = [];
  let currentGroupIndex = 0;
  let currentPairIndex = 0;
  let winners = [];
  let losers = [];
  let undoStack = [];
  let redoStack = [];
  let totalGroups = 0;

  function createGroups(images, imagesPerGroup = 4) {
    groups = [];
    const shuffled = [...images].sort(() => Math.random() - 0.5);

    for (let i = 0; i < shuffled.length; i += imagesPerGroup) {
      const groupImages = shuffled.slice(i, i + imagesPerGroup);
      if (groupImages.length >= 2) {
        groups.push({
          id: groups.length + 1,
          images: groupImages,
          currentLeft: 0,
          currentRight: 1,
          winners: [],
          losers: [],
          remaining: [...groupImages],
          finished: false
        });
      }
    }

    totalGroups = groups.length;
    currentGroupIndex = 0;
    currentPairIndex = 0;
    winners = [];
    losers = [];
    undoStack = [];
    redoStack = [];

    return groups;
  }

  function getCurrentGroup() {
    return groups[currentGroupIndex];
  }

  function getCurrentPair() {
    const group = getCurrentGroup();
    if (!group || group.remaining.length < 2) return null;

    return {
      left: group.images[group.currentLeft],
      right: group.images[group.currentRight],
      groupIndex: currentGroupIndex,
      groupId: group.id
    };
  }

  function saveToUndo(action) {
    undoStack.push({
      action,
      groupIndex: currentGroupIndex,
      currentLeft: groups[currentGroupIndex]?.currentLeft,
      currentRight: groups[currentGroupIndex]?.currentRight,
      winners: [...winners],
      losers: [...losers],
      groupWinners: [...(groups[currentGroupIndex]?.winners || [])],
      groupLosers: [...(groups[currentGroupIndex]?.losers || [])],
      groupRemaining: [...(groups[currentGroupIndex]?.remaining || [])]
    });
    redoStack = [];
  }

  function syncToStateManager() {
    if (window.StateManager) {
      if (typeof StateManager.setArenaWinners === 'function') {
        StateManager.setArenaWinners(winners);
      }
      if (typeof StateManager.setArenaLosers === 'function') {
        StateManager.setArenaLosers(losers);
      }
    }
  }

  function vote(decision) {
    const group = getCurrentGroup();
    if (!group) return null;

    saveToUndo(decision);

    const left = group.images[group.currentLeft];
    const right = group.images[group.currentRight];

    switch (decision) {
      case DecisionType.LEFT:
        group.winners.push(left);
        group.losers.push(right);
        winners.push(left);
        losers.push(right);
        advancePair(group);
        break;

      case DecisionType.RIGHT:
        group.winners.push(right);
        group.losers.push(left);
        winners.push(right);
        losers.push(left);
        advancePair(group);
        break;

      case DecisionType.BOTH_KEEP:
        group.winners.push(left, right);
        winners.push(left, right);
        advancePair(group);
        break;

      case DecisionType.BOTH_DROP:
        group.losers.push(left, right);
        losers.push(left, right);
        advancePair(group);
        break;

      case DecisionType.KICK_LEFT:
        group.losers.push(left);
        losers.push(left);
        advancePair(group, 'kick_left');
        break;

      case DecisionType.KICK_RIGHT:
        group.losers.push(right);
        losers.push(right);
        advancePair(group, 'kick_right');
        break;

      case DecisionType.SKIP:
        advancePair(group, 'skip');
        break;
    }

    syncToStateManager();

    if (window.Observability && typeof window.Observability.report === 'function') {
      window.Observability.report('arena.decision', {
        decision,
        groupIndex: currentGroupIndex,
        totalGroups,
        leftId: left?.id,
        rightId: right?.id,
        winnersCount: winners.length,
        losersCount: losers.length
      });
    }

    return {
      decision,
      groupIndex: currentGroupIndex,
      progress: getProgress()
    };
  }

  function advancePair(group, mode = 'normal') {
    const remaining = group.images.filter(img =>
      !group.losers.includes(img) && !group.winners.includes(img)
    );
    group.remaining = remaining;

    if (remaining.length < 2) {
      if (remaining.length === 1) {
        group.winners.push(remaining[0]);
        winners.push(remaining[0]);
      }
      group.finished = true;
      nextGroup();
      return;
    }

    if (mode === 'kick_left') {
      group.currentRight = (group.currentRight + 1) % group.images.length;
      while (group.losers.includes(group.images[group.currentRight]) ||
             group.winners.includes(group.images[group.currentRight])) {
        group.currentRight = (group.currentRight + 1) % group.images.length;
        if (group.currentRight === group.currentLeft) break;
      }
    } else if (mode === 'kick_right') {
      group.currentLeft = (group.currentLeft + 1) % group.images.length;
      while (group.losers.includes(group.images[group.currentLeft]) ||
             group.winners.includes(group.images[group.currentLeft])) {
        group.currentLeft = (group.currentLeft + 1) % group.images.length;
        if (group.currentLeft === group.currentRight) break;
      }
    } else {
      let nextIdx = Math.max(group.currentLeft, group.currentRight) + 1;
      while (nextIdx < group.images.length &&
             (group.losers.includes(group.images[nextIdx]) ||
              group.winners.includes(group.images[nextIdx]))) {
        nextIdx++;
      }

      if (nextIdx < group.images.length) {
        group.currentLeft = group.winners.length > 0 ?
          group.images.indexOf(group.winners[group.winners.length - 1]) :
          group.currentLeft;
        group.currentRight = nextIdx;
      } else {
        group.finished = true;
        nextGroup();
      }
    }
  }

  function nextGroup() {
    if (currentGroupIndex < groups.length - 1) {
      currentGroupIndex++;
      currentPairIndex = 0;
    }
  }

  function undo() {
    if (undoStack.length === 0) return false;

    const state = undoStack.pop();
    redoStack.push({
      action: state.action,
      groupIndex: currentGroupIndex,
      currentLeft: groups[currentGroupIndex]?.currentLeft,
      currentRight: groups[currentGroupIndex]?.currentRight,
      winners: [...winners],
      losers: [...losers],
      groupWinners: [...(groups[currentGroupIndex]?.winners || [])],
      groupLosers: [...(groups[currentGroupIndex]?.losers || [])],
      groupRemaining: [...(groups[currentGroupIndex]?.remaining || [])]
    });

    currentGroupIndex = state.groupIndex;
    const group = groups[currentGroupIndex];
    if (group) {
      group.currentLeft = state.currentLeft;
      group.currentRight = state.currentRight;
      group.winners = state.groupWinners;
      group.losers = state.groupLosers;
      group.remaining = state.groupRemaining;
      group.finished = false;
    }
    winners = state.winners;
    losers = state.losers;

    syncToStateManager();

    return true;
  }

  function redo() {
    if (redoStack.length === 0) return false;

    const state = redoStack.pop();
    undoStack.push({
      action: state.action,
      groupIndex: currentGroupIndex,
      currentLeft: groups[currentGroupIndex]?.currentLeft,
      currentRight: groups[currentGroupIndex]?.currentRight,
      winners: [...winners],
      losers: [...losers],
      groupWinners: [...(groups[currentGroupIndex]?.winners || [])],
      groupLosers: [...(groups[currentGroupIndex]?.losers || [])],
      groupRemaining: [...(groups[currentGroupIndex]?.remaining || [])]
    });

    currentGroupIndex = state.groupIndex;
    const group = groups[currentGroupIndex];
    if (group) {
      group.currentLeft = state.currentLeft;
      group.currentRight = state.currentRight;
      group.winners = state.groupWinners;
      group.losers = state.groupLosers;
      group.remaining = state.groupRemaining;
    }
    winners = state.winners;
    losers = state.losers;

    syncToStateManager();

    return true;
  }

  function canUndo() {
    return undoStack.length > 0;
  }

  function canRedo() {
    return redoStack.length > 0;
  }

  function autoDecide(threshold = 0.7) {
    const pair = getCurrentPair();
    if (!pair) return null;

    const leftScore = pair.left.score || 0.8;
    const rightScore = pair.right.score || 0.8;
    const diff = Math.abs(leftScore - rightScore);

    if (diff < 0.05) {
      return leftScore > threshold && rightScore > threshold ?
        DecisionType.BOTH_KEEP : DecisionType.SKIP;
    }

    if (leftScore < threshold && rightScore < threshold) {
      return DecisionType.BOTH_DROP;
    }

    return leftScore > rightScore ? DecisionType.LEFT : DecisionType.RIGHT;
  }

  function getProgress() {
    if (groups.length === 0) return 0;
    const finishedGroups = groups.filter(g => g.finished).length;
    return finishedGroups / groups.length;
  }

  function getStats() {
    return {
      totalGroups,
      currentGroup: currentGroupIndex + 1,
      winners: winners.length,
      losers: losers.length,
      progress: getProgress(),
      canUndo: canUndo(),
      canRedo: canRedo()
    };
  }

  function getWinners() {
    return [...winners];
  }

  function getLosers() {
    return [...losers];
  }

  function getGroups() {
    return [...groups];
  }

  function isComplete() {
    return groups.length > 0 && groups.every(g => g.finished);
  }

  function reset() {
    groups = [];
    currentGroupIndex = 0;
    currentPairIndex = 0;
    winners = [];
    losers = [];
    undoStack = [];
    redoStack = [];
    totalGroups = 0;
  }

  return {
    DecisionType,
    DecisionLabels,
    createGroups,
    getCurrentGroup,
    getCurrentPair,
    vote,
    undo,
    redo,
    canUndo,
    canRedo,
    autoDecide,
    getProgress,
    getStats,
    getWinners,
    getLosers,
    getGroups,
    isComplete,
    reset
  };
})();

window.ArenaManager = ArenaManager;
