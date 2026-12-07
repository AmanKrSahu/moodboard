export interface WorkflowStep {
  title: string;
  detail: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    title: 'Quick Capture',
    detail:
      'Save Reels, YouTube videos, TikToks, X or LinkedIn posts, Medium articles, and any web link with automatic cleanup.',
  },
  {
    title: 'Structured Collections',
    detail:
      'Organize saved items into custom topics and tags without losing links if a collection is removed.',
  },
  {
    title: 'Markdown Insights',
    detail:
      'Document what you learned, why you saved it, and what to explore next with guided prompts.',
  },
  {
    title: 'Actionable Execution',
    detail:
      'Convert any saved link into prioritized tasks and track progress across Todo, In Progress, and Done.',
  },
];
