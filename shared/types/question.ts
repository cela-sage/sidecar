export interface QuestionOption {
  label: string;
  description?: string;
  isSessionOnly?: true;
  reason?: string;
}

export interface QuestionTool {
  name: string;
  input: string;
}

export interface Question {
  question: string;
  header?: string;
  multi?: true;
  closed?: true;
  tool?: QuestionTool;
  line?: string;
  options: QuestionOption[];
}
