import { RotateCcw, Code2, CheckSquare, CircleDot, FileEdit } from 'lucide-react';
import { Badge, Textarea } from '../ui/index.jsx';
import { QUESTION_TYPE_LABELS } from '../../lib/apiAssessment.js';

const DIFFICULTY_VARIANT = {
  beginner: 'emerald',
  intermediate: 'blue',
  advanced: 'purple',
};

export default function QuestionRenderer({
  question,
  answerPayload = {},
  onChangeAnswer,
}) {
  if (!question) return null;

  const format = question.responseFormat || 'single_choice';
  const selectedId = answerPayload?.selectedOptionId || '';
  const selectedIds = Array.isArray(answerPayload?.selectedOptionIds) ? answerPayload.selectedOptionIds : [];

  const handleToggleMulti = (optId) => {
    const exists = selectedIds.includes(optId);
    const nextIds = exists
      ? selectedIds.filter((id) => id !== optId)
      : [...selectedIds, optId];
    onChangeAnswer({ selectedOptionIds: nextIds });
  };

  const handleCodeTab = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = target.value;
      const next = `${val.slice(0, start)}  ${val.slice(end)}`;
      onChangeAnswer({ code: next });
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Metadata Header */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={DIFFICULTY_VARIANT[question.difficulty] || 'default'} size="sm" className="capitalize">
          {question.difficulty}
        </Badge>
        <Badge variant="gold" size="sm">
          {QUESTION_TYPE_LABELS[question.questionType] || question.questionType}
        </Badge>
        <Badge variant="outline" size="sm">
          Topic: {question.topicName}
        </Badge>
        <span className="ml-auto text-xs font-semibold text-muted tabular-nums">
          Weight: {question.scoringWeight} pt{Number(question.scoringWeight) === 1 ? '' : 's'}
        </span>
      </div>

      {/* Question Prompt */}
      <h2 className="text-base sm:text-lg font-bold text-foreground leading-relaxed whitespace-pre-wrap">
        {question.prompt}
      </h2>

      {/* Reference Code Block (for read-only snippets on MCQ/Debugging/Conceptual when not editable starter) */}
      {question.codeSnippet && format !== 'code' && (
        <div className="rounded-xl border border-border bg-surface-elevated overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-muted">
            <span className="flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              {question.language || 'Code Snippet'}
            </span>
          </div>
          <pre className="p-4 text-xs sm:text-sm font-mono text-foreground overflow-x-auto leading-relaxed">
            <code>{question.codeSnippet}</code>
          </pre>
        </div>
      )}

      {/* Single Choice (MCQ / Scenario) */}
      {format === 'single_choice' && (
        <fieldset className="space-y-2.5">
          <legend className="sr-only">Choose one option</legend>
          {(question.options || []).map((opt, idx) => {
            const active = selectedId === opt.id;
            const visualLetter = String.fromCharCode(65 + idx);
            return (
              <label
                key={opt.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 sm:p-4 cursor-pointer transition-all min-h-[52px] ${
                  active
                    ? 'border-primary bg-primary/10 shadow-sm'
                    : 'border-border bg-surface hover:bg-surface-hover'
                }`}
              >
                <input
                  type="radio"
                  name={`q-${question.questionId}`}
                  value={opt.id}
                  checked={active}
                  onChange={() => onChangeAnswer({ selectedOptionId: opt.id })}
                  className="sr-only"
                />
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-card text-muted'
                  }`}
                  aria-hidden="true"
                >
                  {active ? <CircleDot className="h-3.5 w-3.5" /> : visualLetter}
                </span>
                <span className="text-sm text-foreground leading-relaxed flex-1">
                  {opt.text}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {/* Multiple Select */}
      {format === 'multi_choice' && (
        <fieldset className="space-y-2.5">
          <legend className="text-xs font-semibold text-muted mb-1">
            Select all options that apply (partial credit with penalty for incorrect choices):
          </legend>
          {(question.options || []).map((opt, idx) => {
            const active = selectedIds.includes(opt.id);
            const visualLetter = String.fromCharCode(65 + idx);
            return (
              <label
                key={opt.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 sm:p-4 cursor-pointer transition-all min-h-[52px] ${
                  active
                    ? 'border-primary bg-primary/10 shadow-sm'
                    : 'border-border bg-surface hover:bg-surface-hover'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => handleToggleMulti(opt.id)}
                  className="sr-only"
                />
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-card text-muted'
                  }`}
                  aria-hidden="true"
                >
                  {active ? <CheckSquare className="h-3.5 w-3.5" /> : visualLetter}
                </span>
                <span className="text-sm text-foreground leading-relaxed flex-1">
                  {opt.text}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {/* Written Conceptual Explanation */}
      {format === 'written_explanation' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <FileEdit className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
              Practical Written Response
            </span>
            <span>
              {(answerPayload?.text || '').trim().length} characters
              {question.minLength ? ` (min ${question.minLength})` : ''}
            </span>
          </div>
          <Textarea
            rows={6}
            value={answerPayload?.text || ''}
            onChange={(e) => onChangeAnswer({ text: e.target.value })}
            placeholder={
              question.placeholder ||
              'Explain the underlying mechanism, concrete behavior, and practical trade-offs...'
            }
            aria-label="Written explanation answer"
            className="text-base sm:text-sm"
          />
          {Array.isArray(question.rubricHints) && question.rubricHints.length > 0 && (
            <div className="rounded-xl border border-border bg-surface/70 p-3 text-xs text-muted space-y-1">
              <p className="font-bold text-foreground">Evaluation criteria:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {question.rubricHints.map((hint, idx) => (
                  <li key={idx}>{hint}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Practical Coding / Code Debugging Editor */}
      {format === 'code' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Code2 className="h-4 w-4 text-primary-text" aria-hidden="true" />
              {question.questionType === 'debugging' ? 'Fix the Code Below' : 'Write Your Solution'} ({question.language || 'code'})
            </span>
            {question.codeSnippet && (
              <button
                type="button"
                onClick={() => onChangeAnswer({ code: question.codeSnippet })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-hover transition"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset Starter
              </button>
            )}
          </div>
          <textarea
            rows={9}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            value={answerPayload?.code !== undefined ? answerPayload.code : question.codeSnippet || ''}
            onChange={(e) => onChangeAnswer({ code: e.target.value })}
            onKeyDown={handleCodeTab}
            aria-label="Code solution editor"
            className="w-full rounded-xl border border-input bg-surface-elevated p-4 font-mono text-base sm:text-sm text-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring resize-y"
          />
          <div className="flex flex-wrap items-center gap-1.5 sm:hidden" aria-label="Quick code symbol helpers">
            {['()', '{}', '[]', '=>', ':', ';', 'return '].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => {
                  const base = answerPayload?.code !== undefined ? answerPayload.code : question.codeSnippet || '';
                  onChangeAnswer({ code: `${base}${tok}` });
                }}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-border bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-foreground hover:bg-surface-hover"
              >
                {tok.trim()}
              </button>
            ))}
          </div>
          {Array.isArray(question.rubricHints) && question.rubricHints.length > 0 && (
            <div className="rounded-xl border border-border bg-surface/70 p-3 text-xs text-muted space-y-1">
              <p className="font-bold text-foreground">Evaluated checks:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {question.rubricHints.map((hint, idx) => (
                  <li key={idx}>{hint}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
