// Codeforces marks some problems with internal tags such as "*special" that
// are not topics. Drop those and blanks wherever tags become categories.
export const isTopicTag = (tag: string) => tag.trim() !== "" && !tag.trim().startsWith("*")

export const topicTags = (tags: readonly string[] | null | undefined): string[] =>
  (tags ?? []).map((t) => t.trim()).filter(isTopicTag)
