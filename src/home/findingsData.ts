// Shape of public/data/findings.json (scripts/export-findings.py).
type Num = number;
export type Findings = {
  schema: Num;
  modality: {
    pooled: {group: string; tasks: Num; runs: Num; failed: Num; run: Num; interact: Num; gap: Num}[];
    perModel: Record<string, Record<string, {run: Num; interact: Num; failed: Num} | null>>;
  };
  cost: Record<string, Record<'nosim' | 'sim_s' | 'sim', {cost: Num; pass: Num}> & {costRatio: Num}>;
  steps: {k: Num[]; curves: Record<string, Record<'nosim' | 'sim_s' | 'sim', {n: Num; medianStop: Num; pass: Num[]}>>};
  oracle: {board: string; oracle: string; accepted: Num; broken: Num; fdr: Num; ci: [Num, Num]}[];
  rescued: ({model: string; n: Num} & Record<'changing_inputs' | 'non_serial_outputs' | 'debugging_loop' | 'driver_bug' | 'action_list_context', Num>)[];
  failed: ({model: string; n: Num} & Record<'not_agents_fault' | 'did_not_finish' | 'did_not_really_test' | 'tested_missed_bug_in_output' | 'tested_not_failing_case', Num>)[];
  interact: ({model: string} & Record<string, Num>)[];
  loop: ({model: string; cond: string} & Record<string, Num>)[];
  hil: {board: string; emulator: string; sampled: Num; passAgree: Num; passTotal: Num; failAgree: Num; failTotal: Num}[];
  workflow: {
    peripherals: Num; tasks: Num; componentReviewFindings: Num; taskReviewFindings: Num; portReviewFindings: Num;
    blind: [Num, Num][]; port: [Num, Num][]; sharedFixes: Record<string, Num>;
    paper: {firstTargetMin: Num; firstTargetUsd: Num; extraTargetMin: Num; extraTargetUsd: Num; humanMinPerTask: Num;
      stage1: {datasheets: [Num, Num]; drivers: [Num, Num]; photos: [Num, Num]; checklistRows: Num; designDecisions: Num}};
  };
};
