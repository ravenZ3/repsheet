// DSA topic families used to cluster the pattern catalog into an
// Obsidian-style graph. Membership is editorial (no catalog data encodes
// relationships between patterns), grouped by what a learner would
// typically study together.
export interface Cluster {
  id: string
  name: string
}

export const CLUSTERS: Cluster[] = [
  { id: "arrays-hashing", name: "Arrays & Hashing" },
  { id: "two-pointers-windows", name: "Two Pointers & Windows" },
  { id: "searching-sorting", name: "Searching & Sorting" },
  { id: "strings", name: "Strings" },
  { id: "stacks-queues", name: "Stacks & Queues" },
  { id: "linked-lists", name: "Linked Lists" },
  { id: "trees", name: "Trees" },
  { id: "heaps", name: "Heaps" },
  { id: "graphs", name: "Graphs" },
  { id: "dynamic-programming", name: "Dynamic Programming" },
  { id: "recursion-backtracking", name: "Recursion & Backtracking" },
  { id: "greedy-intervals", name: "Greedy & Intervals" },
  { id: "bit-math", name: "Bit Manipulation & Math" },
  { id: "design", name: "Design" },
]

export const PATTERN_CLUSTER: Record<string, string> = {
  "hash-map-hash-set": "arrays-hashing",
  "prefix-sum": "arrays-hashing",
  "simulation-array-rearrangement": "arrays-hashing",
  "cyclic-sort": "arrays-hashing",

  "sliding-window": "two-pointers-windows",
  "two-pointers": "two-pointers-windows",
  "sliding-window-maximum-minimum-specific-variants": "two-pointers-windows",
  "fast-slow-pointers-linked-list": "two-pointers-windows",

  "binary-search": "searching-sorting",
  sorting: "searching-sorting",
  "k-way-merge": "searching-sorting",

  "string-manipulation-parsing": "strings",
  "string-matching-pattern-search": "strings",
  "trie-prefix-tree": "strings",

  stack: "stacks-queues",
  "monotonic-stack-queue-specific-variants": "stacks-queues",
  "queue-deque": "stacks-queues",

  "linked-list-reversal-manipulation": "linked-lists",

  "tree-dfs-preorder-inorder-postorder": "trees",
  "tree-bfs-level-order": "trees",
  "binary-search-tree-bst": "trees",
  "segment-tree": "trees",
  "binary-indexed-tree-fenwick-tree": "trees",

  "heap-priority-queue": "heaps",
  "two-heaps": "heaps",

  "graph-dfs": "graphs",
  "graph-bfs": "graphs",
  "topological-sort": "graphs",
  "union-find-disjoint-set": "graphs",
  "matrix-grid-traversal": "graphs",

  "dynamic-programming-1d": "dynamic-programming",
  "dynamic-programming-2d-grid": "dynamic-programming",
  "dynamic-programming-knapsack-style": "dynamic-programming",
  "game-theory-minimax": "dynamic-programming",

  "recursion-divide-and-conquer": "recursion-backtracking",
  "backtracking-subsets-combinations-permutations": "recursion-backtracking",

  greedy: "greedy-intervals",
  "intervals-merge-insert-overlap": "greedy-intervals",

  "bit-manipulation": "bit-math",
  "math-number-theory": "bit-math",

  "design-problems": "design",
}

export function clusterOf(patternId: string): string {
  return PATTERN_CLUSTER[patternId] ?? "design"
}
