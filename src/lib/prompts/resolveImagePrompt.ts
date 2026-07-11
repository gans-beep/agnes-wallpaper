export function resolveImagePrompt({
  generatedPrompt,
  editedPrompt,
}: {
  generatedPrompt: string
  editedPrompt: string
}): string {
  return editedPrompt.trim() || generatedPrompt
}
